<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DiaryController
{
    public function current(Request $request)
    {
        return ['grant' => DB::table('diary_grants')->where('user_id', $request->user()->id)->first()];
    }

    public function save(Request $request)
    {
        $data = $request->validate(LogController::PERIOD + ['scope' => 'required|in:activity,meal,both', 'consent' => 'accepted']);
        DB::table('diary_grants')->upsert([['user_id' => $request->user()->id, 'scope' => $data['scope'], 'from_date' => $data['from'], 'to_date' => $data['to']]], ['user_id'], ['scope','from_date','to_date']);
        return $this->current($request);
    }

    public function revoke(Request $request)
    {
        DB::table('diary_grants')->where('user_id', $request->user()->id)->delete();
        return response()->noContent();
    }

    public function players()
    {
        return DB::table('diary_grants')->join('users','users.id','=','user_id')->where('role','trainee')->where('status','active')->orderBy('name')->paginate(20,['user_id','name','scope','from_date','to_date']);
    }

    public function records(int $id, string $kind)
    {
        $grant = DB::table('diary_grants')->join('users','users.id','=','user_id')->where('role','trainee')->where('status','active')->where('user_id',$id)->whereIn('scope', ['both',$kind]);
        abort_unless((clone $grant)->exists(), 403, 'التفويض غير متاح.');
        return DB::table($kind.'_logs')->where('user_id',$id)->whereExists($grant->selectRaw('1')->whereColumn($kind.'_date','>=','from_date')->whereColumn($kind.'_date','<=','to_date'))->orderByDesc($kind.'_date')->orderByDesc('id')->paginate(20);
    }
}
