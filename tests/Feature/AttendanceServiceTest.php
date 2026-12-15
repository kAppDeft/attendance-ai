<?php

namespace Tests\Feature;

use App\Enums\AttendanceStatus as S;
use App\Models\AttendanceChange;
use App\Models\AttendanceRecord;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\User;
use App\Services\AttendanceService;
use Carbon\CarbonImmutable;
use Database\Seeders\DemoSeeder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class AttendanceServiceTest extends TestCase
{
    use RefreshDatabase;

    private AttendanceService $service;

    private User $teacher;

    private SchoolClass $class;

    private CarbonImmutable $today;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo(CarbonImmutable::parse('2026-12-14 06:00', 'UTC'));
        $this->service = app(AttendanceService::class);
        $this->teacher = User::factory()->create();
        $this->class = SchoolClass::factory()->for($this->teacher, 'teacher')->create(['name' => '5A']);
        $this->today = $this->service->today();
    }

    private function student(array $attributes = []): Student
    {
        return Student::factory()->for($this->class, 'schoolClass')->create($attributes);
    }

    private function mark(array $entries, ?S $rest = null, ?CarbonImmutable $date = null, ?User $user = null, ?SchoolClass $class = null): array
    {
        return $this->service->mark($user ?? $this->teacher, ($class ?? $this->class)->id, $date ?? $this->today, $entries, $rest, 'web');
    }

    public function test_percentage_counts_late_as_attended_and_ignores_excused_and_unmarked(): void
    {
        $student = $this->student();
        foreach ([S::Present, S::Late, S::Absent, S::Excused] as $i => $status) {
            $this->mark([$student->id => $status], date: $this->today->subDays($i));
        }

        $row = $this->service->summary($this->teacher, $this->class->id, null, $this->today->subDays(10), $this->today)->sole();

        $this->assertSame([1, 1, 1, 1], [$row['present'], $row['late'], $row['absent'], $row['excused']]);
        $this->assertSame(66.7, $row['percent']);
    }

    public function test_student_with_no_marked_days_has_no_percentage_and_is_not_below_a_threshold(): void
    {
        $this->student();
        $range = [$this->today->subDays(10), $this->today];

        $this->assertNull($this->service->summary($this->teacher, $this->class->id, null, ...$range)->sole()['percent']);
        $this->assertCount(0, $this->service->summary($this->teacher, $this->class->id, null, ...[...$range, 75.0]));
    }

    public function test_below_threshold_is_strict(): void
    {
        $student = $this->student();
        foreach ([S::Present, S::Present, S::Present, S::Absent] as $i => $status) {
            $this->mark([$student->id => $status], date: $this->today->subDays($i));
        }
        $range = [$this->today->subDays(10), $this->today];

        $this->assertCount(0, $this->service->summary($this->teacher, $this->class->id, null, ...[...$range, 75.0]));
        $this->assertCount(1, $this->service->summary($this->teacher, $this->class->id, null, ...[...$range, 75.1]));
    }

    public function test_empty_class_has_an_empty_roster_and_zero_counts(): void
    {
        $this->assertCount(0, $this->service->roster($this->teacher, $this->class->id, $this->today));
        $this->assertSame(0, $this->service->dayCounts($this->teacher, $this->today)->sole()['unmarked']);
    }

    public function test_future_date_is_refused(): void
    {
        $this->expectException(ValidationException::class);
        $this->mark([$this->student()->id => S::Present], date: $this->today->addDay());
    }

    public function test_a_student_outside_the_class_refuses_the_whole_request(): void
    {
        $inside = $this->student();
        $outside = Student::factory()->create();

        try {
            $this->mark([$inside->id => S::Present, $outside->id => S::Present]);
            $this->fail('Expected a validation error.');
        } catch (ValidationException) {
            $this->assertSame(0, AttendanceRecord::count());
        }
    }

    public function test_an_empty_request_is_refused(): void
    {
        $this->expectException(ValidationException::class);
        $this->mark([]);
    }

    public function test_rest_fills_only_unmarked_students_and_reports_who_was_kept(): void
    {
        [$excused, $rahul, $asha] = [$this->student(), $this->student(), $this->student()];
        $this->mark([$excused->id => S::Excused]);

        $result = $this->mark([$rahul->id => S::Absent], S::Present);

        $this->assertEqualsCanonicalizing([$rahul->id, $asha->id], array_column($result['saved'], 'student_id'));
        $this->assertSame([$excused->id], array_column($result['kept'], 'student_id'));
        $this->assertSame('excused', AttendanceRecord::firstWhere('student_id', $excused->id)->status->value);
        $this->assertSame('present', AttendanceRecord::firstWhere('student_id', $asha->id)->status->value);
    }

    public function test_marking_again_keeps_one_record_and_logs_each_real_change(): void
    {
        $student = $this->student();
        $this->mark([$student->id => S::Absent]);
        $changed = $this->mark([$student->id => S::Late]);
        $same = $this->mark([$student->id => S::Late]);

        $this->assertSame('absent', $changed['changed'][0]['old_status']);
        $this->assertCount(1, $same['unchanged']);
        $this->assertSame(1, AttendanceRecord::count());
        $this->assertSame([[null, 'absent'], ['absent', 'late']], AttendanceChange::orderBy('id')->get()
            ->map(fn ($c) => [$c->old_status?->value, $c->new_status->value])->all());
        $this->assertSame($this->teacher->id, AttendanceChange::first()->user_id);
    }

    public function test_another_teachers_class_is_not_found_but_admin_sees_it(): void
    {
        $student = $this->student();
        $this->mark([$student->id => S::Present], user: User::factory()->admin()->create());

        $this->expectException(ModelNotFoundException::class);
        $this->service->roster(User::factory()->create(), $this->class->id, $this->today);
    }

    public function test_another_teachers_student_summary_is_not_found(): void
    {
        $this->expectException(ModelNotFoundException::class);
        $this->service->summary(User::factory()->create(), null, $this->student()->id, $this->today, $this->today);
    }

    public function test_archived_class_is_not_found(): void
    {
        $this->class->update(['archived_at' => now()]);

        $this->expectException(ModelNotFoundException::class);
        $this->service->roster($this->teacher, $this->class->id, $this->today);
    }

    public function test_moved_student_keeps_old_records_and_joins_the_new_class_from_the_move_date(): void
    {
        $student = $this->student(['in_class_since' => '2026-12-01']);
        $yesterday = $this->today->subDay();
        $this->mark([$student->id => S::Absent], date: $yesterday);
        $this->mark([$student->id => S::Present]);

        $newTeacher = User::factory()->create();
        $newClass = SchoolClass::factory()->for($newTeacher, 'teacher')->create();
        $student->update(['school_class_id' => $newClass->id, 'in_class_since' => $this->today->toDateString()]);

        // Already marked today in the old class, and not yet a member yesterday.
        $this->assertCount(0, $this->service->roster($newTeacher, $newClass->id, $this->today));
        $this->assertCount(0, $this->service->roster($newTeacher, $newClass->id, $yesterday));

        $this->mark([$student->id => S::Excused], date: $yesterday);
        $this->assertSame('excused', $this->service->roster($this->teacher, $this->class->id, $yesterday)->sole()['status']);

        $this->travel(1)->days();
        $this->assertNull($this->service->roster($newTeacher, $newClass->id, $this->service->today())->sole()['status']);
        $this->assertCount(0, $this->service->roster($this->teacher, $this->class->id, $this->service->today()));
    }

    public function test_archived_student_appears_only_on_marked_days(): void
    {
        $student = $this->student(['in_class_since' => '2026-12-01']);
        $this->mark([$student->id => S::Present], date: $this->today->subDay());
        $student->update(['archived_at' => now()]);

        $this->assertCount(0, $this->service->roster($this->teacher, $this->class->id, $this->today));
        $this->assertCount(1, $this->service->roster($this->teacher, $this->class->id, $this->today->subDay()));
    }

    public function test_today_follows_the_school_timezone(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-14 19:00', 'UTC'));

        $this->assertSame('2026-12-15', $this->service->today()->toDateString());
    }

    public function test_day_counts_match_the_roster(): void
    {
        [$a, $b] = [$this->student(), $this->student()];
        $this->student();
        $this->mark([$a->id => S::Present, $b->id => S::Absent]);

        $row = $this->service->dayCounts($this->teacher, $this->today)->sole();

        $this->assertSame([1, 1, 0, 0, 1], [$row['present'], $row['absent'], $row['late'], $row['excused'], $row['unmarked']]);
    }

    public function test_demo_data_supports_the_demo_script(): void
    {
        $this->seed(DemoSeeder::class);
        $class = SchoolClass::where('name', '5A')->whereKeyNot($this->class->id)->sole();
        $teacher = $class->teacher;
        $roster = $this->service->roster($teacher, $class->id, $this->today);

        $this->assertNotEmpty($roster->where('status', 'absent'));
        $this->assertCount(2, $roster->whereNull('status')->filter(fn ($row) => str_starts_with($row['name'], 'Rahul ')));
        $this->assertNotEmpty($this->service->summary($teacher, $class->id, null, $this->today->startOfMonth(), $this->today, 75.0));
        $this->assertTrue($this->service->dayCounts(User::where('role', 'admin')->first(), $this->today)
            ->contains(fn ($row) => $row['unmarked'] > 0 && $row['present'] === 0));
    }
}
