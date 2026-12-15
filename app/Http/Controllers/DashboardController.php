<?php

namespace App\Http\Controllers;

use App\Services\AttendanceService;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, AttendanceService $attendance): Response
    {
        $user = $request->user();
        [$from, $today] = $attendance->lastDays(30);

        return Inertia::render('dashboard', [
            'today' => $today->toDateString(),
            'classes' => $attendance->dayCounts($user, $today),
            // The last seven days with marks, so weekends and holidays leave no gaps.
            'days' => $attendance->countsByDay($user, null, $from, $today)
                ->groupBy('date')
                ->map(fn (Collection $rows, string $date) => ['date' => $date, ...AttendanceService::total($rows)])
                ->values()
                ->take(-7)
                ->values(),
            'low' => $attendance->summary($user, null, null, $from, $today, config('attendance.low_percent'))->take(5)->values(),
            'lowPercent' => config('attendance.low_percent'),
        ]);
    }
}
