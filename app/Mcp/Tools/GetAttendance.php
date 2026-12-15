<?php

namespace App\Mcp\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Validation\Rule;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('get_attendance')]
#[Description('Shows one class on one day: each marked student with their status, and the students not marked yet in a separate list. Not marked does not mean absent.')]
#[IsReadOnly]
class GetAttendance extends AttendanceTool
{
    protected function result(Request $request): array
    {
        $input = $request->validate([
            'class_id' => ['required', 'integer'],
            'date' => ['nullable', 'date_format:Y-m-d'],
            'status' => ['nullable', Rule::in(self::statuses())],
        ]);

        $date = $this->date($input['date'] ?? null);
        $roster = $this->attendance->roster($this->user($request), $input['class_id'], $date);
        $marked = $roster->whereNotNull('status');
        $notMarked = $roster->whereNull('status');

        return [
            'class_id' => $input['class_id'],
            'date' => $date->toDateString(),
            'counts' => [
                ...collect(self::statuses())->mapWithKeys(fn (string $status) => [$status => $marked->where('status', $status)->count()]),
                'not_marked' => $notMarked->count(),
            ],
            'students' => $this->rows(isset($input['status']) ? $marked->where('status', $input['status']) : $marked),
            'not_marked' => $this->rows($notMarked),
        ];
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'class_id' => $schema->integer()->description('From list_classes.')->required(),
            'date' => $schema->string()->format('date')->description('YYYY-MM-DD. Defaults to today at the school.'),
            'status' => $schema->string()->enum(self::statuses())->description('Only return students with this status.'),
        ];
    }
}
