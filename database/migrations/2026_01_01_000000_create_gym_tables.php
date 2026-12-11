<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('users', function (Blueprint $t) {
            $t->id();
            $t->string('name', 120);
            $t->string('email', 190)->unique();
            $t->string('password');
            $t->string('role', 20)->default('trainee');
            $t->string('goal', 30)->nullable();
            $t->string('status', 20)->default('active');
            $t->unsignedInteger('ai_daily_limit')->default(5);
            $t->timestamp('created_at')->useCurrent();
        });
        foreach (['activity', 'meal'] as $kind) {
            Schema::create($kind.'_logs', function (Blueprint $t) use ($kind) {
                $t->id();
                $t->foreignId('user_id')->constrained()->cascadeOnDelete();
                $t->date($kind.'_date');
                $t->string('name', 120);
                if ($kind === 'activity') {
                    $t->unsignedSmallInteger('duration_minutes');
                } else {
                    $t->unsignedInteger('calories')->nullable();
                }
                $t->text('note')->nullable();
                $t->timestamp('created_at')->useCurrent();
                $t->index(['user_id', $kind.'_date']);
            });
        }
        Schema::create('password_reset_tokens', function (Blueprint $t) {
            $t->string('email', 190)->primary();
            $t->string('token');
            $t->timestamp('created_at');
        });
        Schema::create('ai_daily_usage', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->date('usage_date');
            $t->unsignedInteger('used_count')->default(0);
            $t->unique(['user_id', 'usage_date']);
        });
    }

    public function down(): void
    {
        foreach (['ai_daily_usage', 'password_reset_tokens', 'meal_logs', 'activity_logs', 'users'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
