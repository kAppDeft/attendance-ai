<?php

namespace Tests\Feature\Mcp;

use App\Models\AttendanceChange;
use App\Models\AttendanceRecord;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Every check goes through the real address with a real token, as an outside AI client would. */
class AttendanceServerTest extends TestCase
{
    use RefreshDatabase;

    private User $teacher;

    private SchoolClass $class;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo(CarbonImmutable::parse('2026-12-14 06:00', 'UTC'));
        config(['app.debug' => false]);
        $this->teacher = User::factory()->create();
        $this->class = SchoolClass::factory()->for($this->teacher, 'teacher')->create(['name' => '5A']);
    }

    private function rpc(?string $token, string $method, array $params = []): TestResponse
    {
        $this->app['auth']->forgetGuards();

        return $this->withHeaders(array_filter([
            'Authorization' => $token ? 'Bearer '.$token : null,
            'Accept' => 'application/json, text/event-stream',
            'MCP-Protocol-Version' => '2025-06-18',
        ]))->postJson('/mcp/attendance', ['jsonrpc' => '2.0', 'id' => 1, 'method' => $method, 'params' => (object) $params]);
    }

    private function tool(string $name, array $arguments = [], ?User $as = null): array
    {
        $token = ($as ?? $this->teacher)->createToken('test')->plainTextToken;

        return $this->rpc($token, 'tools/call', ['name' => $name, 'arguments' => (object) $arguments])->assertOk()->json('result');
    }

    private function students(int $count): array
    {
        return Student::factory()->count($count)->for($this->class, 'schoolClass')->create()->all();
    }

    public function test_a_valid_token_is_required(): void
    {
        $expired = $this->teacher->createToken('old', ['*'], now()->subMinute())->plainTextToken;

        $this->rpc(null, 'tools/list')->assertUnauthorized();
        $this->rpc('1|wrong', 'tools/list')->assertUnauthorized();
        $this->rpc($expired, 'tools/list')->assertUnauthorized();
    }

    public function test_it_offers_five_tools_and_marks_the_four_readers_read_only(): void
    {
        $tools = collect($this->rpc($this->teacher->createToken('test')->plainTextToken, 'tools/list')->assertOk()->json('result.tools'))->keyBy('name');

        $this->assertSame(['list_classes', 'find_students', 'get_attendance', 'attendance_summary', 'mark_attendance'], $tools->keys()->all());
        $this->assertSame(4, $tools->where('annotations.readOnlyHint', true)->count());
        $this->assertTrue($tools['mark_attendance']['annotations']['destructiveHint']);
        $this->assertSame(['present', 'late', 'absent', 'excused'], $tools['mark_attendance']['inputSchema']['properties']['entries']['items']['properties']['status']['enum']);
    }

    public function test_list_classes_shows_only_the_users_classes(): void
    {
        $this->students(2);
        SchoolClass::factory()->create(['name' => '6A']);

        $this->assertSame([['id' => $this->class->id, 'name' => '5A', 'students' => 2]], $this->tool('list_classes')['structuredContent']['classes']);
        $this->assertCount(2, $this->tool('list_classes', as: User::factory()->admin()->create())['structuredContent']['classes']);
    }

    public function test_find_students_returns_every_match_the_user_may_see(): void
    {
        Student::factory()->for($this->class, 'schoolClass')->create(['name' => 'Rahul Verma', 'roll_no' => '3']);
        Student::factory()->for($this->class, 'schoolClass')->create(['name' => 'Rahul Joshi', 'roll_no' => '13']);
        Student::factory()->create(['name' => 'Rahul Elsewhere']);

        $this->assertSame(2, $this->tool('find_students', ['search' => 'rahul'])['structuredContent']['total']);
        $this->assertSame(['Rahul Joshi'], array_column($this->tool('find_students', ['search' => '13'])['structuredContent']['students'], 'name'));
        $this->assertSame(0, $this->tool('find_students', ['search' => '%'])['structuredContent']['total']);
    }

    public function test_get_attendance_separates_not_marked_from_absent(): void
    {
        [$absent, $present, $waiting] = $this->students(3);
        $this->tool('mark_attendance', ['class_id' => $this->class->id, 'date' => '2026-12-14', 'entries' => [
            ['student_id' => $absent->id, 'status' => 'absent'], ['student_id' => $present->id, 'status' => 'present'],
        ]]);

        $day = $this->tool('get_attendance', ['class_id' => $this->class->id, 'status' => 'absent'])['structuredContent'];

        $this->assertSame('2026-12-14', $day['date']);
        $this->assertSame([$absent->id], array_column($day['students'], 'student_id'));
        $this->assertSame([$waiting->id], array_column($day['not_marked'], 'student_id'));
        $this->assertSame(1, $day['counts']['not_marked']);
    }

    public function test_summary_filters_below_a_percentage(): void
    {
        [$low, $high] = $this->students(2);
        $this->tool('mark_attendance', ['class_id' => $this->class->id, 'date' => '2026-12-14', 'entries' => [
            ['student_id' => $low->id, 'status' => 'absent'], ['student_id' => $high->id, 'status' => 'present'],
        ]]);

        $result = $this->tool('attendance_summary', ['class_id' => $this->class->id, 'below_percent' => 75])['structuredContent'];

        $this->assertSame(['2026-12-01', '2026-12-14'], [$result['from'], $result['to']]);
        $this->assertSame([$low->id], array_column($result['students'], 'student_id'));
    }

    public function test_mark_attendance_saves_and_records_that_it_came_through_mcp(): void
    {
        [$rahul, $asha] = $this->students(2);

        $result = $this->tool('mark_attendance', [
            'class_id' => $this->class->id, 'date' => '2026-12-14',
            'entries' => [['student_id' => $rahul->id, 'status' => 'absent']], 'rest_status' => 'present',
        ]);

        $this->assertFalse($result['isError']);
        $this->assertCount(2, $result['structuredContent']['saved']);
        $this->assertSame('present', AttendanceRecord::firstWhere('student_id', $asha->id)->status->value);
        $this->assertSame(['mcp'], AttendanceChange::distinct()->pluck('via')->all());
    }

    public function test_another_teachers_class_is_not_found_on_every_tool(): void
    {
        [$student] = $this->students(1);
        $other = User::factory()->create();
        $calls = [
            'find_students' => ['search' => 'a', 'class_id' => $this->class->id],
            'get_attendance' => ['class_id' => $this->class->id],
            'attendance_summary' => ['student_id' => $student->id],
            'mark_attendance' => ['class_id' => $this->class->id, 'date' => '2026-12-14', 'entries' => [['student_id' => $student->id, 'status' => 'present']]],
        ];

        foreach ($calls as $name => $arguments) {
            $result = $this->tool($name, $arguments, $other);
            $this->assertTrue($result['isError'], $name);
            $this->assertSame('Class or student not found.', $result['content'][0]['text'], $name);
        }
        $this->assertSame(0, AttendanceRecord::count());
    }

    public function test_bad_input_gives_a_readable_error_and_saves_nothing(): void
    {
        [$student] = $this->students(1);
        $base = ['class_id' => $this->class->id, 'date' => '2026-12-14'];
        $bad = [
            'status' => [...$base, 'entries' => [['student_id' => $student->id, 'status' => 'sick']]],
            'future date' => [...$base, 'date' => '2026-12-15', 'rest_status' => 'present'],
            'same student twice' => [...$base, 'entries' => [['student_id' => $student->id, 'status' => 'present'], ['student_id' => $student->id, 'status' => 'absent']]],
            'nothing to mark' => $base,
        ];

        foreach ($bad as $case => $arguments) {
            $result = $this->tool('mark_attendance', $arguments);
            $this->assertTrue($result['isError'], $case);
            $this->assertStringNotContainsString('internal', $result['content'][0]['text'], $case);
        }
        $this->assertSame(0, AttendanceRecord::count());
    }

    public function test_lists_stop_at_one_hundred_and_state_the_total(): void
    {
        $this->students(101);

        $day = $this->tool('get_attendance', ['class_id' => $this->class->id])['structuredContent'];

        $this->assertCount(100, $day['not_marked']);
        $this->assertSame(101, $day['counts']['not_marked']);
        $this->assertSame(101, $this->tool('attendance_summary', ['class_id' => $this->class->id])['structuredContent']['total']);
    }

    public function test_the_token_command_prints_a_working_token(): void
    {
        $this->artisan('mcp:token', ['email' => 'nobody@example.com'])->assertFailed();
        $this->artisan('mcp:token', ['email' => $this->teacher->email])->assertSuccessful();

        $this->assertSame(1, $this->teacher->tokens()->whereNotNull('expires_at')->count());
    }
}
