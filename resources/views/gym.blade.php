<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/jpeg" href="/media/hussam-gym-logo.jpg">
<meta name="theme-color" content="#172e24">
<meta name="referrer" content="no-referrer">
<title>Hussam Gym | النشاط والتغذية</title>
<script>window.gymUser = {{ Illuminate\Support\Js::from(auth()->user()?->status === 'active' && (auth()->user()->role === 'trainee' || auth()->user()->isCoach()) ? auth()->user() : null) }};</script>
@vite('resources/js/main.jsx')
</head>
<body><main id="root"></main></body>
</html>
