<?php

namespace App\Http\Controllers;

use App\Models\SchoolClass;
use App\Models\Student;
use App\Services\AttendanceService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class StudentController extends Controller
{
    public function __construct(private AttendanceService $attendance) {}

    public function index(Request $request): Response
    {
        $input = $request->validate([
            'class' => ['nullable', 'integer'],
            'search' => ['nullable', 'string', 'max:100'],
            'archived' => ['nullable', 'boolean'],
        ]);
        $archived = (bool) ($input['archived'] ?? false);
        Gate::allowIf(! $archived || Gate::allows('manage-school'));

        $classes = SchoolClass::visibleTo($request->user())->orderBy('name')->get(['id', 'name']);
        abort_if(isset($input['class']) && ! $classes->contains('id', $input['class']), 404);

        return Inertia::render('students', [
            'students' => Student::query()
                ->with('schoolClass:id,name')
                ->whereIn('school_class_id', isset($input['class']) ? [$input['class']] : $classes->modelKeys())
                ->when($archived, fn ($query) => $query->whereNotNull('archived_at'), fn ($query) => $query->whereNull('archived_at'))
                ->when($input['search'] ?? null, fn ($query, string $search) => $query->matching($search))
                ->orderBy('name')
                ->paginate(25)
                ->withQueryString()
                ->through(fn (Student $student) => [
                    'id' => $student->id,
                    'name' => $student->name,
                    'roll_no' => $student->roll_no,
                    'school_class_id' => $student->school_class_id,
                    'class' => $student->schoolClass->name,
                    'parent_email' => $student->parent_email,
                ]),
            'classes' => $classes,
            'filters' => ['class' => $input['class'] ?? null, 'search' => $input['search'] ?? '', 'archived' => $archived],
            'canManage' => Gate::allows('manage-school'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $student = Student::create([...$this->input($request), 'in_class_since' => $this->attendance->today()->toDateString()]);

        return $this->done("{$student->name} added.");
    }

    public function update(Request $request, Student $student): RedirectResponse
    {
        $student->fill($this->input($request, $student));

        // Earlier attendance stays with the old class; the new one starts today.
        if ($student->isDirty('school_class_id')) {
            $student->in_class_since = $this->attendance->today()->toDateString();
        }
        $student->save();

        return $this->done("{$student->name} saved.");
    }

    public function archive(Request $request, Student $student): RedirectResponse
    {
        $archived = $request->validate(['archived' => ['required', 'boolean']])['archived'];
        $student->update(['archived_at' => $archived ? now() : null]);

        return $this->done($archived ? "{$student->name} archived." : "{$student->name} restored.");
    }

    /** @return array<string, mixed> */
    private function input(Request $request, ?Student $student = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'school_class_id' => ['required', 'integer', Rule::exists('school_classes', 'id')->whereNull('archived_at')],
            'roll_no' => [
                'required', 'string', 'max:20',
                Rule::unique('students')->where('school_class_id', $request->integer('school_class_id'))->ignore($student),
            ],
            'parent_email' => ['nullable', 'email', 'max:255'],
        ], ['roll_no.unique' => 'Another student in this class has this roll number.']);
    }

    private function done(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
