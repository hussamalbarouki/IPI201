<?php

namespace App\Services;

use App\Models\SiteSettings;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class DemoPlayer
{
    public const EMAIL = 'demo@hussamgym-svu.site';

    public function create(string $password): void
    {
        DB::transaction(function () use ($password) {
            $player = new User(['name' => 'لاعب العرض', 'email' => self::EMAIL, 'password' => $password, 'goal' => User::GOALS[0]]);
            $player->is_demo = true;
            $player->ai_daily_limit = SiteSettings::current()->default_daily_limit;
            $player->save();
            $this->populate($player);
        });
    }

    public function reset()
    {
        DB::transaction(function () {
            $player = User::where('email',self::EMAIL)->where('role','trainee')->where('is_demo',true)->lockForUpdate()->firstOrFail();
            foreach (['activity_logs','meal_logs','diary_grants'] as $table) {
                DB::table($table)->where('user_id',$player->id)->delete();
            }
            $player->update(['goal' => User::GOALS[0], 'name' => 'لاعب العرض']);
            $this->populate($player);
        });
        return response()->noContent();
    }

    private function populate(User $player): void
    {
        $today = now('Asia/Damascus')->startOfDay();
        $activities = ['مشي سريع','تمارين مقاومة','دراجة ثابتة','تمارين مرونة'];
        $meals = ['شوفان بالموز','أرز ودجاج مشوي','سلطة حمص','لبن وفاكهة'];
        for ($i = 0; $i < 28; $i++) {
            $date = $today->copy()->subDays(27-$i)->toDateString();
            if ($i % 7 !== 0 && $i % 7 !== 4) {
                DB::table('activity_logs')->insert(['user_id' => $player->id,'activity_date' => $date,'name' => $activities[$i%4],'duration_minutes' => 20 + intdiv($i,7)*5,'note' => 'تمت الحصة بإيقاع مريح.']);
                if (in_array($i,[12,26])) {
                    DB::table('activity_logs')->insert(['user_id' => $player->id,'activity_date' => $date,'name' => 'إطالة مسائية','duration_minutes' => 10]);
                }
            }
            foreach ([0,1] as $slot) {
                DB::table('meal_logs')->insert(['user_id' => $player->id,'meal_date' => $date,'name' => $meals[($i+$slot)%4],'calories' => ($i+$slot)%6 === 0 ? null : 320+($i%4)*65,'note' => $slot ? null : 'وجبة منزلية']);
            }
        }
    }
}
