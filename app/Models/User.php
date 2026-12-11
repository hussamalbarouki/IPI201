<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use Notifiable;

    public $timestamps = false;
    protected $fillable = ['name', 'email', 'password', 'goal'];
    protected $hidden = ['password'];
    protected $casts = ['password' => 'hashed', 'ai_daily_limit' => 'integer'];
    public const COACH_EMAIL = 'hussamalbarouki@gmail.com';

    public function isCoach(): bool
    {
        return $this->role === 'admin' && strtolower($this->email) === self::COACH_EMAIL;
    }

    public const GOALS = ['تحسين اللياقة', 'بناء العضلات', 'خفض الوزن'];
}
