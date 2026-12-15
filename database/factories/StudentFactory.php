<?php

namespace Database\Factories;

use App\Models\SchoolClass;
use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Student> */
class StudentFactory extends Factory
{
    public function definition(): array
    {
        return [
            'school_class_id' => SchoolClass::factory(),
            'name' => fake()->name(),
            'roll_no' => (string) fake()->unique()->numberBetween(1, 99999),
            'in_class_since' => '2026-01-01',
            'parent_email' => fake()->safeEmail(),
        ];
    }
}
