<?php

namespace App\Http\Controllers;

use App\Enums\AttendanceStatus;
use App\Models\SchoolClass;
use App\Services\AttendanceService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AttendanceController extends Controller
{
    public function __construct(private AttendanceService $attendance) {}

    public function index(Request $request): Response
    {
        $input = $request->validate([
            'class' => ['nullable', 'integer'],
            'date' => ['nullable', 'date_format:Y-m-d', 'before_or_equal:'.$this->attendance->today()->toDateString()],
        ]);
        $classes = SchoolClass::visibleTo($request->user())->orderBy('name')->get(['id', 'name']);
        $class = isset($input['class']) ? $classes->firstWhere('id', $input['class']) ?? abort(404) : $classes->first();
        $date = $this->date($input['date'] ?? null);

        return Inertia::render('attendance', [
            'today' => $this->attendance->today()->toDateString(),
            'date' => $date->toDateString(),
            'classes' => $classes,
            'class' => $class,
            'roster' => $class ? $this->attendance->roster($request->user(), $class->id, $date) : [],
        ]);
    }

    public function store(Request $request, int $classId): JsonResponse
    {
        $input = $request->validate([
            'date' => ['required', 'date_format:Y-m-d'],
            'entries' => ['nullable', 'array', 'max:500'],
            'entries.*.student_id' => ['required', 'integer', 'distinct'],
            'entries.*.status' => ['required', Rule::enum(AttendanceStatus::class)],
            'rest' => ['nullable', Rule::enum(AttendanceStatus::class)],
        ]);
        $date = $this->date($input['date']);
        $entries = AttendanceService::entries(array_values($input['entries'] ?? []));
        $rest = isset($input['rest']) ? AttendanceStatus::from($input['rest']) : null;

        $this->attendance->mark($request->user(), $classId, $date, $entries, $rest, 'web');

        return response()->json(['roster' => $this->attendance->roster($request->user(), $classId, $date)]);
    }

    private function date(?string $value): CarbonImmutable
    {
        return $value === null
            ? $this->attendance->today()
            : CarbonImmutable::createFromFormat('!Y-m-d', $value, config('attendance.timezone'));
    }
}
