<?php

use App\Models\User;
use Illuminate\Support\Facades\Artisan;

Artisan::command('gym:admin {email} {name}', function () {
    if (strtolower($this->argument('email')) !== User::COACH_EMAIL) {
        $this->error('الإدارة مخصصة لحساب المدرب.');
        return 1;
    }
    $data = ['email' => User::COACH_EMAIL, 'name' => $this->argument('name'), 'password' => $this->secret('كلمة المرور')];
    validator($data, ['email' => 'required|email|max:190|unique:users', 'name' => 'required|string|max:120', 'password' => 'required|string|min:12|max:72'])->validate();
    $user = new User($data);
    $user->role = 'admin';
    $user->ai_daily_limit = 20;
    $user->save();
});

Artisan::command('gym:demo', function (\App\Services\DemoPlayer $demo) {
    $password = trim((string) fgets(STDIN));
    validator(['password' => $password], ['password' => 'required|string|min:12|max:72'])->validate();
    $demo->create($password);
});
