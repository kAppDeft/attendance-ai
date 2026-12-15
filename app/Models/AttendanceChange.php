<?php

namespace App\Models;

use App\Enums\AttendanceStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** Append-only history: rows are never updated or deleted. */
#[Fillable(['attendance_record_id', 'user_id', 'old_status', 'new_status', 'via'])]
class AttendanceChange extends Model
{
    const UPDATED_AT = null;

    protected function casts(): array
    {
        return ['old_status' => AttendanceStatus::class, 'new_status' => AttendanceStatus::class];
    }
}
