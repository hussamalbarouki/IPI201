<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class StatisticsService
{
    public function records(int $owner, string $kind, array $period)
    {
        return DB::table($kind.'_logs')->where('user_id', $owner)->whereBetween($kind.'_date', [$period['from'], $period['to']]);
    }

    public function summary(int $owner, array $period): array
    {
        $activity = $this->records($owner, 'activity', $period);
        $meals = $this->records($owner, 'meal', $period);
        $daily = $meals->selectRaw('meal_date as date, COUNT(*) as meals, SUM(calories) as calories')->groupBy('meal_date')->orderBy('meal_date')->get();
        $known = $daily->whereNotNull('calories');
        $recent = collect();
        foreach (['activity','meal'] as $kind) {
            $recent = $recent->concat($this->records($owner,$kind,$period)->select('id','name',$kind.'_date as date')->selectRaw('? as kind',[$kind])->orderByDesc($kind.'_date')->orderByDesc('id')->limit(3)->get());
        }
        return ['recent' => $recent->sortByDesc('date')->take(3)->values(), 'activity_days' => $activity->distinct()->count('activity_date'), 'meals' => $daily->sum('meals'), 'calories' => $known->isEmpty() ? null : $known->sum('calories'), 'daily' => $daily];
    }
}
