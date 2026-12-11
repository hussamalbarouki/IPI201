<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\PasswordResetService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;

class AccountController
{
    public function register(Request $request)
    {
        $data = $request->validate(['name' => 'required|string|max:120', 'email' => 'required|email|max:190|unique:users', 'password' => 'required|string|min:8|max:72']);
        $user = User::create($data)->refresh();
        Auth::login($user);
        $request->session()->regenerate();
        return $user;
    }

    public function login(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        abort_unless(Auth::attempt($data + ['status' => 'active']), 422, 'تعذّر الدخول. تحقق من بيانات الحساب وحالته.');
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
        $service->send($request->validate(['email' => 'required|email'])['email']);
        return response()->noContent();
    }

    public function reset(Request $request, PasswordResetService $service)
    {
        $service->reset($request->validate(['email' => 'required|email', 'token' => 'required|string', 'password' => 'required|string|min:8|max:72|confirmed']));
        return response()->noContent();
    }

    public function goal(Request $request)
    {
        $request->user()->update($request->validate(['goal' => ['required', Rule::in(User::GOALS)]]));
        return response()->json($request->user());
    }

    public function accounts(Request $request)
    {
        $search = $request->validate(['search' => 'nullable|string|max:190'])['search'] ?? '';
        return User::where('role', 'trainee')->where(function ($query) use ($search) {
            $query->where('name', 'like', "%$search%")->orWhere('email', 'like', "%$search%");
        })->orderBy('id')->paginate(20, ['id', 'name', 'email', 'status', 'ai_daily_limit']);
    }

    public function manage(Request $request, int $id)
    {
        $data = $request->validate(['status' => ['required', Rule::in(['active', 'disabled'])], 'ai_daily_limit' => 'required|integer|min:0|max:2147483647']);
        User::where('role', 'trainee')->findOrFail($id)->forceFill($data)->save();
        return response()->noContent();
    }
}
