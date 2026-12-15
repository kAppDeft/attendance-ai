<?php

namespace Tests\Feature\Web;

use App\Enums\AttendanceStatus;
use App\Models\AttendanceRecord;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\User;
use App\Services\AttendanceService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Page;
use Tests\TestCase;

class ScreensTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $teacher;

    private SchoolClass $own;

    private SchoolClass $other;

    private Student $student;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo(CarbonImmutable::parse('2026-12-14 06:00', 'UTC'));
        $this->admin = User::factory()->admin()->create();
        $this->teacher = User::factory()->create();
        $this->own = SchoolClass::factory()->for($this->teacher, 'teacher')->create(['name' => '5A']);
        $this->other = SchoolClass::factory()->create(['name' => '6A']);
        $this->student = Student::factory()->for($this->own, 'schoolClass')->create(['name' => 'Rahul Sharma', 'roll_no' => '1']);
    }

    private function mark(Student $student, string $date, AttendanceStatus $status): void
    {
        app(AttendanceService::class)->mark($this->admin, $student->school_class_id, CarbonImmutable::parse($date), [$student->id => $status], null, 'web');
    }

    public function test_every_screen_needs_a_login(): void
    {
        foreach (['/dashboard', '/attendance', '/classes', '/students', '/reports'] as $url) {
            $this->get($url)->assertRedirect('/login');
        }
        $this->postJson("/attendance/{$this->own->id}")->assertUnauthorized();
    }

    public function test_registration_is_closed(): void
    {
        $this->get('/register')->assertNotFound();
        $this->post('/register', ['name' => 'X', 'email' => 'x@example.com', 'password' => 'password', 'password_confirmation' => 'password'])->assertNotFound();
    }

    public function test_home_counts_only_the_classes_the_user_can_see(): void
    {
        $this->mark($this->student, '2026-12-14', AttendanceStatus::Absent);
        Student::factory()->for($this->other, 'schoolClass')->create();

        $this->actingAs($this->teacher)->get('/dashboard')->assertInertia(fn (Page $page) => $page
            ->component('dashboard')
            ->where('today', '2026-12-14')
            ->has('classes', 1)
            ->where('classes.0.absent', 1)
            ->has('low', 1)
            ->where('days.0.date', '2026-12-14'));
        $this->actingAs($this->admin)->get('/dashboard')->assertInertia(fn (Page $page) => $page->has('classes', 2));
    }

    public function test_thirty_days_means_the_same_thirty_days_on_every_screen(): void
    {
        $this->student->update(['in_class_since' => '2026-11-01']);
        $this->mark($this->student, '2026-11-14', AttendanceStatus::Absent); // the 31st day back
        $this->mark($this->student, '2026-11-15', AttendanceStatus::Present); // the 30th

        $this->actingAs($this->teacher);
        $this->get('/reports?days=30')->assertInertia(fn (Page $page) => $page->where('total.percent', 100)->where('total.absent', 0));
        $this->get('/classes')->assertInertia(fn (Page $page) => $page->where('classes.0.percent', 100));
        $this->get('/dashboard')->assertInertia(fn (Page $page) => $page->has('low', 0)->has('days', 1));
    }

    public function test_home_works_for_a_teacher_without_classes(): void
    {
        $this->actingAs(User::factory()->create())->get('/dashboard')
            ->assertInertia(fn (Page $page) => $page->has('classes', 0)->has('low', 0)->has('days', 0));
        $this->get('/attendance')->assertInertia(fn (Page $page) => $page->where('class', null)->has('roster', 0));
        $this->get('/reports')->assertOk();
    }

    public function test_a_teacher_takes_attendance_and_sees_it_after_a_reload(): void
    {
        $this->actingAs($this->teacher)
            ->postJson("/attendance/{$this->own->id}", ['date' => '2026-12-14', 'entries' => [['student_id' => $this->student->id, 'status' => 'late']]])
            ->assertOk()
            ->assertJsonPath('roster.0.status', 'late');

        $this->get("/attendance?class={$this->own->id}&date=2026-12-14")->assertInertia(fn (Page $page) => $page
            ->component('attendance')
            ->where('class.name', '5A')
            ->where('roster.0.status', 'late'));
        $this->assertDatabaseHas('attendance_changes', ['user_id' => $this->teacher->id, 'via' => 'web', 'new_status' => 'late']);
    }

    public function test_a_teacher_cannot_reach_another_teachers_class(): void
    {
        $this->actingAs($this->teacher);

        $this->get("/attendance?class={$this->other->id}")->assertNotFound();
        $this->get("/students?class={$this->other->id}")->assertNotFound();
        $this->get("/reports?class={$this->other->id}")->assertNotFound();
        $this->postJson("/attendance/{$this->other->id}", ['date' => '2026-12-14', 'rest' => 'present'])->assertNotFound();
        $this->assertSame(0, AttendanceRecord::count());
    }

    public function test_marking_refuses_future_dates_unknown_statuses_and_students_of_another_class(): void
    {
        $outsider = Student::factory()->for($this->other, 'schoolClass')->create();
        $post = fn (array $data) => $this->actingAs($this->teacher)->postJson("/attendance/{$this->own->id}", $data);

        $post(['date' => '2026-12-15', 'rest' => 'present'])->assertUnprocessable();
        $post(['date' => '2026-12-14', 'rest' => 'asleep'])->assertUnprocessable();
        $post(['date' => '2026-12-14', 'entries' => [['student_id' => $outsider->id, 'status' => 'absent']]])->assertUnprocessable();
        $this->assertSame(0, AttendanceRecord::count());
    }

    public function test_only_an_admin_changes_classes_and_students(): void
    {
        $this->actingAs($this->teacher);

        $this->postJson('/classes', ['name' => '7A'])->assertForbidden();
        $this->putJson("/classes/{$this->own->id}", ['name' => '7A'])->assertForbidden();
        $this->putJson("/classes/{$this->own->id}/archived", ['archived' => true])->assertForbidden();
        $this->postJson('/students', [])->assertForbidden();
        $this->putJson("/students/{$this->student->id}", [])->assertForbidden();
        $this->putJson("/students/{$this->student->id}/archived", ['archived' => true])->assertForbidden();
        $this->assertSame('5A', $this->own->fresh()->name);
        $this->get('/students?archived=1')->assertForbidden();
        $this->get('/classes')->assertInertia(fn (Page $page) => $page->has('classes', 1)->where('canManage', false)->has('teachers', 0));
    }

    public function test_an_admin_creates_edits_and_archives_a_class(): void
    {
        $this->actingAs($this->admin);

        $this->post('/classes', ['name' => '7A', 'teacher_id' => $this->teacher->id])->assertSessionHasNoErrors();
        $class = SchoolClass::firstWhere('name', '7A');
        $this->assertSame($this->teacher->id, $class->teacher_id);

        $this->put("/classes/{$class->id}", ['name' => '7B', 'teacher_id' => null])->assertSessionHasNoErrors();
        $this->assertNull($class->fresh()->teacher_id);

        $this->put("/classes/{$class->id}/archived", ['archived' => true]);
        $this->assertNotNull($class->fresh()->archived_at);
        $this->put("/classes/{$class->id}/archived", ['archived' => false]);
        $this->assertNull($class->fresh()->archived_at);

        $this->post('/classes', ['name' => '5A'])->assertSessionHasErrors('name');
    }

    public function test_an_admin_adds_and_edits_a_student_and_moves_them_from_today(): void
    {
        $this->actingAs($this->admin);
        $data = ['name' => 'Asha Rao', 'roll_no' => '2', 'school_class_id' => $this->own->id, 'parent_email' => 'parent@example.com'];

        $this->post('/students', $data)->assertSessionHasNoErrors();
        $asha = Student::firstWhere('name', 'Asha Rao');
        $this->assertSame('2026-12-14', $asha->in_class_since);
        $this->post('/students', ['name' => 'Copy'] + $data)->assertSessionHasErrors('roll_no');

        $asha->update(['in_class_since' => '2026-06-01']);
        $this->put("/students/{$asha->id}", ['name' => 'Asha R'] + $data)->assertSessionHasNoErrors();
        $this->assertSame('2026-06-01', $asha->fresh()->in_class_since);

        $this->put("/students/{$asha->id}", ['school_class_id' => $this->other->id] + $data)->assertSessionHasNoErrors();
        $this->assertSame('2026-12-14', $asha->fresh()->in_class_since);

        $this->put("/students/{$asha->id}/archived", ['archived' => true]);
        $this->get('/students?search=Asha')->assertInertia(fn (Page $page) => $page->has('students.data', 0));
        $this->get('/students?archived=1')->assertInertia(fn (Page $page) => $page->has('students.data', 1));
    }

    public function test_reports_show_the_daily_trend_each_class_and_each_student(): void
    {
        $this->mark($this->student, '2026-12-10', AttendanceStatus::Present);
        $this->mark($this->student, '2026-12-11', AttendanceStatus::Absent);
        $this->mark($this->student, '2026-12-14', AttendanceStatus::Excused);

        $this->actingAs($this->teacher)->get('/reports?days=30')->assertInertia(fn (Page $page) => $page
            ->has('days', 3)
            ->where('days.0', ['date' => '2026-12-10', 'present' => 1, 'late' => 0, 'absent' => 0, 'excused' => 0, 'percent' => 100])
            ->where('days.1.percent', 0)
            ->where('days.2.percent', null)
            ->where('classes.0.name', '5A')
            ->where('classes.0.percent', 50)
            ->where('students.0.percent', 50));
        $this->get('/reports?days=12')->assertRedirect();
    }
}
