<?php

namespace App\Mcp\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('attendance_summary')]
#[Description('Totals and attendance percentage per student between two dates, for one class, one student, or every class the user can see. Late counts as attended; excused and unmarked days are left out. A null percent means no marked days.')]
#[IsReadOnly]
class AttendanceSummary extends AttendanceTool
{
    protected function result(Request $request): array
    {
        $input = $request->validate([
            'class_id' => ['nullable', 'integer'],
            'student_id' => ['nullable', 'integer'],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            'below_percent' => ['nullable', 'numeric', 'between:0,100'],
        ]);

        $to = $this->date($input['to'] ?? null);
        $from = isset($input['from']) ? $this->date($input['from']) : $to->startOfMonth();
        $below = isset($input['below_percent']) ? (float) $input['below_percent'] : null;
        $students = $this->attendance->summary($this->user($request), $input['class_id'] ?? null, $input['student_id'] ?? null, $from, $to, $below);

        return [
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'total' => $students->count(),
            'students' => $this->rows($students),
        ];
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'class_id' => $schema->integer()->description('From list_classes.'),
            'student_id' => $schema->integer()->description('From find_students.'),
            'from' => $schema->string()->format('date')->description('YYYY-MM-DD. Defaults to the first day of the month of "to".'),
            'to' => $schema->string()->format('date')->description('YYYY-MM-DD. Defaults to today at the school.'),
            'below_percent' => $schema->number()->min(0)->max(100)->description('Only students below this percentage, lowest first.'),
        ];
    }
}
