<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('site_settings', function (Blueprint $table) {
            $table->unsignedTinyInteger('id')->primary();
            $table->string('site_name', 80);
            $table->boolean('registration_open');
            $table->boolean('assistant_enabled')->default(true);
            $table->unsignedInteger('default_daily_limit');
        });
        DB::table('site_settings')->insert(['id' => 1, 'site_name' => 'Hussam Gym', 'registration_open' => true, 'default_daily_limit' => 5]);
    }

    public function down(): void
    {
        Schema::dropIfExists('site_settings');
    }
};
