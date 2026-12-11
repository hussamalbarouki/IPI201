<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class ActiveRole
{
    public function handle(Request $request, Closure $next, ?string $role = null)
    {
        $user = $request->user();
        if (!$user || $user->status !== 'active' || ($user->role === 'admin' && !$user->isCoach())) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
            abort(401, 'يلزم تسجيل الدخول بحساب نشط.');
        }
        abort_if($role && $user->role !== $role, 403, 'هذه العملية غير متاحة لهذا الحساب.');
        return $next($request);
    }
}
