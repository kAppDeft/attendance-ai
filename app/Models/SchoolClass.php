<?php

namespace App\Models;

use App\Enums\Role;
use Database\Factories\SchoolClassFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'teacher_id', 'archived_at'])]
class SchoolClass extends Model
{
    /** @use HasFactory<SchoolClassFactory> */
    use HasFactory;

    /**
     * Active classes this user may see: all for an admin, their own for a teacher.
     *
     * @return Builder<SchoolClass>
     */
    public static function visibleTo(User $user): Builder
    {
        return self::query()
            ->whereNull('archived_at')
            ->when($user->role !== Role::Admin, fn (Builder $query) => $query->where('teacher_id', $user->id));
    }

    /** @return BelongsTo<User, $this> */
    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return HasMany<Student, $this> */
    public function students(): HasMany
    {
        return $this->hasMany(Student::class);
    }

    protected function casts(): array
    {
        return ['archived_at' => 'datetime'];
    }
}
