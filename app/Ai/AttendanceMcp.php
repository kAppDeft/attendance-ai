<?php

namespace App\Ai;

use App\Enums\AttendanceStatus;
use App\Models\User;
use Illuminate\Support\Collection;
use Laravel\Ai\Approvals\PendingApproval;
use Laravel\Ai\Tools\McpTool;
use Laravel\Mcp\Client;
use Laravel\Mcp\Client\Primitives\Tool;
use Laravel\Sanctum\NewAccessToken;

/** The chat's only way to attendance data: the MCP server, as the signed-in user, for one reply. */
class AttendanceMcp
{
    private NewAccessToken $token;

    private Client $client;

    public function __construct(User $user)
    {
        $this->token = $user->createToken('chat', ['*'], now()->addMinutes(5));
        $this->client = Client::web(config('attendance.mcp_url'))->withToken($this->token->plainTextToken);
    }

    /** @return Collection<int, McpTool> anything not marked read-only waits for the user's Confirm */
    public function tools(): Collection
    {
        return $this->client->tools()->map(function (Tool $tool) {
            $wrapped = new McpTool($tool);

            return ($tool->annotations['readOnlyHint'] ?? false) === true ? $wrapped : $wrapped->requireApproval();
        })->values();
    }

    /** The package adds this prefix to every MCP tool. */
    public static function plainName(string $tool): string
    {
        return str($tool)->chopStart('mcp_tools_')->toString();
    }

    /**
     * What a waiting change would do, read from the server now. The AI's own wording is never used.
     *
     * @return array<string, mixed>|string the card, or why the change cannot be offered
     */
    public function preview(PendingApproval $approval): array|string
    {
        if (self::plainName($approval->tool) !== 'mark_attendance') {
            return 'This action is not available.';
        }

        $date = data_get($approval->arguments, 'date');
        $classId = data_get($approval->arguments, 'class_id');
        $rest = data_get($approval->arguments, 'rest_status');
        $entries = new Collection((array) data_get($approval->arguments, 'entries'));

        if (! $date || $entries->pluck('status')->push($rest)->filter()->contains(fn ($status) => AttendanceStatus::tryFrom((string) $status) === null)) {
            return 'A date and valid statuses are needed.';
        }

        $classes = $this->call('list_classes');
        $day = $this->call('get_attendance', ['class_id' => $classId, 'date' => $date]);

        if ($classes === null || $day === null) {
            return 'Class not found, or the date is not valid.';
        }
        if ($date > $classes['today']) {
            return 'Attendance cannot be marked for a future date.';
        }

        // ponytail: get_attendance lists at most 100 students, so larger classes cannot be marked by chat.
        $students = (new Collection((array) $day['students']))->concat($day['not_marked'])->keyBy('student_id');
        $wanted = $entries->pluck('status', 'student_id');

        if ($unknown = $wanted->keys()->diff($students->keys())->all()) {
            return 'Not in this class: student id '.implode(', ', $unknown).'.';
        }

        $lines = $students->map(fn (array $student, int $id) => [
            'name' => $student['name'],
            'from' => $student['status'],
            'to' => $wanted[$id] ?? ($student['status'] === null ? $rest : null),
        ]);
        $changes = $lines->filter(fn (array $line) => $line['to'] !== null && $line['to'] !== $line['from']);

        if ($changes->isEmpty()) {
            return 'Nothing would change: these students already have that status.';
        }

        return [
            'id' => $approval->id,
            'kind' => 'attendance',
            'class' => (new Collection((array) $classes['classes']))->firstWhere('id', $classId)['name'] ?? '',
            'date' => $date,
            'changes' => $changes->values()->all(),
            // Already marked differently, so "everyone else" leaves them alone.
            'kept' => $rest === null ? [] : $lines
                ->filter(fn (array $line) => $line['to'] === null && $line['from'] !== $rest)
                ->map(fn (array $line) => ['name' => $line['name'], 'status' => $line['from']])
                ->values()->all(),
        ];
    }

    public function close(): void
    {
        rescue(fn () => $this->client->disconnect(), report: false);
        $this->token->accessToken->delete();
    }

    /**
     * @param  array<string, mixed>  $arguments
     * @return array<string, mixed>|null
     */
    private function call(string $tool, array $arguments = []): ?array
    {
        $result = $this->client->callTool($tool, $arguments);

        return $result->isError ? null : $result->structuredContent;
    }
}
