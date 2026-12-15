<?php

namespace App\Mcp\Tools;

use App\Models\SchoolClass;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('list_classes')]
#[Description('Lists the classes the signed-in user can see, with their ids and student counts. Use it to turn a class name such as "5A" into a class_id.')]
#[IsReadOnly]
class ListClasses extends AttendanceTool
{
    protected function result(Request $request): array
    {
        $classes = SchoolClass::visibleTo($this->user($request))
            ->withCount(['students' => fn ($query) => $query->whereNull('archived_at')])
            ->orderBy('name')
            ->get()
            ->toBase()
            ->map(fn (SchoolClass $class) => ['id' => $class->id, 'name' => $class->name, 'students' => $class->students_count]);

        return ['today' => $this->attendance->today()->toDateString(), 'total' => $classes->count(), 'classes' => $this->rows($classes)];
    }
}
