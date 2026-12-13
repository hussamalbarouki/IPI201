<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\SiteSettings;
use App\Services\PasswordResetService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;

class AccountController
{
    public function register(Request $request)
    {
        $settings = SiteSettings::current();
        abort_unless($settings->registration_open, 403, "التسجيل العام مغلق حالياً.");
        $user = $this->createPlayer($request, $settings);
        Auth::login($user);
        $request->session()->regenerate();
        return $user;
    }

    private function createPlayer(Request $request, SiteSettings $settings): User
    {
        $data = $request->validate([
            "name" => "required|string|max:120",
            "email" => "required|email|max:190|unique:users",
            "password" => "required|string|min:8|max:72",
        ]);
        abort_if(strtolower($data["email"]) === User::COACH_EMAIL, 422, "هذا البريد مخصص لحساب المدرب.");
        $user = new User($data);
        $user->ai_daily_limit = $settings->default_daily_limit;
        $user->save();
        return $user->refresh();
    }

    public function addPlayer(Request $request)
    {
        $player = $this->createPlayer($request, SiteSettings::current());
        return response()->json($player->only(["id", "name", "email", "status", "ai_daily_limit"]), 201);
    }

    public function login(Request $request)
    {
        $data = $request->validate(["email" => "required|email", "password" => "required|string"]);
        abort_unless(
            Auth::attemptWhen(
                $data + ["status" => "active"],
                fn(User $user) => $user->role === "trainee" || $user->isCoach(),
            ),
            422,
            "تعذّر الدخول. تحقق من بيانات الحساب وحالته.",
        );
        $request->session()->regenerate();
        return response()->json($request->user());
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        return response()->noContent();
    }

    public function forgot(Request $request, PasswordResetService $service)
    {
        $service->send($request->validate(["email" => "required|email"])["email"]);
        return response()->noContent();
    }

    public function reset(Request $request, PasswordResetService $service)
    {
        $service->reset(
            $request->validate([
                "email" => "required|email",
                "token" => "required|string",
                "password" => "required|string|min:8|max:72|confirmed",
            ]),
        );
        return response()->noContent();
    }

    public function goal(Request $request)
    {
        $request->user()->update($request->validate(["goal" => ["required", Rule::in(User::GOALS)]]));
        return response()->json($request->user());
    }
}
