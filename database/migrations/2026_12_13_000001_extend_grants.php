<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        Schema::table("diary_grants", function (Blueprint $table) {
            foreach (["share_goal", "allow_ai", "share_names", "share_notes"] as $field) {
                $table->boolean($field)->default(false);
            }
            $table->uuid("revision")->nullable();
        });
        DB::table("users")
            ->where("role", "admin")
            ->where("email", "hussamalbarouki@gmail.com")
            ->update(["ai_daily_limit" => 20]);
    }

    public function down(): void
    {
        Schema::table(
            "diary_grants",
            fn(Blueprint $table) => $table->dropColumn([
                "share_goal",
                "allow_ai",
                "share_names",
                "share_notes",
                "revision",
            ]),
        );
    }
};
