<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;

class PasswordResetService
{
    public function send(string $email): void
    {
        Password::sendResetLink(['email' => $email], function (User $user, string $token) {
            $link = rtrim(config('app.url'), '/').'/reset?'.http_build_query(['email' => $user->email, 'token' => $token]);
            Mail::raw("رابط إعادة تعيين كلمة المرور في Hussam Gym\n".$link, fn ($mail) => $mail->to($user->email)->subject('إعادة تعيين كلمة المرور'));
        });
    }

    public function reset(array $credentials): void
    {
        $result = DB::transaction(function () use ($credentials) {
            User::where('email', $credentials['email'])->lockForUpdate()->first();
            return Password::reset($credentials, fn (User $user, string $password) => $user->update(['password' => $password]));
        });
        abort_unless($result === Password::PASSWORD_RESET, 422, 'الرابط منتهي أو غير صالح. يمكن طلب رابط جديد.');
    }
}
