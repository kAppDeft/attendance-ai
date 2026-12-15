<?php

namespace App\Mcp\Tools;

use App\Enums\AttendanceStatus;
use App\Services\AttendanceService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Validation\Rule;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tools\Annotations\IsDestructive;
use Laravel\Mcp\Server\Tools\Annotations\IsIdempotent;

#[Name('mark_attendance')]
#[Description('Saves attendance for one class on one day. Put each named student in "entries". For "everyone else", set "rest_status": it fills only students not marked yet, so a student missing from "entries" gets that status. Never guess a status the user did not give. Saves everything or nothing.')]
#[IsDestructive]
#[IsIdempotent]
class MarkAttendance extends AttendanceTool
{
    protected function result(Request $request): array
    {
        $input = $request->validate([
            'class_id' => ['required', 'integer'],
            'date' => ['required', 'date_format:Y-m-d'],
            'entries' => ['nullable', 'array', 'max:500'],
            'entries.*.student_id' => ['required', 'integer', 'distinct'],
            'entries.*.status' => ['required', Rule::in(self::statuses())],
            'rest_status' => ['nullable', Rule::in(self::statuses())],
        ]);

        $entries = AttendanceService::entries(array_values($input['entries'] ?? []));
        $rest = isset($input['rest_status']) ? AttendanceStatus::from($input['rest_status']) : null;

        return [
            'class_id' => $input['class_id'],
            'date' => $input['date'],
            ...$this->attendance->mark($this->user($request), $input['class_id'], $this->date($input['date']), $entries, $rest, 'mcp'),
        ];
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'class_id' => $schema->integer()->description('From list_classes.')->required(),
            'date' => $schema->string()->format('date')->description('YYYY-MM-DD. Not in the future.')->required(),
            'entries' => $schema->array()->items($schema->object([
                'student_id' => $schema->integer()->description('From find_students or get_attendance.')->required(),
                'status' => $schema->string()->enum(self::statuses())->required(),
            ]))->description('Students whose status the user gave.'),
            'rest_status' => $schema->string()->enum(self::statuses())->description('Status for every student in the class who is not marked yet and not in "entries".'),
        ];
    }
}
