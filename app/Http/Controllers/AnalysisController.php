<?php

namespace App\Http\Controllers;

use App\Services\PlayerAnalytics;
use App\Services\AIService;
use Illuminate\Http\Request;

class AnalysisController
{
    public function show(Request $request, PlayerAnalytics $analytics, int $id)
    {
        $grant = $analytics->grant($id);
        $period = $request->hasAny(["from", "to"])
            ? $request->validate(LogController::PERIOD + PlayerAnalytics::COMPARISON)
            : ["from" => $grant->from_date, "to" => $grant->to_date];
        return ["grant" => $grant] + $analytics->report($id, $period, $grant);
    }

    public function preview(Request $request, AIService $ai, ?int $id = null)
    {
        return $ai->preview($request->user(), $request->validate(AIService::RULES), $id);
    }

    public function answer(Request $request, AIService $ai, ?int $id = null)
    {
        return $ai->answer(
            $request->user(),
            $request->validate(
                AIService::RULES + ["ticket" => "required|string|size:48", "consent" => "accepted"],
            ),
            $id,
        );
    }
}
