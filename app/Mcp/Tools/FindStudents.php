<?php

namespace App\Mcp\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('find_students')]
#[Description('Finds students by part of their name or by exact roll number. Returns every match with its class. When more than one student matches, ask the user which one they mean.')]
#[IsReadOnly]
class FindStudents extends AttendanceTool
{
    protected function result(Request $request): array
    {
        $input = $request->validate([
            'search' => ['required', 'string', 'max:120'],
            'class_id' => ['nullable', 'integer'],
        ]);

        $students = $this->attendance->findStudents($this->user($request), $input['search'], $input['class_id'] ?? null);

        return ['total' => $students->count(), 'students' => $this->rows($students)];
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'search' => $schema->string()->description('Part of a name, or an exact roll number.')->required(),
            'class_id' => $schema->integer()->description('Only look in this class.'),
        ];
    }
}
