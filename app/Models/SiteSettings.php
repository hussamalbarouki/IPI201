<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SiteSettings extends Model
{
    public $timestamps = false;
    protected $fillable = ['site_name', 'registration_open', 'assistant_enabled', 'default_daily_limit', 'assistant_modes'];
    protected $hidden = ['id'];
    protected $casts = ['registration_open' => 'boolean', 'assistant_enabled' => 'boolean', 'default_daily_limit' => 'integer', 'assistant_modes' => 'array'];

    public static function current(): self
    {
        return self::findOrFail(1);
    }
}
