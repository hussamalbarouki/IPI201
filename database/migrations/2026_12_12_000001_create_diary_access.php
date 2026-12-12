<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('diary_grants', function (Blueprint $table) {
            $table->foreignId('user_id')->primary()->constrained()->cascadeOnDelete();
            $table->string('scope', 10);
            $table->date('from_date');
            $table->date('to_date');
        });
        Schema::table('site_settings', fn (Blueprint $t) => $t->json('assistant_modes')->nullable());
        Schema::table('users', fn (Blueprint $t) => $t->boolean('is_demo')->default(false));
    }

    public function down(): void
    {
        Schema::dropIfExists('diary_grants');
        Schema::table('site_settings', fn (Blueprint $t) => $t->dropColumn('assistant_modes'));
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('is_demo'));
    }
};
