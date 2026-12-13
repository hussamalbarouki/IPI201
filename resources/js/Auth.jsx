import React, { useState } from 'react'
import { GlassTabs } from './glass/glass-tabs'
import { api, Brand, Button, ErrorText, Field, useAction } from './ui'
const titles = {
    login: 'تسجيل الدخول',
    register: 'تسجيل لاعب جديد',
    forgot: 'استعادة كلمة المرور',
    reset: 'تعيين كلمة مرور جديدة',
}
export function Auth() {
    const params = new URLSearchParams(location.search)
    const [mode, setMode] = useState(
        location.pathname === '/reset'
            ? 'reset'
            : location.pathname === '/register' && window.gymSite.registration_open
              ? 'register'
              : 'login',
    )
    const [form, setForm] = useState({ email: params.get('email') || '' })
    const [notice, setNotice] = useState('')
    const action = useAction()
    function change(next) {
        history.replaceState(null, '', next === 'register' ? '/register' : '/')
        setForm({})
        setNotice('')
        setMode(next)
    }
    async function submit() {
        await api(mode, 'POST', { ...form, token: params.get('token') })
        if (mode === 'forgot') setNotice('إذا كان البريد مسجلاً فسيصله رابط الاستعادة.')
        else if (mode === 'reset') {
            history.replaceState(null, '', '/')
            change('login')
            setNotice('تم تحديث كلمة المرور.')
        } else location.assign('/')
    }
    function field(key, label, type, autoComplete) {
        return (
            <Field
                error={action.fields[key]}
                label={label}
                type={type}
                autoComplete={autoComplete}
                required
                value={form[key]}
                onChange={(v) => setForm((f) => ({ ...f, [key]: v }))}
            />
        )
    }
    return (
        <div className="auth-page">
            <section className="auth-panel">
                <Brand />
                <div className="auth-form">
                    {window.gymSite.registration_open && (mode === 'login' || mode === 'register') && (
                        <div className="auth-tabs">
                            <GlassTabs
                                aria-label="الحساب"
                                options={[
                                    { value: 'login', label: 'تسجيل الدخول' },
                                    { value: 'register', label: 'تسجيل لاعب جديد' },
                                ]}
                                value={mode}
                                onValueChange={change}
                            />
                        </div>
                    )}
                    <h1>{titles[mode]}</h1>
                    {mode === 'register' && <p className="coach-line">المدرب حسام الباروكي</p>}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault()
                            action.run(submit)
                        }}
                    >
                        {mode === 'register' && field('name', 'الاسم', 'text', 'name')}
                        {field('email', 'البريد الإلكتروني', 'email', 'email')}
                        {mode !== 'forgot' &&
                            field(
                                'password',
                                mode === 'reset' ? 'كلمة المرور الجديدة' : 'كلمة المرور',
                                'password',
                                mode === 'login' ? 'current-password' : 'new-password',
                            )}
                        {mode === 'reset' &&
                            field(
                                'password_confirmation',
                                'تأكيد كلمة المرور',
                                'password',
                                'new-password',
                            )}
                        {mode === 'login' && (
                            <button
                                className="text-button"
                                type="button"
                                onClick={() => change('forgot')}
                            >
                                نسيت كلمة المرور؟
                            </button>
                        )}
                        <ErrorText text={action.error} />
                        {notice && <p role="status">{notice}</p>}
                        <Button primary size="lg" type="submit" disabled={action.busy}>
                            {mode === 'forgot' ? 'إرسال رابط الاستعادة' : titles[mode]}
                        </Button>
                    </form>
                    {(mode === 'forgot' || mode === 'reset') && (
                        <div className="auth-switch">
                            <Button onClick={() => change('login')}>العودة لتسجيل الدخول</Button>
                        </div>
                    )}
                </div>
            </section>
            <aside className="auth-photo">
                <div>
                    <h2>
                        النشاط الرياضي
                        <br />
                        والتغذية اليومية
                    </h2>
                    <span dir="ltr">{window.gymSite.site_name}</span>
                </div>
            </aside>
        </div>
    )
}
