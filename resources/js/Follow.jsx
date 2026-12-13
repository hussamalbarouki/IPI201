import React, { useEffect, useState } from 'react'
import {
    previousPeriod,
    api,
    Button,
    ErrorText,
    Field,
    Pager,
    Period,
    number,
    useAction,
    useLoad,
} from './ui'
import { Assistant } from './Assistant'
import { ActivityTrend } from './Trend'
import { DiaryRows } from './Diary'

const format = (value) => (value == null ? '—' : number(value))
export function CoachQuota() {
    const { data, retry, error } = useLoad('coach/assistant')
    const [value, setValue] = useState(null)
    const action = useAction()
    return (
        <section className="panel stack">
            <h2>رصيد المدرب</h2>
            {data && (
                <>
                    <p>المتبقي اليوم · {number(data.remaining)}</p>
                    <Field
                        label="حد المدرب اليومي"
                        type="number"
                        min="0"
                        max="10000"
                        value={value ?? data.limit}
                        onChange={setValue}
                    />
                    <Button
                        disabled={action.busy || value === null || value === ''}
                        onClick={() =>
                            action.run(async () => {
                                await api('coach/assistant', 'PUT', { ai_daily_limit: value })
                                setValue(null)
                                retry()
                            })
                        }
                    >
                        حفظ حد المدرب
                    </Button>
                </>
            )}
            <ErrorText text={error || action.error} />
        </section>
    )
}
export function Follow({ initial }) {
    const [player, select] = useState(initial)
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [term, setTerm] = useState('')
    useEffect(() => {
        const timer = setTimeout(() => {
            setTerm(search)
            setPage(1)
        }, 300)
        return () => clearTimeout(timer)
    }, [search])
    const { data, error, retry } = useLoad('accounts?' + new URLSearchParams({ search: term, page }))
    return (
        <>
            <header className="section-head">
                <h1>متابعة اللاعبين</h1>
                {player && <Button onClick={() => select(null)}>تغيير اللاعب</Button>}
            </header>
            {player ? (
                <Player key={player.id} player={player} />
            ) : (
                <section className="panel stack">
                    <Field label="بحث بالاسم أو البريد" value={search} onChange={setSearch} />
                    <ErrorText text={error} retry={retry} />
                    {data && (
                        <>
                            {!data.total && <p>لا يوجد لاعبون مطابقون.</p>}
                            {data.data.map((item) => (
                                <article className="record" key={item.id}>
                                    <div>
                                        <h3>{item.name}</h3>
                                        <p dir="ltr">{item.email}</p>
                                    </div>
                                    <Button onClick={() => select(item)}>ملف المتابعة</Button>
                                </article>
                            ))}
                            <Pager data={data} setPage={setPage} />
                        </>
                    )}
                </section>
            )}
        </>
    )
}
function Player({ player }) {
    const [report, setReport] = useState(null)
    const request = React.useRef(0)
    const [message, setMessage] = useState('')
    const [tab, setTab] = useState('overview')
    const [loading, setLoading] = useState(false)
    const [period, change] = useState(null)
    const [comparison, compare] = useState(null)
    const [attempt, retry] = useState(0)
    const path = 'coach/players/' + player.id + '/analytics'
    useEffect(() => {
        let active = true
        const controller = new AbortController()
        const query = new URLSearchParams({
            ...period,
            ...(comparison ? { compare_from: comparison.from, compare_to: comparison.to } : {}),
        })
        async function load() {
            const sequence = ++request.current
            try {
                const result = await api(path + '?' + query, 'GET', undefined, controller.signal)
                if (active && sequence === request.current) {
                    setLoading(false)
                    if (
                        (result.grant.scope === 'meal' && tab === 'activity') ||
                        (result.grant.scope === 'activity' && tab === 'meal')
                    )
                        setTab('overview')
                    setReport(result)
                    setMessage('')
                }
            } catch (e) {
                if (active && sequence === request.current) {
                    setLoading(false)
                    setReport(null)
                    setMessage(e.message)
                }
            }
        }
        load()
        const timer = setInterval(load, 30000)
        window.addEventListener('focus', load)
        return () => {
            active = false
            controller.abort()
            clearInterval(timer)
            window.removeEventListener('focus', load)
        }
    }, [path, period, comparison, attempt])
    const grant = report?.grant
    const current = report?.current
    const selected = current && { from: current.from, to: current.to }
    function update(next) {
        if (next.from < grant.from_date || next.to > grant.to_date) {
            setMessage('اختر فترة ضمن التفويض.')
            return
        }
        compare(null)
        change(next)
        setLoading(true)
    }
    function updateComparison(next) {
        if (next.from < grant.from_date || next.to > grant.to_date) {
            setMessage('فترة المقارنة خارج التفويض.')
            return
        }
        compare(next)
        setLoading(true)
    }
    const tabs = {
        overview: 'نظرة عامة',
        ...(current?.activity ? { activity: 'النشاط' } : {}),
        ...(current?.meal ? { meal: 'التغذية' } : {}),
        compare: 'المقارنة',
        assistant: 'مساعد المدرب',
    }
    return (
        <>
            <section className="panel stack player-summary">
                <div className="section-head">
                    <h2>{player.name}</h2>
                    <span className="quota">{player.status === 'active' ? 'نشط' : 'معطّل'}</span>
                </div>
                <p>
                    تاريخ الانضمام · <bdi>{player.created_at.slice(0, 10)}</bdi>
                </p>
                <p>
                    استخدام اللاعب اليوم · {format(player.used_today ?? 0)} /{' '}
                    {format(player.ai_daily_limit)}
                </p>
                {grant && (
                    <>
                        <p>
                            {grant.goal && grant.goal + ' · '}فترة التفويض{' '}
                            <bdi dir="ltr">
                                {grant.from_date} — {grant.to_date}
                            </bdi>
                        </p>
                        <Period value={selected} onChange={update} />
                    </>
                )}
            </section>
            <ErrorText
                text={message}
                retry={() => {
                    change(null)
                    compare(null)
                    retry((n) => n + 1)
                }}
            />
            {(loading || !report) && !message && <p role="status">جارٍ تحميل المتابعة…</p>}
            {report && (
                <div key={grant.revision}>
                    <div className="actions report-tabs">
                        {Object.entries(tabs).map(([key, title]) => (
                            <Button
                                key={key}
                                primary={tab === key}
                                aria-pressed={tab === key}
                                onClick={() => {
                                    setTab(key)
                                    if (
                                        key === 'compare' &&
                                        !comparison &&
                                        previousPeriod(selected).from >= grant.from_date
                                    )
                                        updateComparison(previousPeriod(selected))
                                }}
                            >
                                {title}
                            </Button>
                        ))}
                    </div>
                    {tab === 'overview' && (
                        <>
                            <Summary current={current} />
                            {current.activity && current.meal && (
                                <section className="panel">
                                    <h2>النشاط والتغذية</h2>
                                    <p>
                                        {number(
                                            Object.keys(current.activity.daily).filter(
                                                (day) => current.meal.daily[day],
                                            ).length,
                                        )}{' '}
                                        أيام سُجّل فيها نشاط ووجبات معاً
                                    </p>
                                </section>
                            )}
                        </>
                    )}
                    {['activity', 'meal'].includes(tab) && current[tab] && (
                        <>
                            <Breakdown stats={current[tab]} kind={tab} />
                            <section className="panel">
                                <h2>اليوميات المفوّضة</h2>
                                <DiaryRows key={tab} grant={grant} kind={tab} period={selected} />
                            </section>
                        </>
                    )}
                    {tab === 'compare' && (
                        <section className="panel stack">
                            <h2>فترة المقارنة</h2>
                            <Period value={comparison || selected} onChange={updateComparison} />
                            {report.comparison ? (
                                <Comparison current={current} other={report.comparison} />
                            ) : (
                                <p>اختر فترتين ضمن تواريخ التفويض لعرض الفروقات.</p>
                            )}
                        </section>
                    )}
                    {!!grant.allow_ai ? (
                        <div hidden={tab !== 'assistant'}>
                            <Assistant
                                onBack={() => setTab('overview')}
                                grant={grant}
                                period={selected}
                                comparison={comparison}
                                setPeriod={update}
                                visible={tab === 'assistant' && !loading}
                            />
                        </div>
                    ) : (
                        tab === 'assistant' && (
                            <p className="panel">يتطلب التحليل عبر DeepSeek إذناً مستقلاً من اللاعب.</p>
                        )
                    )}
                </div>
            )}
        </>
    )
}
function metrics({ activity: a, meal: m }) {
    return {
        ...(a
            ? {
                  'أيام النشاط': a.days,
                  'عدد الحصص': a.count,
                  'دقائق النشاط': a.total,
                  'متوسط الحصة بالدقائق': a.average,
              }
            : {}),
        ...(m
            ? {
                  الوجبات: m.count,
                  'السعرات المدخلة': m.total,
                  'متوسط السعرات المعروفة': m.average,
                  'وجبات بسعرات': m.known,
              }
            : {}),
    }
}
function Summary({ current }) {
    const { activity: a, meal: m } = current
    return (
        <>
            <div className="metrics team-metrics">
                {Object.entries(metrics(current)).map(([key, value]) => (
                    <section key={key}>
                        <h3>{key}</h3>
                        <strong>{format(value)}</strong>
                    </section>
                ))}
            </div>
            {a && (
                <section className="panel stack">
                    <h2>انتظام النشاط</h2>
                    <p>آخر نشاط · {a.last || '—'}</p>
                    <Calendar stats={a} period={current} />
                </section>
            )}
            {m && (
                <section className="panel stack">
                    <h2>تغطية السعرات</h2>
                    <p>آخر وجبة · {m.last || '—'}</p>
                    <p>
                        {number(m.known)} من {number(m.count)} وجبة{' '}
                        {m.count > 0 && ' · ' + number(Math.round((100 * m.known) / m.count)) + '٪'}
                    </p>
                </section>
            )}
        </>
    )
}
export function Calendar({ stats, period }) {
    const last = Date.parse(period.to)
    const count = Math.min(35, 1 + (last - Date.parse(period.from)) / 86400000)
    const dates = Array.from({ length: count }, (_, i) =>
        new Date(last - (count - i - 1) * 86400000).toISOString().slice(0, 10),
    )
    return (
        <>
            <div className="calendar">
                {dates.map((date) => (
                    <time
                        key={date}
                        title={date}
                        dateTime={date}
                        data-active={!!stats.daily[date]}
                        aria-label={date + (stats.daily[date] ? ' نشاط مسجل' : ' دون تسجيل')}
                    >
                        {date.slice(5)}
                    </time>
                ))}
            </div>
            <small>الأيام المظللة بنشاط مسجل · آخر {number(count)} يوماً من الفترة</small>
        </>
    )
}
function Breakdown({ stats, kind }) {
    const activity = kind === 'activity'
    const entries = Object.entries(stats.daily)
    const max = Math.max(1, ...entries.map(([, d]) => d.total))
    const week = {}
    for (const [date, day] of entries) {
        const weekday = new Intl.DateTimeFormat('ar', { weekday: 'long', timeZone: 'UTC' }).format(
            new Date(date),
        )
        week[weekday] = (week[weekday] || 0) + day.count
    }
    return (
        <>
            {activity && <ActivityTrend stats={stats} />}
            <section className="panel stack">
                <h2>{activity ? 'توزيع دقائق التدريب' : 'السعرات المدخلة حسب اليوم'}</h2>
                {activity ? (
                    <p>
                        أقصر حصة {format(stats.min)} · أطول حصة {format(stats.max)} دقيقة
                    </p>
                ) : (
                    <p>وجبات دون سعرات مدخلة · {number(stats.count - stats.known)}</p>
                )}
                <p>متوسط العدد في يوم التسجيل · {format(stats.per_day)}</p>
                <p>
                    أطول تتابع · {number(stats.streak)} أيام　 أطول فجوة تسجيل · {number(stats.gap)} أيام
                </p>
                <div className="bars">
                    {entries.map(([key, day]) => (
                        <div key={key} className="bar-row">
                            <time>{key}</time>
                            <div className="track">
                                <i style={{ width: (100 * day.total) / max + '%' }} />
                            </div>
                            <b>{format(day.total)}</b>
                        </div>
                    ))}
                </div>
            </section>
            <div className="coach-destinations">
                {[
                    ['الأكثر تكراراً', stats.frequent],
                    ['عدد السجلات حسب يوم الأسبوع', week],
                ].map(([title, values]) => (
                    <section className="panel" key={title}>
                        <h2>{title}</h2>
                        <dl>
                            {Object.entries(values).map(([key, val]) => (
                                <div key={key}>
                                    <dt>{key}</dt>
                                    <dd>{number(val)}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                ))}
            </div>
        </>
    )
}
function Comparison({ current, other }) {
    const baseline = metrics(other)
    return (
        <>
            <p>
                فترة التحليل{' '}
                <bdi>
                    {current.from} — {current.to}
                </bdi>
            </p>
            {Object.entries(metrics(current)).map(([key, value]) => {
                const before = baseline[key]
                const diff = value == null || before == null ? null : value - before
                return (
                    <div key={key} className="compare-row">
                        <strong>{key}</strong>
                        <span>
                            التحليل {format(value)} · المقارنة {format(before)}
                        </span>
                        <bdi>
                            {diff == null
                                ? '—'
                                : (diff > 0 ? '+' : '') +
                                  format(Math.round(diff * 10) / 10) +
                                  (before
                                      ? ' (' + format(Math.round((diff / before) * 1000) / 10) + '٪)'
                                      : '')}
                        </bdi>
                        {diff !== null && (
                            <div className="compare-bars" aria-hidden="true">
                                <i style={{ width: (100 * value) / Math.max(value, before, 1) + '%' }} />
                                <i
                                    style={{ width: (100 * before) / Math.max(value, before, 1) + '%' }}
                                />
                            </div>
                        )}
                    </div>
                )
            })}
        </>
    )
}
