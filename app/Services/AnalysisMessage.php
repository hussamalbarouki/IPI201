<?php

namespace App\Services;

use App\Models\User;

class AnalysisMessage
{
    public const TITLES = [
        "chat" => "محادثة",
        "weekly" => "مراجعة الفترة",
        "activity" => "تحليل النشاط",
        "meal" => "مراجعة الوجبات",
        "overview" => "التحليل الشامل",
        "regularity" => "تحليل الانتظام",
        "compare" => "مقارنة الأداء",
        "advice" => "اقتراحات للمدرب",
        "summary" => "ملخص المتابعة",
    ];

    public function __construct(private PlayerAnalytics $analytics) {}

    public function build(User $actor, array $data, ?int $id): array
    {
        $mode = $data["mode"] ?? "chat";
        $fields = $data["fields"] ?? [];
        if ($id !== null) {
            abort_unless(isset($data["mode"]), 422, "اختر الأداة.");
            $grant = $this->analytics->grant($id);
            abort_unless(
                $actor->isCoach() && $grant->allow_ai && !isset($data["previous"]),
                403,
                "التحليل الخارجي غير مفوّض.",
            );
            foreach (
                ["goal" => "share_goal", "names" => "share_names", "notes" => "share_notes"]
                as $field => $permission
            ) {
                abort_if(
                    in_array($field, $fields, true) && !$grant->$permission,
                    403,
                    "تجاوزت البيانات نطاق التفويض.",
                );
            }
            $forbidden = match ($grant->scope) {
                "meal" => ["days", "minutes", "activity_daily", "activity_types"],
                "activity" => ["meals", "calories", "meal_daily", "meal_types"],
                default => [],
            };
            abort_if(array_intersect($fields, $forbidden), 403, "نوع السجل خارج التفويض.");
        }
        if (!isset($data["mode"])) {
            abort_if($id !== null, 422);
            $scope = $data["scope"] ?? "both";
            $fields = ["goal"];
            if ($scope !== "meal") {
                $fields[] = "days";
            }
            if ($scope !== "activity") {
                array_push($fields, "meals", "calories");
            }
        }
        $payload = ["السؤال" => $data["question"]];
        if (isset($data["mode"])) {
            $payload = ["الأداة" => self::TITLES[$mode]] + $payload;
        }
        if (in_array("goal", $fields, true)) {
            $payload["الهدف"] = $id ? $grant->goal : $actor->goal;
        }
        if (array_diff($fields, ["goal"])) {
            abort_unless(isset($data["from"], $data["to"]), 422, "اختر فترة للملخص.");
            $report = $this->analytics->report($id ?? $actor->id, $data, $grant ?? null, $fields);
            foreach ($report as $key => $part) {
                $prefix = $key === "current" ? "" : "المقارنة · ";
                $payload[$prefix . "بداية الفترة"] = $part["from"];
                $payload[$prefix . "نهاية الفترة"] = $part["to"];
                foreach ($fields as $field) {
                    $pair = match ($field) {
                        "days" => ["أيام النشاط", $part["activity"]["days"]],
                        "minutes" => ["مدة النشاط بالدقائق", $part["activity"]["total"]],
                        "meals" => ["عدد الوجبات", $part["meal"]["count"]],
                        "calories" => ["السعرات المدخلة", $part["meal"]["total"]],
                        "activity_daily" => ["تفصيل النشاط اليومي", $this->daily($part["activity"], true)],
                        "meal_daily" => ["تفصيل الوجبات اليومي", $this->daily($part["meal"], false)],
                        "activity_types" => ["أنواع النشاط", $part["activity"]["types"]],
                        "meal_types" => ["أنواع الوجبات", $part["meal"]["types"]],
                        default => null,
                    };
                    if ($pair) {
                        $payload[$prefix . $pair[0]] = $pair[1];
                    }
                }
                foreach (["activity" => "النشاط", "meal" => "الوجبات"] as $kind => $label) {
                    if (!empty($part[$kind]["details"])) {
                        $payload[$prefix . $label . " · آخر ٢٠ سجلاً، حتى ١٨٠ حرفاً للملاحظة"] =
                            $part[$kind]["details"];
                    }
                }
            }
        }
        if (isset($data["previous"])) {
            $payload["التبادل السابق"] = $data["previous"]["question"] . "\n" . $data["previous"]["answer"];
        }
        return [
            $payload,
            [$id, $grant->revision ?? null, $data["from"] ?? null, $data["to"] ?? null, $fields],
        ];
    }

    private function daily(array $stats, bool $activity): array
    {
        $days = [];
        foreach ($stats["daily"] as $date => $day) {
            $days[$date] = $activity
                ? ["حصص" => $day["count"], "دقائق" => $day["total"]]
                : [
                    "وجبات" => $day["count"],
                    "سعرات معروفة" => $day["total"],
                    "وجبات بسعرات" => $day["known"],
                ];
        }
        return [
            "عدد السجلات" => $stats["count"],
            "متوسط " . ($activity ? "دقائق الحصة" : "السعرات المعروفة للوجبة") => $stats["average"],
            "أطول تتابع بالأيام" => $stats["streak"],
            "أطول فجوة تسجيل بالأيام" => $stats["gap"],
            "آخر ٩٠ يوماً مسجلاً" => array_slice($days, -90, null, true),
        ];
    }
}
