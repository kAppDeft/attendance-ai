<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Models\SchoolClass;
use App\Models\User;
use App\Services\AttendanceService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class SchoolClassController extends Controller
{
    public function index(Request $request, AttendanceService $attendance): Response
    {
        $canManage = Gate::allows('manage-school');
        $month = $attendance->countsByDay($request->user(), null, ...$attendance->lastDays(30))->groupBy('class_id');
        $row = fn (SchoolClass $class) => [
            'id' => $class->id,
            'name' => $class->name,
            'teacher_id' => $class->teacher_id,
            'teacher' => $class->teacher?->name,
            'students' => $class->students_count,
            'percent' => AttendanceService::total($month->get($class->id, collect()))['percent'],
        ];
        $with = fn ($query) => $query
            ->with('teacher:id,name')
            ->withCount(['students' => fn ($students) => $students->whereNull('archived_at')])
            ->orderBy('name')->get()->map($row);

        return Inertia::render('classes', [
            'classes' => $with(SchoolClass::visibleTo($request->user())),
            'archived' => $canManage ? $with(SchoolClass::whereNotNull('archived_at')) : [],
            'teachers' => $canManage ? User::where('role', Role::Teacher)->orderBy('name')->get(['id', 'name']) : [],
            'canManage' => $canManage,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $class = SchoolClass::create($this->input($request));

        return $this->done("{$class->name} added.");
    }

    public function update(Request $request, SchoolClass $class): RedirectResponse
    {
        $class->update($this->input($request, $class));

        return $this->done("{$class->name} saved.");
    }

    public function archive(Request $request, SchoolClass $class): RedirectResponse
    {
        $archived = $request->validate(['archived' => ['required', 'boolean']])['archived'];
        $class->update(['archived_at' => $archived ? now() : null]);

        return $this->done($archived ? "{$class->name} archived." : "{$class->name} restored.");
    }

    /** @return array<string, mixed> */
    private function input(Request $request, ?SchoolClass $class = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:60', Rule::unique('school_classes')->ignore($class)],
            'teacher_id' => ['nullable', Rule::exists('users', 'id')->where('role', Role::Teacher->value)],
        ]);
    }

    private function done(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
