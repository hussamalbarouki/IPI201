<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\SiteSettings;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CoachController
{
    public function saveSettings(Request $request)
    {
        $settings = SiteSettings::current();
        $settings->update(
            $request->validate([
                "site_name" => "required|string|max:80",
                "registration_open" => "required|boolean",
                "assistant_enabled" => "required|boolean",
                "default_daily_limit" => "required|integer|min:0|max:2147483647",
            ]),
        );
        return $settings;
    }

    public function accounts(Request $request)
    {
        $filters = $request->validate([
            "search" => "nullable|string|max:190",
            "status" => ["nullable", Rule::in(["active", "disabled"])],
        ]);
        $today = now("Asia/Damascus")->toDateString();
        $players = User::where("role", "trainee")
            ->select("id", "name", "email", "status", "ai_daily_limit", "created_at")
            ->selectSub(
                DB::table("ai_daily_usage")
                    ->select("used_count")
                    ->whereColumn("user_id", "users.id")
                    ->where("usage_date", $today),
                "used_today",
            );
        if ($search = $filters["search"] ?? "") {
            $players->where(
                fn($query) => $query
                    ->where("name", "like", "%$search%")
                    ->orWhere("email", "like", "%$search%"),
            );
        }
        if ($status = $filters["status"] ?? "") {
            $players->where("status", $status);
        }
        return $players->orderByDesc("id")->paginate(20);
    }

    public function overview()
    {
        $counts = User::where("role", "trainee")
            ->selectRaw("status, count(*) as total")
            ->groupBy("status")
            ->pluck("total", "status");
        $used = DB::table("ai_daily_usage")
            ->join("users", "users.id", "=", "ai_daily_usage.user_id")
            ->where("users.role", "trainee")
            ->where("usage_date", now("Asia/Damascus")->toDateString())
            ->sum("used_count");
        return [
            "players" => $counts->sum(),
            "active" => (int) $counts->get("active", 0),
            "disabled" => (int) $counts->get("disabled", 0),
            "requests_today" => (int) $used,
        ];
    }

    public function manage(Request $request, int $id)
    {
        $data = $request->validate([
            "name" => "sometimes|required|string|max:120",
            "status" => ["sometimes", "required", Rule::in(["active", "disabled"])],
            "ai_daily_limit" => "sometimes|required|integer|min:0|max:2147483647",
        ]);
        abort_if(!$data, 422, "لم تُحدّد بيانات للتعديل.");
        User::where("role", "trainee")->findOrFail($id)->forceFill($data)->save();
        return response()->noContent();
    }
}
