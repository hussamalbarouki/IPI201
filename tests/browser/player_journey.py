import os
from datetime import datetime, timezone
from urllib.parse import urlparse
from uuid import uuid4

from playwright.sync_api import sync_playwright


def main():
    base = os.environ.get("GYM_TEST_URL", "http://127.0.0.1:3051")
    if urlparse(base).hostname not in ("localhost", "127.0.0.1"):
        raise ValueError("Local test server required")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN", "/usr/bin/chromium"))
        page = browser.new_page(viewport={"width": 360, "height": 640})
        page.clock.set_fixed_time(datetime(2026, 10, 31, 20, 59, tzinfo=timezone.utc))
        page.goto(base)
        page.get_by_role("heading", name="تسجيل الدخول").wait_for()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.goto(base + "/register")
        page.get_by_label("الاسم", exact=True).fill("لاعب الاختبار")
        page.get_by_label("البريد الإلكتروني", exact=True).fill(f"journey-{uuid4().hex}@example.test")
        page.get_by_label("كلمة المرور", exact=True).fill(uuid4().hex)
        page.locator("form button[type=submit]").click()
        page.get_by_role("heading", name="لوحة اللاعب").wait_for()
        assert not page.locator(".club-tabs").is_visible()
        page.clock.set_fixed_time(datetime(2026, 10, 31, 21, 1, tzinfo=timezone.utc))
        for kind in ("نشاط", "وجبة"):
            page.get_by_role("button", name="إضافة " + kind, exact=True).first.click()
            assert "2026-11-01" in page.locator(".record-date summary").inner_text()
            page.get_by_label("اسم ال" + kind, exact=True).fill("سجل " + kind)
            if kind == "نشاط":
                page.get_by_label("المدة بالدقائق").fill("25")
            else:
                page.get_by_label("السعرات الحرارية (اختياري)").fill("0")
            page.get_by_label("ملاحظة (اختياري)").fill("سطر أول\nسطر ثان")
            page.get_by_role("button", name="حفظ", exact=True).click()
            page.get_by_role("button", name="عرض السجل").click()
            page.locator('article[data-selected="true"]').get_by_text("سجل " + kind, exact=True).wait_for()
            page.get_by_role("button", name="القائمة").click()
            page.get_by_role("menuitem", name="الرئيسية").click()
        page.close()
        if os.environ.get("GYM_TEST_COACH_PASSWORD"):
            page = browser.new_page(viewport={"width": 1280, "height": 800})
            page.goto(base)
            page.get_by_label("البريد الإلكتروني", exact=True).fill("hussamalbarouki@gmail.com")
            page.get_by_label("كلمة المرور", exact=True).fill(os.environ["GYM_TEST_COACH_PASSWORD"])
            page.locator("form button[type=submit]").click()
            page.get_by_role("button", name="إضافة لاعب").click()
            email = f"limit-{uuid4().hex}@example.test"
            dialog = page.locator(".gym-dialog")
            dialog.get_by_label("اسم اللاعب").fill("اختبار الحصة")
            dialog.get_by_label("البريد الإلكتروني").fill(email)
            dialog.get_by_label("كلمة المرور الأولية").fill(uuid4().hex)
            dialog.get_by_role("button", name="إنشاء حساب اللاعب").click()
            page.locator(".gym-dialog").wait_for(state="detached")
            page.get_by_role("button", name="القائمة").click()
            page.get_by_role("menuitem", name="أدوات المساعد").click()
            page.get_by_label("بحث بالاسم أو البريد").fill(email)
            row = page.locator("article").filter(has_text=email)
            row.get_by_role("button", name="تعديل الحد").click()
            page.get_by_label("الحد اليومي للمساعد").fill("7")
            page.get_by_role("button", name="حفظ التعديل").click()
            page.locator(".gym-dialog").wait_for(state="detached")
            assert "٧" in row.inner_text() or "7" in row.inner_text()
        browser.close()


if __name__ == "__main__":
    main()
