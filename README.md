# Hussam Gym

يسجّل اللاعب عبر `/register` وينضم إلى فريق حسام الباروكي. يجمع حساب المدرب المعتمد صلاحيات إدارة اللاعبين وحصص المساعد.

نظام عربي لتسجيل الأنشطة والوجبات ومتابعة المؤشرات خلال فترة يختارها المتدرب. يشترك المساعد في ملخص الفترة والهدف بعد معاينة المتدرب وموافقته.

## التشغيل

يتطلب المشروع PHP 8.3 وامتدادات Laravel وPDO MySQL، وقاعدة MariaDB 10.11 أو MySQL 8.4، وComposer 2 وNode.js 22.12 أو أحدث. يستخدم React 19 وTailwind CSS 4. جذر الويب هو مجلد `public`.

1. ثبّت اعتماديات الخادم بـ `composer install`.
2. انسخ `.env.example` إلى `.env` واضبط قاعدة البيانات والبريد وعنوان الموقع ومفتاح DeepSeek.
3. نفّذ `php artisan key:generate` مرة واحدة لبيئة جديدة ثم `php artisan migrate --force`.
4. نفّذ `npm ci` ثم `npm run build`.
5. لإنشاء مدير من الطرفية، نفّذ `php artisan gym:admin hussamalbarouki@gmail.com NAME`. تُدخل كلمة المرور عند الطلب.
6. للتشغيل المحلي، اضبط `APP_URL` على عنوان الخادم المحلي و`SESSION_SECURE_COOKIE=false` عند استخدام HTTP، ثم نفّذ `php artisan serve`.

## الاختبارات

تعمل اختبارات القبول عبر `vendor/bin/phpunit` باستخدام SQLite في الذاكرة. لاختبار MariaDB، حدد قاعدة اختبار مستقلة وفارغة في `DB_DATABASE` وعيّن `DB_CONNECTION=mariadb` قبل تنفيذ الأمر. تُعيد الاختبارات تهيئة قاعدة الاختبار.

توجد مطابقة الدراسة ونتائج القبول في [سجل التحقق](docs/acceptance.md). تحفظ شروط ترخيص المكونات في مجلد [التراخيص](licenses).
