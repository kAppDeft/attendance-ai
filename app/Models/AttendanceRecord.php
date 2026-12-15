<?php

namespace App\Models;

use App\Enums\AttendanceStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * `date` is a plain Y-m-d string so it compares the same on SQLite and MySQL.
 *
 * @property AttendanceStatus $status
 */
#[Fillable(['student_id', 'school_class_id', 'date', 'status', 'marked_by'])]
class AttendanceRecord extends Model
{
    /** @return BelongsTo<Student, $this> */
    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    protected function casts(): array
    {
        return ['status' => AttendanceStatus::class];
    }
}
