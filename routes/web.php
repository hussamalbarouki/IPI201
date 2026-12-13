<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\CoachController;
use App\Http\Controllers\LogController;
use App\Http\Middleware\ActiveRole;
use App\Services\AIService;
use App\Http\Controllers\AnalysisController;
use App\Http\Controllers\DiaryController;
use App\Services\DemoPlayer;
use App\Models\SiteSettings;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

foreach (["/", "/register", "/reset"] as $page) {
    Route::get(
        $page,
        fn() => response()
            ->view("gym", ["settings" => SiteSettings::current()])
            ->header("Cache-Control", "private, no-store"),
    );
}
Route::pattern("kind", "activity|meal");
Route::pattern("id", "[0-9]+");
Route::prefix("api")->group(function () {
    Route::middleware("throttle:10,1")->group(function () {
        foreach (["register", "login", "forgot", "reset"] as $action) {
            Route::post($action, [AccountController::class, $action]);
        }
    });
    Route::middleware(ActiveRole::class)->group(function () {
        Route::get("me", fn(Request $r) => $r->user());
        Route::post("logout", [AccountController::class, "logout"]);
    });
    Route::middleware(ActiveRole::class . ":trainee")->group(function () {
        Route::get("diary-grant", [DiaryController::class, "current"]);
        Route::put("diary-grant", [DiaryController::class, "save"]);
        Route::delete("diary-grant", [DiaryController::class, "revoke"]);
        Route::put("goal", [AccountController::class, "goal"]);
        Route::get("summary", [LogController::class, "summary"]);
        Route::get("logs/{kind}", [LogController::class, "index"]);
        Route::post("logs/{kind}", [LogController::class, "save"]);
        Route::put("logs/{kind}/{id}", [LogController::class, "save"]);
        Route::delete("logs/{kind}/{id}", [LogController::class, "delete"]);
        Route::get("assistant", fn(Request $r, AIService $ai) => $ai->balance($r->user()));
        Route::post("assistant/preview", [AnalysisController::class, "preview"]);
        Route::post("assistant/answer", [AnalysisController::class, "answer"]);
    });
    Route::middleware(ActiveRole::class . ":admin")->group(function () {
        Route::get("coach/players/{id}/analytics", [AnalysisController::class, "show"]);
        Route::get("coach/assistant", fn(Request $r, AIService $ai) => $ai->balance($r->user()));
        Route::put("coach/assistant", function (Request $r) {
            $limit = $r->validate(["ai_daily_limit" => "required|integer|min:0|max:10000"]);
            $r->user()->forceFill($limit)->save();
            return response()->noContent();
        });
        Route::post("coach/players/{id}/assistant/preview", [AnalysisController::class, "preview"]);
        Route::post("coach/players/{id}/assistant/answer", [AnalysisController::class, "answer"]);
        Route::get("coach/grants", [DiaryController::class, "players"]);
        Route::get("coach/grants/{id}/{kind}", [DiaryController::class, "records"]);
        Route::post("coach/demo/reset", fn(DemoPlayer $demo) => $demo->reset());
        Route::get("coach/overview", [CoachController::class, "overview"]);
        Route::put("coach/modes", function (Request $request) {
            SiteSettings::current()->update(
                $request->validate([
                    "assistant_modes" => "present|array|max:4",
                    "assistant_modes.*" => "in:chat,weekly,activity,meal|distinct",
                ]),
            );
            return response()->noContent();
        });
        Route::get("coach/settings", fn() => SiteSettings::current());
        Route::put("coach/settings", [CoachController::class, "saveSettings"]);
        Route::post("accounts", [AccountController::class, "addPlayer"]);
        Route::get("accounts", [CoachController::class, "accounts"]);
        Route::put("accounts/{id}", [CoachController::class, "manage"]);
    });
});
