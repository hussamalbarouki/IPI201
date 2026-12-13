import React, { useEffect, useState } from 'react'
import {
    api,
    Button,
    ErrorText,
    Field,
    GlassSelect,
    Modal,
    Pager,
    number,
    useAction,
    useLoad,
} from './ui'

import { CoachQuota } from './Follow'
import { modeNames } from './Assistant'
import { Disclosure } from './Diary'
import { GlassBadge } from './glass/glass-badge'

const states = [
    { value: 'active', label: 'نشط' },
    { value: 'disabled', label: 'معطّل' },
]

export function CoachOverview({ navigate, add }) {
    const { data, error, retry } = useLoad('coach/overview')
    return (
        <>
            <header className="hero coach-hero">
                <div>
                    <p>حسام الباروكي</p>
                    <h1>لوحة المدرب والإدارة</h1>
                    <Button onClick={add}>إضافة لاعب</Button>
                </div>
            </header>
            <h2>ملخص الفريق</h2>
            <ErrorText text={error} retry={retry} />
            {!data && !error && <p role="status">جارٍ تحميل الملخص…</p>}
            {data && (
                <div className="metrics team-metrics">
                    {[
                        ['players', 'إجمالي اللاعبين'],
                        ['active', 'الحسابات النشطة'],
                        ['disabled', 'الحسابات المعطّلة'],
                        ['requests_today', 'طلبات المساعد اليوم'],
                    ].map(([key, title]) => (
                        <section key={key}>
                            <h3>{title}</h3>
                            <strong>{number(data[key])}</strong>
                        </section>
                    ))}
                </div>
            )}
            <div className="coach-destinations">
                <section className="panel">
                    <h2>متابعة اللاعبين</h2>
                    <p>النشاط والتغذية والمقارنات وتحليل الأداء</p>
                    <Button primary onClick={() => navigate('follow')}>
                        فتح المتابعة
                    </Button>
                </section>
                <section className="panel">
                    <h2>تفويضات اليوميات</h2>
                    <p>السجلات التي أتاحها اللاعبون للمدرب</p>
                    <Button onClick={() => navigate('grants')}>عرض التفويضات</Button>
                </section>
                <section className="panel">
                    <h2>إعدادات الموقع</h2>
                    <p>اسم الموقع والتسجيل والحصة الافتراضية</p>
                    <Button onClick={() => navigate('settings')}>ضبط الموقع</Button>
                </section>
                <section className="panel">
                    <h2>فريق اللاعبين</h2>
                    <p>الحسابات المسجّلة وحالة العضوية</p>
                    <Button onClick={() => navigate('players')}>إدارة اللاعبين</Button>
                </section>
                <section className="panel">
                    <h2>المساعد الذكي</h2>
                    <p>الحصة اليومية والاستخدام بتوقيت دمشق</p>
                    <Button onClick={() => navigate('limits')}>إدارة الحصص</Button>
                </section>
            </div>
        </>
    )
}

function EditPlayer({ player, limits, close, saved }) {
    const action = useAction()
    const [name, setName] = useState(player.name)
    const [value, setValue] = useState(limits ? String(player.ai_daily_limit) : player.status)
    async function save() {
        await api(
            'accounts/' + player.id,
            'PUT',
            limits ? { ai_daily_limit: value } : { status: value, name },
        )
        saved()
    }
    return (
        <Modal title={player.name} close={close}>
            <form
                className="stack"
                onSubmit={(e) => {
                    e.preventDefault()
                    action.run(save)
                }}
            >
                {!limits && (
                    <Field
                        error={action.fields.name}
                        label="اسم اللاعب"
                        value={name}
                        onChange={setName}
                        required
                        maxLength={120}
                    />
                )}
                {limits ? (
                    <Field
                        error={action.fields.ai_daily_limit}
                        label="الحد اليومي للمساعد"
                        value={value}
                        onChange={setValue}
                        type="number"
                        step="1"
                        min="0"
                        required
                    />
                ) : (
                    <GlassSelect
                        label="حالة الحساب"
                        options={states}
                        value={value}
                        onValueChange={setValue}
                    />
                )}
                <ErrorText text={action.error} />
                <div className="actions">
                    <Button primary type="submit" disabled={action.busy}>
                        حفظ التعديل
                    </Button>
                    <Button onClick={close}>إلغاء</Button>
                </div>
            </form>
        </Modal>
    )
}

export function Players({ navigate, limits, adding, setAdding }) {
    const [search, setSearch] = useState('')
    const [status, setStatus] = useState('all')
    const [page, setPage] = useState(1)
    const [revision, setRevision] = useState(0)
    const [term, setTerm] = useState('')
    useEffect(() => {
        const timer = setTimeout(() => {
            setTerm(search)
            setPage(1)
        }, 300)
        return () => clearTimeout(timer)
    }, [search])
    const [player, setPlayer] = useState(null)
    const query = new URLSearchParams({ search: term, page })
    if (status !== 'all') query.set('status', status)
    const { data, error, retry } = useLoad('accounts?' + query, revision)
    return (
        <>
            <header className="section-head">
                <h1>{limits ? 'حصص المساعد' : 'قائمة اللاعبين'}</h1>
                {!limits && (
                    <Button primary onClick={() => setAdding(true)}>
                        إضافة لاعب
                    </Button>
                )}
            </header>
            {limits && (
                <>
                    <CoachQuota />
                    <ModeSettings />
                </>
            )}
            <section className="panel stack">
                <div className="player-filters">
                    <Field
                        label="بحث بالاسم أو البريد"
                        value={search}
                        onChange={(v) => {
                            setSearch(v)
                        }}
                    />
                    <GlassSelect
                        label="عرض الحسابات"
                        options={[{ value: 'all', label: 'جميع الحالات' }, ...states]}
                        value={status}
                        onValueChange={(v) => {
                            setStatus(v)
                            setPage(1)
                        }}
                    />
                </div>
                <ErrorText text={error} retry={retry} />
                {!data && !error && <p role="status">جارٍ تحميل اللاعبين…</p>}
                {data && (
                    <>
                        <p className="result-count">عدد اللاعبين · {number(data.total)}</p>
                        {data.data.length === 0 && <p>لا يوجد لاعبون مطابقون.</p>}
                        {data.data.map((item) => (
                            <article className="record player-row" key={item.id}>
                                <div>
                                    <h3>{item.name}</h3>
                                    <p dir="ltr">{item.email}</p>
                                </div>
                                {limits ? (
                                    <div>
                                        <small>استخدام اليوم / الحد</small>
                                        <p>
                                            {number(item.used_today ?? 0)} /{' '}
                                            {number(item.ai_daily_limit)}
                                        </p>
                                    </div>
                                ) : (
                                    <GlassBadge speed={0} className={'status-badge ' + item.status}>
                                        {item.status === 'active' ? 'نشط' : 'معطّل'}
                                    </GlassBadge>
                                )}
                                {!limits && (
                                    <Button onClick={() => navigate('follow', item)}>
                                        ملف المتابعة
                                    </Button>
                                )}
                                <Button onClick={() => setPlayer(item)}>
                                    {limits ? 'تعديل الحد' : 'تعديل اللاعب'}
                                </Button>
                            </article>
                        ))}
                        <Pager data={data} setPage={setPage} />
                    </>
                )}
            </section>
            {adding && (
                <AddPlayer
                    close={() => setAdding(false)}
                    saved={() => {
                        setAdding(false)
                        setSearch('')
                        setStatus('all')
                        setPage(1)
                        setRevision((r) => r + 1)
                    }}
                />
            )}
            {player && (
                <EditPlayer
                    limits={limits}
                    player={player}
                    close={() => setPlayer(null)}
                    saved={() => {
                        setPlayer(null)
                        setRevision((r) => r + 1)
                    }}
                />
            )}
        </>
    )
}

function AddPlayer({ close, saved }) {
    const action = useAction()
    const [form, setForm] = useState({ name: '', email: '', password: '' })
    async function save() {
        await api('accounts', 'POST', form)
        saved()
    }
    return (
        <Modal title="إضافة لاعب" close={close}>
            <form
                className="stack"
                onSubmit={(e) => {
                    e.preventDefault()
                    action.run(save)
                }}
            >
                {[
                    ['name', 'اسم اللاعب', 'text'],
                    ['email', 'البريد الإلكتروني', 'email'],
                    ['password', 'كلمة المرور الأولية', 'password'],
                ].map(([key, label, type]) => (
                    <Field
                        key={key}
                        error={action.fields[key]}
                        label={label}
                        type={type}
                        required
                        value={form[key]}
                        autoComplete={key === 'password' ? 'new-password' : 'off'}
                        onChange={(v) => setForm({ ...form, [key]: v })}
                    />
                ))}
                <ErrorText text={action.error} />
                <div className="actions">
                    <Button primary type="submit" disabled={action.busy}>
                        إنشاء حساب اللاعب
                    </Button>
                    <Button onClick={close}>إلغاء</Button>
                </div>
            </form>
        </Modal>
    )
}

function SettingsForm({ initial }) {
    const [form, setForm] = useState(initial)
    const [saved, setSaved] = useState(false)
    const action = useAction()
    function update(key, value) {
        setSaved(false)
        setForm({ ...form, [key]: value })
    }
    async function save() {
        const current = await api('coach/settings', 'PUT', form)
        setForm(current)
        document.title = current.site_name + ' | النشاط والتغذية'
        setSaved(true)
    }
    return (
        <form
            className="panel stack"
            onSubmit={(e) => {
                e.preventDefault()
                action.run(save)
            }}
        >
            <h2>هوية الموقع</h2>
            <Field
                error={action.fields.site_name}
                label="اسم الموقع"
                required
                maxLength={80}
                value={form.site_name}
                onChange={(v) => update('site_name', v)}
            />
            <h2>التسجيل</h2>
            <GlassSelect
                label="تسجيل اللاعبين من الموقع"
                value={form.registration_open ? 'open' : 'closed'}
                options={[
                    { value: 'open', label: 'مفتوح' },
                    { value: 'closed', label: 'مغلق' },
                ]}
                onValueChange={(v) => update('registration_open', v === 'open')}
            />
            <h2>المساعد الذكي</h2>
            <GlassSelect
                label="خدمة المساعد الذكي"
                value={form.assistant_enabled ? 'on' : 'off'}
                options={[
                    { value: 'on', label: 'مفعّلة' },
                    { value: 'off', label: 'متوقفة' },
                ]}
                onValueChange={(v) => update('assistant_enabled', v === 'on')}
            />
            <Field
                error={action.fields.default_daily_limit}
                label="حد المساعد اليومي للاعبين الجدد"
                required
                type="number"
                step="1"
                min="0"
                value={form.default_daily_limit}
                onChange={(v) => update('default_daily_limit', v)}
            />
            <ErrorText text={action.error} />
            {saved && <p role="status">تم حفظ إعدادات الموقع.</p>}
            <Button primary type="submit" disabled={action.busy}>
                حفظ الإعدادات
            </Button>
        </form>
    )
}

export function Settings() {
    const { data, error, retry } = useLoad('coach/settings')
    return (
        <>
            <h1>إعدادات الموقع</h1>
            <ErrorText text={error} retry={retry} />
            {data ? (
                <>
                    <SettingsForm initial={data} />
                    <ResetDemo />
                </>
            ) : (
                !error && <p role="status">جارٍ تحميل الإعدادات…</p>
            )}
        </>
    )
}

function ModeSettings() {
    const { data, error, retry } = useLoad('coach/settings')
    const action = useAction()
    const [selection, setSelection] = useState(null)
    const [saved, setSaved] = useState(false)
    const modes = selection ?? data?.assistant_modes ?? Object.keys(modeNames)
    return (
        <section className="panel stack">
            <h2>الأدوات المتاحة للاعبين</h2>
            <ErrorText text={error} retry={retry} />
            {data && (
                <>
                    <div className="mode-options">
                        {Object.entries(modeNames).map(([key, title]) => (
                            <label key={key}>
                                <input
                                    type="checkbox"
                                    checked={modes.includes(key)}
                                    onChange={(e) => {
                                        setSaved(false)
                                        setSelection(
                                            e.target.checked
                                                ? [...modes, key]
                                                : modes.filter((k) => k !== key),
                                        )
                                    }}
                                />
                                {title}
                            </label>
                        ))}
                    </div>
                    <Button
                        disabled={action.busy}
                        onClick={() =>
                            action.run(async () => {
                                await api('coach/modes', 'PUT', { assistant_modes: modes })
                                setSaved(true)
                            })
                        }
                    >
                        حفظ الأدوات
                    </Button>
                    {saved && <p role="status">تم حفظ الأدوات.</p>}
                </>
            )}
            <ErrorText text={action.error} />
        </section>
    )
}

function ResetDemo() {
    const action = useAction()
    const [confirm, setConfirm] = useState(false)
    const [saved, setSaved] = useState(false)
    return (
        <section className="panel">
            <Disclosure title="حساب العرض">
                <div className="stack">
                    <p>تجديد يوميات لاعب العرض لآخر ٢٨ يوماً وسحب تفويضه الحالي.</p>
                    <Button
                        onClick={() => {
                            setConfirm(true)
                            setSaved(false)
                        }}
                    >
                        استعادة بيانات العرض
                    </Button>
                    {saved && <p role="status">تم تجديد بيانات العرض.</p>}
                </div>
            </Disclosure>
            {confirm && (
                <Modal title="استعادة بيانات العرض؟" close={() => setConfirm(false)}>
                    <p>ستُستبدل يوميات حساب العرض فقط. يستمر احتساب طلبات المساعد المستخدمة اليوم.</p>
                    <div className="actions">
                        <Button
                            disabled={action.busy}
                            onClick={() =>
                                action.run(async () => {
                                    await api('coach/demo/reset', 'POST')
                                    setConfirm(false)
                                    setSaved(true)
                                })
                            }
                        >
                            تأكيد الاستعادة
                        </Button>
                        <Button onClick={() => setConfirm(false)}>إلغاء</Button>
                    </div>
                    <ErrorText text={action.error} />
                </Modal>
            )}
        </section>
    )
}
