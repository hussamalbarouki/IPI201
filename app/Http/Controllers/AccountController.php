<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\PasswordResetService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AccountController
{
    public function register(Request $request)
    {
        $data = $request->validate(['name' => 'required|string|max:120', 'email' => 'required|email|max:190|unique:users', 'password' => 'required|string|min:8|max:72']);
        abort_if(strtolower($data['email']) === User::COACH_EMAIL, 422, 'هذا البريد مخصص لحساب المدرب.');
        $user = User::create($data)->refresh();
        Auth::login($user);
        $request->session()->regenerate();
        return $user;
    }

    public function login(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        abort_unless(Auth::attemptWhen($data + ['status' => 'active'], fn (User $user) => $user->role === 'trainee' || $user->isCoach()), 422, 'تعذّر الدخول. تحقق من بيانات الحساب وحالته.');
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
        $filters = $request->validate(['search' => 'nullable|string|max:190', 'status' => ['nullable', Rule::in(['active', 'disabled'])]]);
        $today = now('Asia/Damascus')->toDateString();
        $players = User::where('role', 'trainee')->select('id', 'name', 'email', 'status', 'ai_daily_limit', 'created_at')
            ->selectSub(DB::table('ai_daily_usage')->select('used_count')->whereColumn('user_id', 'users.id')->where('usage_date', $today), 'used_today');
        if ($search = $filters['search'] ?? '') {
            $players->where(fn ($query) => $query->where('name', 'like', "%$search%")->orWhere('email', 'like', "%$search%"));
        }
        if ($status = $filters['status'] ?? '') {
            $players->where('status', $status);
        }
        return $players->orderByDesc('id')->paginate(20);
    }

    public function overview()
    {
        $counts = User::where('role', 'trainee')->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status');
        $used = DB::table('ai_daily_usage')->join('users', 'users.id', '=', 'ai_daily_usage.user_id')
            ->where('users.role', 'trainee')->where('usage_date', now('Asia/Damascus')->toDateString())->sum('used_count');
        return ['players' => $counts->sum(), 'active' => (int) $counts->get('active', 0), 'disabled' => (int) $counts->get('disabled', 0), 'requests_today' => (int) $used];
    }

    public function manage(Request $request, int $id)
    {
        $data = $request->validate(['status' => ['required_without:ai_daily_limit', Rule::in(['active', 'disabled'])], 'ai_daily_limit' => 'required_without:status|integer|min:0|max:2147483647']);
        User::where('role', 'trainee')->findOrFail($id)->forceFill($data)->save();
        return response()->noContent();
    }
}
