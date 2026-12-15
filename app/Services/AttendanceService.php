<?php

namespace App\Services;

use App\Enums\AttendanceStatus;
use App\Models\AttendanceChange;
use App\Models\AttendanceRecord;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The only code that reads or writes attendance. Screens and MCP tools both call it
 * with the signed-in user, so the same permissions and rules apply to people and to AI.
 */
class AttendanceService
{
    public function today(): CarbonImmutable
    {
        return CarbonImmutable::now(config('attendance.timezone'))->startOfDay();
    }

    /**
     * The last `$days` days, today included.
     *
     * @return array{CarbonImmutable, CarbonImmutable} from, to
     */
    public function lastDays(int $days): array
    {
        return [$this->today()->subDays($days - 1), $this->today()];
    }

    /**
     * Everyone on a class's list for a day: students marked in it that day, plus current
     * students who had joined by then and are not marked anywhere that day.
     *
     * @return Collection<int, array{student_id: int, name: string, roll_no: string, parent_email: ?string, status: ?string}>
     */
    public function roster(User $user, int $classId, CarbonImmutable $date): Collection
    {
        return $this->rosterOf($this->findClass($user, $classId), $date);
    }

    /**
     * Turns validated request rows into what mark() takes.
     *
     * @param  list<array{student_id: int|string, status: string}>  $rows
     * @return array<int, AttendanceStatus> keyed by student id
     */
    public static function entries(array $rows): array
    {
        $entries = [];
        foreach ($rows as $row) {
            $entries[(int) $row['student_id']] = AttendanceStatus::from($row['status']);
        }

        return $entries;
    }

    /**
     * Saves everything or nothing. `$rest` fills only students not yet marked that day.
     *
     * @param  array<int, AttendanceStatus>  $entries  keyed by student id
     * @return array{saved: list<array>, changed: list<array>, unchanged: list<array>, kept: list<array>}
     */
    public function mark(User $user, int $classId, CarbonImmutable $date, array $entries, ?AttendanceStatus $rest, string $via): array
    {
        $class = $this->findClass($user, $classId);

        if ($date->toDateString() > $this->today()->toDateString()) {
            throw ValidationException::withMessages(['date' => 'Attendance cannot be marked for a future date.']);
        }
        if ($entries === [] && $rest === null) {
            throw ValidationException::withMessages(['entries' => 'Choose at least one student to mark.']);
        }

        return DB::transaction(function () use ($user, $class, $date, $entries, $rest, $via) {
            // Two people marking the same class wait for each other, so neither hits the unique key.
            SchoolClass::whereKey($class->id)->lockForUpdate()->first();

            $roster = $this->rosterOf($class, $date)->keyBy('student_id');

            if ($unknown = array_diff(array_keys($entries), $roster->keys()->all())) {
                throw ValidationException::withMessages([
                    'entries' => 'Not on the '.$class->name.' list for '.$date->toDateString().': student id '.implode(', ', $unknown).'.',
                ]);
            }

            $result = ['saved' => [], 'changed' => [], 'unchanged' => [], 'kept' => []];

            foreach ($roster as $id => $row) {
                $old = $row['status'];
                $new = $entries[$id] ?? ($old === null ? $rest : null);
                $line = ['student_id' => $id, 'name' => $row['name'], 'roll_no' => $row['roll_no'], 'old_status' => $old, 'status' => $new->value ?? $old];

                if ($new === null) {
                    if ($rest !== null && $old !== $rest->value) {
                        $result['kept'][] = $line;
                    }

                    continue;
                }
                if ($new->value === $old) {
                    $result['unchanged'][] = $line;

                    continue;
                }

                $this->write($user, $class, $date, $id, $old, $new, $via);
                $result[$old === null ? 'saved' : 'changed'][] = $line;
            }

            return $result;
        });
    }

    /**
     * Totals per student over a date range, across one class, one student, or every visible class.
     *
     * @return Collection<int, covariant array{student_id: int, name: string, class: string, present: int, absent: int, late: int, excused: int, percent: ?float}>
     */
    public function summary(User $user, ?int $classId, ?int $studentId, CarbonImmutable $from, CarbonImmutable $to, ?float $below = null): Collection
    {
        $classIds = $classId !== null
            ? [$this->findClass($user, $classId)->id]
            : SchoolClass::visibleTo($user)->pluck('id')->all();

        $inScope = fn (Builder $query) => $query->whereIn('school_class_id', $classIds)
            ->orWhereIn('id', AttendanceRecord::whereIn('school_class_id', $classIds)->select('student_id'));

        $students = $studentId !== null
            ? Student::whereKey($studentId)->where($inScope)->with('schoolClass')->get()
            : Student::whereNull('archived_at')->where($inScope)->with('schoolClass')->orderBy('name')->get();

        if ($studentId !== null && $students->isEmpty()) {
            Student::whereRaw('1 = 0')->findOrFail($studentId);
        }

        $counts = AttendanceRecord::query()->toBase()
            ->whereIn('school_class_id', $classIds)
            ->whereBetween('date', [$from->toDateString(), $to->toDateString()])
            ->when($studentId !== null, fn ($query) => $query->where('student_id', $studentId))
            ->groupBy('student_id', 'status')
            ->selectRaw('student_id, status, count(*) as total')
            ->get()
            ->groupBy('student_id')
            ->map(fn (Collection $rows) => $rows->pluck('total', 'status'));

        return $students->map(function (Student $student) use ($counts) {
            $count = $this->statusCounts($counts->get($student->id));

            return [
                'student_id' => $student->id,
                'name' => $student->name,
                'class' => $student->schoolClass->name,
                ...$count,
                'percent' => self::percent($count),
            ];
        })
            ->when($below !== null, fn (Collection $rows) => $rows
                ->filter(fn (array $row) => $row['percent'] !== null && $row['percent'] < $below)
                ->sortBy('percent'))
            ->values();
    }

    /**
     * One row per visible class for a day.
     *
     * @return Collection<int, array{class_id: int, name: string, present: int, late: int, absent: int, excused: int, unmarked: int}>
     */
    public function dayCounts(User $user, CarbonImmutable $date): Collection
    {
        $classes = SchoolClass::visibleTo($user)->orderBy('name')->get();
        $marked = AttendanceRecord::query()->toBase()
            ->whereIn('school_class_id', $classes->modelKeys())
            ->where('date', $date->toDateString())
            ->groupBy('school_class_id', 'status')
            ->selectRaw('school_class_id, status, count(*) as total')
            ->get()
            ->groupBy('school_class_id');
        $unmarked = $this->unmarked($date)->toBase()
            ->whereIn('school_class_id', $classes->modelKeys())
            ->groupBy('school_class_id')
            ->selectRaw('school_class_id, count(*) as total')
            ->pluck('total', 'school_class_id');

        return $classes->toBase()->map(fn (SchoolClass $class) => [
            'class_id' => $class->id,
            'name' => $class->name,
            ...$this->statusCounts($marked->get($class->id)?->pluck('total', 'status')),
            'unmarked' => (int) $unmarked->get($class->id, 0),
        ]);
    }

    /**
     * Counts per class and day that has any marks, oldest first.
     *
     * @return Collection<int, array{class_id: int, date: string, present: int, late: int, absent: int, excused: int}>
     */
    public function countsByDay(User $user, ?int $classId, CarbonImmutable $from, CarbonImmutable $to): Collection
    {
        $classIds = $classId !== null
            ? [$this->findClass($user, $classId)->id]
            : SchoolClass::visibleTo($user)->pluck('id')->all();

        return AttendanceRecord::query()->toBase()
            ->whereIn('school_class_id', $classIds)
            ->whereBetween('date', [$from->toDateString(), $to->toDateString()])
            ->groupBy('date', 'school_class_id', 'status')
            ->orderBy('date')
            ->selectRaw('date, school_class_id, status, count(*) as total')
            ->get()
            ->groupBy(fn (object $row) => $row->date.'/'.$row->school_class_id)
            ->map(fn (Collection $rows) => [
                'class_id' => (int) $rows[0]->school_class_id,
                'date' => (string) $rows[0]->date,
                ...$this->statusCounts($rows->pluck('total', 'status')),
            ])
            ->values();
    }

    /**
     * Adds rows of counts together and gives their percentage.
     *
     * @param  Collection<int, covariant array<string, mixed>>  $rows
     * @return array{present: int, late: int, absent: int, excused: int, percent: ?float}
     */
    public static function total(Collection $rows): array
    {
        $sum = fn (AttendanceStatus $status) => (int) $rows->sum($status->value);
        $count = [
            'present' => $sum(AttendanceStatus::Present),
            'late' => $sum(AttendanceStatus::Late),
            'absent' => $sum(AttendanceStatus::Absent),
            'excused' => $sum(AttendanceStatus::Excused),
        ];

        return [...$count, 'percent' => self::percent($count)];
    }

    /**
     * Active students in visible classes, by part of a name or exact roll number.
     *
     * @return Collection<int, array{student_id: int, name: string, roll_no: string, class_id: int, class: string, parent_email: ?string}>
     */
    public function findStudents(User $user, string $search, ?int $classId): Collection
    {
        $classIds = $classId !== null
            ? [$this->findClass($user, $classId)->id]
            : SchoolClass::visibleTo($user)->pluck('id')->all();

        return Student::with('schoolClass')
            ->whereNull('archived_at')
            ->whereIn('school_class_id', $classIds)
            ->matching($search)
            ->orderBy('name')
            ->get()
            ->toBase()
            ->map(fn (Student $student) => [
                'student_id' => $student->id,
                'name' => $student->name,
                'roll_no' => $student->roll_no,
                'class_id' => $student->school_class_id,
                'class' => $student->schoolClass->name,
                'parent_email' => $student->parent_email,
            ]);
    }

    /** @param array{present: int, late: int, absent: int} $count */
    public static function percent(array $count): ?float
    {
        $attended = $count['present'] + $count['late'];
        $counted = $attended + $count['absent'];

        return $counted === 0 ? null : round($attended / $counted * 100, 1);
    }

    private function findClass(User $user, int $classId): SchoolClass
    {
        return SchoolClass::visibleTo($user)->findOrFail($classId);
    }

    /** @return Collection<int, array{student_id: int, name: string, roll_no: string, parent_email: ?string, status: ?string}> */
    private function rosterOf(SchoolClass $class, CarbonImmutable $date): Collection
    {
        $line = fn (Student $student, ?string $status) => [
            'student_id' => $student->id,
            'name' => $student->name,
            'roll_no' => $student->roll_no,
            'parent_email' => $student->parent_email,
            'status' => $status,
        ];
        $marked = AttendanceRecord::with('student')
            ->where('school_class_id', $class->id)
            ->where('date', $date->toDateString())
            ->get()
            ->toBase()
            ->map(fn (AttendanceRecord $record) => $line($record->student, $record->status->value));
        $unmarked = $this->unmarked($date)
            ->where('school_class_id', $class->id)
            ->get()
            ->toBase()
            ->map(fn (Student $student) => $line($student, null));

        return $marked->concat($unmarked)->sortBy('roll_no', SORT_NATURAL)->values();
    }

    /** @return Builder<Student> */
    private function unmarked(CarbonImmutable $date): Builder
    {
        return Student::query()
            ->whereNull('archived_at')
            ->where('in_class_since', '<=', $date->toDateString())
            ->whereNotIn('id', AttendanceRecord::where('date', $date->toDateString())->select('student_id'));
    }

    private function write(User $user, SchoolClass $class, CarbonImmutable $date, int $studentId, ?string $old, AttendanceStatus $new, string $via): void
    {
        $record = AttendanceRecord::updateOrCreate(
            ['student_id' => $studentId, 'date' => $date->toDateString()],
            ['school_class_id' => $class->id, 'status' => $new, 'marked_by' => $user->id],
        );

        AttendanceChange::create([
            'attendance_record_id' => $record->id,
            'user_id' => $user->id,
            'old_status' => $old,
            'new_status' => $new,
            'via' => $via,
        ]);
    }

    /**
     * @param  Collection<string, mixed>|null  $totals  keyed by status
     * @return array{present: int, late: int, absent: int, excused: int}
     */
    private function statusCounts(?Collection $totals): array
    {
        $count = fn (AttendanceStatus $status) => (int) $totals?->get($status->value, 0);

        return [
            'present' => $count(AttendanceStatus::Present),
            'late' => $count(AttendanceStatus::Late),
            'absent' => $count(AttendanceStatus::Absent),
            'excused' => $count(AttendanceStatus::Excused),
        ];
    }
}
