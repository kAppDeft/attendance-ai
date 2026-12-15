<?php

use App\Http\Controllers\AttendanceController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\SchoolClassController;
use App\Http\Controllers\StudentController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware('auth')->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::get('attendance', [AttendanceController::class, 'index'])->name('attendance');
    Route::post('attendance/{classId}', [AttendanceController::class, 'store'])->whereNumber('classId')->name('attendance.store');
    Route::get('classes', [SchoolClassController::class, 'index'])->name('classes');
    Route::get('students', [StudentController::class, 'index'])->name('students');
    Route::get('reports', ReportController::class)->name('reports');

    Route::middleware('can:manage-school')->group(function () {
        Route::post('classes', [SchoolClassController::class, 'store'])->name('classes.store');
        Route::put('classes/{class}', [SchoolClassController::class, 'update'])->name('classes.update');
        Route::put('classes/{class}/archived', [SchoolClassController::class, 'archive'])->name('classes.archive');
        Route::post('students', [StudentController::class, 'store'])->name('students.store');
        Route::put('students/{student}', [StudentController::class, 'update'])->name('students.update');
        Route::put('students/{student}/archived', [StudentController::class, 'archive'])->name('students.archive');
    });

    Route::middleware('throttle:chat')->group(function () {
        Route::post('chat', [ChatController::class, 'store'])->name('chat.store');
        Route::post('chat/{conversation}/decision', [ChatController::class, 'decide'])->name('chat.decide');
    });
});

require __DIR__.'/settings.php';
