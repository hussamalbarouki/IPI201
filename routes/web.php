<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\LogController;
use App\Http\Middleware\ActiveRole;
use App\Services\AIService;
use App\Models\SiteSettings;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

foreach (['/', '/register', '/reset'] as $page) {
    Route::get($page, fn () => response()->view('gym', ['settings' => SiteSettings::current()])->header('Cache-Control', 'private, no-store'));
}
Route::pattern('kind', 'activity|meal');
Route::pattern('id', '[0-9]+');
Route::prefix('api')->group(function () {
    Route::middleware('throttle:10,1')->group(function () {
        foreach (['register', 'login', 'forgot', 'reset'] as $action) {
            Route::post($action, [AccountController::class, $action]);
        }
    });
    Route::middleware(ActiveRole::class)->group(function () {
        Route::get('me', fn (Request $r) => $r->user());
        Route::post('logout', [AccountController::class, 'logout']);
    });
    Route::middleware(ActiveRole::class.':trainee')->group(function () {
        Route::put('goal', [AccountController::class, 'goal']);
        Route::get('summary', [LogController::class, 'summary']);
        Route::get('logs/{kind}', [LogController::class, 'index']);
        Route::post('logs/{kind}', [LogController::class, 'save']);
        Route::put('logs/{kind}/{id}', [LogController::class, 'save']);
        Route::delete('logs/{kind}/{id}', [LogController::class, 'delete']);
        Route::get('assistant', fn (Request $r, AIService $ai) => $ai->balance($r->user()));
        Route::post('assistant/preview', fn (Request $r, AIService $ai) => $ai->preview($r->user(), $r->validate(LogController::PERIOD + ['scope' => 'sometimes|required|in:both,activity,meal', 'question' => 'required|string|max:2000'])));
        Route::post('assistant/answer', fn (Request $r, AIService $ai) => $ai->answer($r->user(), $r->validate(LogController::PERIOD + ['scope' => 'sometimes|required|in:both,activity,meal', 'question' => 'required|string|max:2000', 'ticket' => 'required|string|size:48', 'consent' => 'accepted'])));
    });
    Route::middleware(ActiveRole::class.':admin')->group(function () {
        Route::get('coach/overview', [AccountController::class, 'overview']);
        Route::get('coach/settings', fn () => SiteSettings::current());
        Route::put('coach/settings', [AccountController::class, 'saveSettings']);
        Route::post('accounts', [AccountController::class, 'addPlayer']);
        Route::get('accounts', [AccountController::class, 'accounts']);
        Route::put('accounts/{id}', [AccountController::class, 'manage']);
    });
});
