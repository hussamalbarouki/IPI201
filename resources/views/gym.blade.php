<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content, viewport-fit=cover">
<link rel="icon" type="image/jpeg" href="/media/hussam-gym-logo.jpg">
<meta name="theme-color" content="#172e24">
<meta name="referrer" content="no-referrer">
<title>{{ $settings->site_name }} | النشاط والتغذية</title>
<script>window.gymSite = {{ Illuminate\Support\Js::from($settings->only(['site_name', 'registration_open'])) }}; window.gymUser = {{ Illuminate\Support\Js::from(auth()->user()?->status === 'active' && (auth()->user()->role === 'trainee' || auth()->user()->isCoach()) ? auth()->user() : null) }};</script>
@vite('resources/js/main.jsx')
</head>
<body><main id="root"></main></body>
</html>
