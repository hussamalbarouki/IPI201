<?php

namespace App\Services;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class PlayerAnalytics
{
    public const COMPARISON = [
        "compare_from" => "required_with:compare_to|date_format:Y-m-d",
        "compare_to" => "required_with:compare_from|date_format:Y-m-d|after_or_equal:compare_from",
    ];

    public function grant(int $id): object
    {
        $grant = DB::table("diary_grants")
            ->join("users", "users.id", "=", "user_id")
            ->where("user_id", $id)
            ->where("role", "trainee")
            ->where("status", "active")
            ->first(["diary_grants.*", "users.goal", "users.name", "users.created_at"]);
        abort_unless($grant, 403, "لا يوجد تفويض نشط لهذا اللاعب.");
        if (!$grant->share_goal) {
            unset($grant->goal);
        }
        return $grant;
    }

    public function report(int $id, array $data, ?object $grant = null, array $text = []): array
    {
        $periods = ["current" => [$data["from"], $data["to"]]];
        if (isset($data["compare_from"])) {
            $periods["comparison"] = [$data["compare_from"], $data["compare_to"]];
        }
        $result = [];
        foreach ($periods as $key => [$from, $to]) {
            if ($grant) {
                abort_if(
                    $from < $grant->from_date || $to > $grant->to_date,
                    403,
                    "الفترة خارج نطاق التفويض.",
                );
            }
            $result[$key] = compact("from", "to");
            foreach (["activity", "meal"] as $kind) {
                if ($grant && !in_array($grant->scope, ["both", $kind], true)) {
                    continue;
                }
                $result[$key][$kind] = $this->metrics($id, $kind, $from, $to, $text);
            }
        }
        return $result;
    }

    private function metrics(int $id, string $kind, string $from, string $to, array $text): array
    {
        $activity = $kind === "activity";
        $date = $kind . "_date";
        $value = $activity ? "duration_minutes" : "calories";
        $columns = [$date . " as date", "name", $value . " as amount"];
        if (in_array("notes", $text, true)) {
            $columns[] = "note";
        }
        $rows = DB::table($kind . "_logs")
            ->where("user_id", $id)
            ->whereBetween($date, [$from, $to])
            ->orderBy($date)
            ->orderBy("id")
            ->get($columns);
        $daily = $types = $details = [];
        $allowedTypes = $activity
            ? [
                "مشي",
                "مشي سريع",
                "جري",
                "تمارين مقاومة",
                "تمارين مرونة",
                "دراجة ثابتة",
                "سباحة",
                "إطالة مسائية",
            ]
            : ["فطور", "إفطار", "غداء", "عشاء", "وجبة خفيفة"];
        $count = $rows->count();
        foreach ($rows as $index => $row) {
            $name = preg_replace("/\s+/u", " ", trim($row->name));
            $type = in_array($name, $allowedTypes, true) ? $name : "أخرى";
            $types[$type] = ($types[$type] ?? 0) + 1;
            $daily[$row->date] ??= ["count" => 0, "total" => null, "known" => 0];
            $daily[$row->date]["count"]++;
            if ($row->amount !== null) {
                $daily[$row->date]["total"] += $row->amount;
                $daily[$row->date]["known"]++;
            }
            if ($index >= $count - 20 && (isset($row->note) || in_array("names", $text, true))) {
                $entry = ["التاريخ" => $row->date];
                if (in_array("names", $text, true)) {
                    $entry["الاسم"] = $name;
                }
                if (isset($row->note)) {
                    $entry["الملاحظة"] = mb_substr($row->note, 0, 180);
                }
                $details[] = $entry;
            }
        }
        $values = $rows->pluck("amount")->filter(fn($v) => $v !== null);
        $streak = $longest = $gap = 0;
        $cursor = CarbonImmutable::parse($from);
        foreach (array_keys($daily) as $day) {
            $distance = (int) $cursor->diffInDays($day);
            $gap = max($gap, $distance);
            $streak = $distance ? 1 : $streak + 1;
            $longest = max($longest, $streak);
            $cursor = CarbonImmutable::parse($day)->addDay();
        }
        return [
            "count" => $count,
            "days" => count($daily),
            "last" => array_key_last($daily),
            "total" => $values->isEmpty() && !$activity ? null : $values->sum(),
            "average" => $values->isEmpty() ? null : round($values->avg(), 1),
            "min" => $values->min(),
            "max" => $values->max(),
            "known" => $values->count(),
            "per_day" => $daily ? round($count / count($daily), 1) : null,
            "streak" => $longest,
            "gap" => max($gap, (int) $cursor->diffInDays(CarbonImmutable::parse($to)->addDay())),
            "daily" => $daily,
            "types" => $types,
            "details" => $details,
            "frequent" => $rows
                ->countBy(fn($row) => preg_replace("/\s+/u", " ", trim($row->name)))
                ->sortDesc()
                ->take(8),
        ];
    }
}
