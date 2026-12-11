<?php

namespace App\Http\Controllers;

use App\Services\StatisticsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LogController
{
    public const PERIOD = ['from' => 'required|date_format:Y-m-d', 'to' => 'required|date_format:Y-m-d|after_or_equal:from'];

    public function summary(Request $request, StatisticsService $service)
    {
        return $service->summary($request->user()->id, $request->validate(self::PERIOD));
    }

    public function index(Request $request, StatisticsService $service, string $kind)
    {
        $query = $service->records($request->user()->id, $kind, $request->validate(self::PERIOD));
        return $query->orderByDesc($kind.'_date')->orderByDesc('id')->paginate(20);
    }

    public function save(Request $request, string $kind, ?int $id = null)
    {
        $rules = [$kind.'_date' => 'required|date_format:Y-m-d', 'name' => 'required|string|max:120', 'note' => 'nullable|string|max:16000'];
        $rules += $kind === 'activity' ? ['duration_minutes' => 'required|integer|min:1|max:65535'] : ['calories' => 'nullable|integer|min:0|max:2147483647'];
        $data = $request->validate($rules);
        $table = DB::table($kind.'_logs');
        if ($id === null) {
            $table->insert($data + ['user_id' => $request->user()->id]);
        } else {
            $row = $table->where('user_id', $request->user()->id)->where('id', $id);
            abort_unless($row->exists(), 404);
            $row->update($data);
        }
        return response()->noContent();
    }

    public function delete(Request $request, string $kind, int $id)
    {
        abort_unless(DB::table($kind.'_logs')->where('user_id', $request->user()->id)->where('id', $id)->delete(), 404);
        return response()->noContent();
    }
}
