<?php

namespace App\Models;

use Database\Factories\StudentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** `in_class_since` is a plain Y-m-d string so it compares the same on SQLite and MySQL. */
#[Fillable(['school_class_id', 'name', 'roll_no', 'in_class_since', 'parent_email', 'archived_at'])]
class Student extends Model
{
    /** @use HasFactory<StudentFactory> */
    use HasFactory;

    /** @return BelongsTo<SchoolClass, $this> */
    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class);
    }

    /**
     * Part of a name, or an exact roll number.
     *
     * @param  Builder<Student>  $query
     */
    #[Scope]
    protected function matching(Builder $query, string $search): void
    {
        $query->where(fn (Builder $query) => $query
            ->whereRaw("name like ? escape '!'", ['%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $search).'%'])
            ->orWhere('roll_no', $search));
    }

    protected function casts(): array
    {
        return ['archived_at' => 'datetime'];
    }
}
