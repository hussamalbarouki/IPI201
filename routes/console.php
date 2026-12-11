<?php

use App\Models\User;
use Illuminate\Support\Facades\Artisan;

Artisan::command('gym:admin {email} {name}', function () {
    $data = ['email' => $this->argument('email'), 'name' => $this->argument('name'), 'password' => $this->secret('كلمة المرور')];
    validator($data, ['email' => 'required|email|max:190|unique:users', 'name' => 'required|string|max:120', 'password' => 'required|string|min:12|max:72'])->validate();
    $user = new User($data);
    $user->role = 'admin';
    $user->save();
});
