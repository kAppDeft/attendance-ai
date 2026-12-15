<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\AttendanceRecord;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\User;
use App\Services\AttendanceService;
use Illuminate\Database\Seeder;
use RuntimeException;

/** Invented people with known passwords, for demos only. */
class DemoSeeder extends Seeder
{
    private const FIRST = ['Aarav', 'Diya', 'Rahul', 'Meera', 'Kabir', 'Ananya', 'Rohan', 'Isha', 'Vivaan', 'Sara', 'Arjun', 'Tara', 'Rahul', 'Nisha', 'Dev', 'Pooja', 'Karan', 'Zoya', 'Neel', 'Riya'];

    private const LAST = [
        '5A' => ['Sharma', 'Patel', 'Verma', 'Iyer', 'Khan', 'Das', 'Mehta', 'Nair', 'Gupta', 'Ali', 'Reddy', 'Bose', 'Joshi', 'Rao', 'Malik', 'Shah', 'Gill', 'Mirza', 'Sen', 'Kapoor'],
        '5B' => ['Menon', 'Jain', 'Chawla', 'Pillai', 'Sethi', 'Roy', 'Dutta', 'Bhat', 'Saxena', 'Qureshi', 'Naidu', 'Ghosh', 'Arora', 'Kulkarni', 'Bedi', 'Desai', 'Sandhu', 'Ansari', 'Paul', 'Chopra'],
        '6A' => ['Thakur', 'Vora', 'Mishra', 'Krishnan', 'Ahuja', 'Barua', 'Parekh', 'Kurian', 'Agarwal', 'Siddiqui', 'Varma', 'Mitra', 'Pandey', 'Hegde', 'Walia', 'Trivedi', 'Dhillon', 'Sheikh', 'Biswas', 'Bajaj'],
    ];

    /** 5A today, by roll number. The rest, including both Rahuls (3 and 13), are not marked yet. */
    private const TODAY_5A = [1 => 'present', 2 => 'absent', 4 => 'present', 5 => 'late', 6 => 'present', 7 => 'absent', 8 => 'present', 9 => 'present', 10 => 'excused', 11 => 'absent', 12 => 'present', 14 => 'present'];

    public function run(AttendanceService $attendance): void
    {
        if (app()->isProduction()) {
            throw new RuntimeException('Demo data has known passwords and must not be loaded in production.');
        }

        User::factory()->create(['name' => 'Priya Anand', 'email' => 'admin@example.com', 'role' => Role::Admin]);
        $first = User::factory()->create(['name' => 'Vikram Sood', 'email' => 'vikram@example.com']);
        $second = User::factory()->create(['name' => 'Leela Thomas', 'email' => 'leela@example.com']);

        $today = $attendance->today();
        $start = $today->subDays(44);

        foreach (['5A' => $first, '5B' => $first, '6A' => $second] as $name => $teacher) {
            $class = SchoolClass::create(['name' => $name, 'teacher_id' => $teacher->id]);

            foreach (self::FIRST as $i => $firstName) {
                $roll = $i + 1;
                $student = Student::create([
                    'school_class_id' => $class->id,
                    'name' => $firstName.' '.self::LAST[$name][$i],
                    'roll_no' => (string) $roll,
                    'in_class_since' => $start->toDateString(),
                    'parent_email' => $this->parentEmail($name, $roll),
                ]);

                $rows = [];
                for ($date = $start; $date->lt($today); $date = $date->addDay()) {
                    if (! $date->isSunday()) {
                        $rows[] = $this->row($student, $teacher, $date->toDateString(), $this->pastStatus($roll, $date->dayOfYear));
                    }
                }

                $status = match ($name) {
                    '5A' => self::TODAY_5A[$roll] ?? null,
                    '5B' => $this->pastStatus($roll, $today->dayOfYear),
                    default => null,
                };
                if ($status !== null) {
                    $rows[] = $this->row($student, $teacher, $today->toDateString(), $status);
                }

                AttendanceRecord::insert($rows);
            }
        }
    }

    /** Repeatable pattern: rolls 7 and 16 miss about two days in five, everyone else about one in fourteen. */
    private function pastStatus(int $roll, int $day): string
    {
        if (in_array($roll, [7, 16], true)) {
            return ($roll + $day) % 5 < 2 ? 'absent' : 'present';
        }

        return match (($roll * 7 + $day * 3) % 29) {
            0, 11 => 'absent',
            5 => 'late',
            17 => 'excused',
            default => 'present',
        };
    }

    /** @return array<string, mixed> */
    private function row(Student $student, User $teacher, string $date, string $status): array
    {
        return [
            'student_id' => $student->id,
            'school_class_id' => $student->school_class_id,
            'date' => $date,
            'status' => $status,
            'marked_by' => $teacher->id,
            'created_at' => now(),
            'updated_at' => now(),
        ];
    }

    private function parentEmail(string $class, int $roll): string
    {
        $tag = strtolower("parent-{$class}-{$roll}");
        $inbox = config('attendance.sample_parent_email');

        return $inbox ? str_replace('@', "+{$tag}@", $inbox) : "{$tag}@example.com";
    }
}
