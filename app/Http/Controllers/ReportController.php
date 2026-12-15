<?php

namespace App\Http\Controllers;

use App\Models\SchoolClass;
use App\Services\AttendanceService;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ReportController extends Controller
{
    private const RANGES = [7, 30, 90];

    public function __invoke(Request $request, AttendanceService $attendance): Response
    {
        $input = $request->validate([
            'class' => ['nullable', 'integer'],
            'days' => ['nullable', 'integer', Rule::in(self::RANGES)],
        ]);
        $user = $request->user();
        $classId = isset($input['class']) ? (int) $input['class'] : null;
        $days = (int) ($input['days'] ?? 30);
        [$from, $to] = $attendance->lastDays($days);

        $classes = SchoolClass::visibleTo($user)->orderBy('name')->get(['id', 'name']);
        $counts = $attendance->countsByDay($user, $classId, $from, $to);
        $before = $attendance->countsByDay($user, $classId, $from->subDays($days), $from->subDay());
        $byClass = $counts->groupBy('class_id');

        return Inertia::render('reports', [
            'days' => $counts->groupBy('date')
                ->map(fn (Collection $rows, string $date) => ['date' => $date, ...AttendanceService::total($rows)])
                ->values(),
            'total' => AttendanceService::total($counts),
            'before' => AttendanceService::total($before),
            'classes' => $classes
                ->when($classId !== null, fn (Collection $rows) => $rows->where('id', $classId))
                ->toBase()
                ->map(fn (SchoolClass $class) => [
                    'id' => $class->id,
                    'name' => $class->name,
                    ...AttendanceService::total($byClass->get($class->id, collect())),
                ])
                ->values(),
            // Lowest first; students with no marked days have no percentage and come last.
            'students' => $attendance->summary($user, $classId, null, $from, $to)
                ->sortBy(fn (array $row) => $row['percent'] ?? 101)
                ->values(),
            'allClasses' => $classes,
            'filters' => ['class' => $classId, 'days' => $days],
            'ranges' => self::RANGES,
            'lowPercent' => config('attendance.low_percent'),
        ]);
    }
}
