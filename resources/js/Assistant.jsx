import React, { useEffect, useRef, useState } from 'react'
import { api, Button, ErrorText, Modal, number, Period, useAction, useLoad } from './ui'
import { previousPeriod } from './ui'
import { GlassTabs } from './glass/glass-tabs'
import { GlassActionButton } from './glass/glass-action-button'
import {
    GlassPopover,
    GlassPopoverContent,
    GlassPopoverTitle,
    GlassPopoverTrigger,
    GlassPopoverClose,
} from './glass/glass-popover'

export const modeNames = {
    chat: 'المحادثة',
    weekly: 'مراجعة الفترة',
    activity: 'تحليل النشاط',
    meal: 'مراجعة الوجبات',
}
const coachNames = {
    overview: 'التحليل الشامل',
    regularity: 'تحليل الانتظام',
    compare: 'مقارنة الأداء',
    advice: 'اقتراحات للمدرب',
    summary: 'ملخص المتابعة',
}
const labels = {
    goal: 'الهدف الرياضي',
    days: 'أيام النشاط',
    minutes: 'مدة النشاط',
    meals: 'عدد الوجبات',
    calories: 'السعرات المدخلة',
    activity_daily: 'الحصص والدقائق حسب اليوم',
    meal_daily: 'الوجبات والسعرات حسب اليوم',
    activity_types: 'أنواع النشاط',
    meal_types: 'أنواع الوجبات',
    names: 'أسماء السجلات',
    notes: 'الملاحظات',
}
const activity = ['days', 'minutes', 'activity_daily', 'activity_types']
const meals = ['meals', 'calories', 'meal_daily', 'meal_types']
const all = ['goal', ...activity, ...meals]
const templates = {
    weekly: ['كيف كان انتظامي وما الخطوة المناسبة للفترة القادمة؟', all],
    activity: ['حلّل توزيع النشاط ومدد الحصص واقترح خطوة عملية.', activity],
    meal: ['ما الذي يظهر في نمط تسجيل الوجبات؟', meals],
    overview: ['حلّل أداء اللاعب خلال الفترة واربط أبرز المؤشرات بهدفه.', all],
    regularity: ['ما نمط الانتظام والفجوات في التسجيل؟', all],
    compare: ['قارن الفترتين وفسّر التغيّر بمراعاة مدة كل فترة.', all],
    advice: ['ماذا تنصحني أن أناقش مع اللاعب في المتابعة القادمة؟', all],
    summary: ['اكتب ملخص متابعة قصيراً يتضمن الأرقام والخطوة القادمة.', all],
}
function Payload({ payload }) {
    return (
        <dl className="payload">
            {Object.entries(payload).map(([key, value]) => (
                <div key={key}>
                    <dt>{key}</dt>
                    <dd>
                        {typeof value === 'object' && value !== null ? (
                            Object.keys(value).length ? (
                                <Payload payload={value} />
                            ) : (
                                '—'
                            )
                        ) : (
                            (value ?? 'غير محدد')
                        )}
                    </dd>
                </div>
            ))}
        </dl>
    )
}

function Answer({ text }) {
    return text
        .split(/\n+/)
        .filter(Boolean)
        .map((line, i) => {
            const heading = /^#{1,6}\s/.test(line)
            const content = line
                .replace(/^#{1,6}\s/, '')
                .replace(/^[-*]\s/, '• ')
                .split(/(\*\*[^*]+\*\*)/)
                .map((part, k) =>
                    part.startsWith('**') ? <strong key={k}>{part.slice(2, -2)}</strong> : part,
                )
            return heading ? <h3 key={i}>{content}</h3> : <p key={i}>{content}</p>
        })
}

export function Assistant({ grant, period, setPeriod, comparison, analysis = 0, visible = true }) {
    const base = grant ? 'coach/players/' + grant.user_id + '/assistant' : 'assistant'
    const balancePath = grant ? 'coach/assistant' : 'assistant'
    const titles = { ...modeNames, ...coachNames }
    const allowed = Object.keys(labels).filter((key) => {
        if (key === 'names') return grant?.share_names
        if (key === 'notes') return grant?.share_notes
        if (key === 'goal') return !grant || grant.share_goal
        return grant?.scope === 'meal'
            ? !activity.includes(key)
            : grant?.scope === 'activity'
              ? !meals.includes(key)
              : true
    })
    const [baseline, setBaseline] = useState(null)
    const [compare, setCompare] = useState(false)
    const prior = baseline || comparison || previousPeriod(period)
    useEffect(() => {
        previewSet(null)
        setBaseline(null)
    }, [period.from, period.to, comparison?.from, comparison?.to])
    const [fallback, setFallback] = useState(null)
    const drafts = useRef({})
    const [copied, setCopied] = useState(null)
    const { data, error, retry } = useLoad(balancePath)
    const [section, sectionSet] = useState('chat')
    const [mode, modeSet] = useState('chat')
    const [fields, fieldsSet] = useState([])
    const [previous, previousSet] = useState(false)

    const [question, questionSet] = useState('')
    const [history, historySet] = useState([])
    const [remaining, remainingSet] = useState(null)
    const [fresh, setFresh] = useState(null)
    const [preview, previewSet] = useState(null)
    const [pending, pendingSet] = useState(false)
    const [failure, failureSet] = useState('')
    const [unseen, unseenSet] = useState(false)
    const feed = useRef(null)
    const follow = useRef(true)
    const action = useAction()
    const chat = useRef(null)
    const available = (fresh?.modes || data?.modes || []).filter(
        (key) =>
            !grant ||
            grant.scope === 'both' ||
            !['meal', 'activity'].includes(key) ||
            grant.scope === key,
    )
    const last = history.at(-1)
    const balance = remaining ?? data?.remaining
    useEffect(() => {
        if (data?.enabled && !data.modes.includes('chat') && !history.length) sectionSet('tools')
    }, [data])
    const dated = fields.some((field) => field !== 'goal')
    useEffect(() => {
        const viewport = window.visualViewport
        function resize() {
            chat.current?.style.setProperty(
                '--chat-height',
                Math.max(230, (viewport?.height || innerHeight) - 24) + 'px',
            )
        }
        resize()
        viewport?.addEventListener('resize', resize)
        return () => viewport?.removeEventListener('resize', resize)
    }, [section, visible])
    useEffect(() => {
        if (!feed.current || !history.length) return
        if (follow.current) feed.current.scrollTop = feed.current.scrollHeight
        else unseenSet(true)
    }, [history, section, visible])
    useEffect(() => {
        if (!visible) return
        function refresh() {
            api(balancePath)
                .then((info) => {
                    setFresh(info)
                    remainingSet(info.remaining)
                })
                .catch(() => {})
        }
        refresh()
        const timer = setInterval(refresh, 60000)
        window.addEventListener('focus', refresh)
        return () => {
            clearInterval(timer)
            window.removeEventListener('focus', refresh)
        }
    }, [visible, balancePath])
    function choose(key) {
        drafts.current[mode] = question
        modeSet(key)
        sectionSet('chat')
        questionSet(drafts.current[key] ?? templates[key]?.[0] ?? '')
        fieldsSet((templates[key]?.[1] || []).filter((field) => allowed.includes(field)))
        previousSet(false)
        failureSet('')
        setCompare(key === 'compare')
        setFallback(null)
    }
    const handledAnalysis = useRef(0)
    useEffect(() => {
        if (analysis > handledAnalysis.current && visible && data) {
            handledAnalysis.current = analysis
            if (available.includes('weekly')) choose('weekly')
            else sectionSet('tools')
        }
    }, [analysis, visible, data])
    async function review() {
        failureSet('')
        if (mode === 'compare' && !dated) throw new Error('اختر بيانات للمقارنة.')
        const body = {
            mode,
            question: question.trim(),
            fields,
            ...(dated ? period : {}),
            ...(dated && compare ? { compare_from: prior.from, compare_to: prior.to } : {}),
            ...(previous && last ? { previous: { question: last.question, answer: last.answer } } : {}),
        }
        const result = await api(base + '/preview', 'POST', body)
        previewSet({ ...result, body })
    }
    async function send() {
        pendingSet(true)
        try {
            const result = await api(base + '/answer', 'POST', {
                ...preview.body,
                ticket: preview.ticket,
                consent: true,
            })
            historySet((items) => [
                ...items,
                {
                    question: preview.body.question,
                    answer: result.answer,
                    fields: [...fields],
                    mode,
                    time: new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }),
                },
            ])
            remainingSet(result.remaining)
            delete drafts.current[mode]
            questionSet(available.includes('chat') ? drafts.current.chat || '' : '')
            setCompare(false)
            setFallback(null)
            fieldsSet([])
            previousSet(false)
            if (available.includes('chat')) modeSet('chat')
        } catch (e) {
            failureSet(e.message)
            if (e.status === 503 || e instanceof TypeError) setFallback(preview.payload)
            try {
                remainingSet((await api(balancePath)).remaining)
            } catch {}
            throw e
        } finally {
            pendingSet(false)
            previewSet(null)
        }
    }
    if (!visible) return null
    if (data && !available.length) return <p className="panel">لا توجد أدوات متاحة حالياً.</p>
    return (
        <>
            <header className="section-head">
                <h1>{grant ? 'مساعد المدرب' : 'المساعد الذكي'}</h1>
                {history.length > 0 && (
                    <Button
                        onClick={() => {
                            historySet([])
                            if (available.includes('chat')) modeSet('chat')
                            setCompare(false)
                            failureSet('')
                            drafts.current = {}
                            questionSet('')
                            previousSet(false)
                            fieldsSet([])
                            setFallback(null)
                            setCopied(null)
                        }}
                    >
                        محادثة جديدة
                    </Button>
                )}
                {data && <span className="quota">رصيد اليوم · {number(balance)}</span>}
            </header>
            <GlassTabs
                aria-label="أقسام المساعد"
                value={section}
                onValueChange={sectionSet}
                options={[
                    { value: 'chat', label: available.includes('chat') ? 'المحادثة' : 'نتيجة الأداة' },
                    { value: 'tools', label: 'الأدوات' },
                ]}
            />
            <ErrorText text={error} retry={retry} />
            {(fresh ?? data)?.enabled === false && <p role="status">المساعد متوقف مؤقتاً.</p>}
            {balance === 0 && <p role="status">يتجدد الرصيد عند منتصف الليل بتوقيت دمشق.</p>}
            {section === 'tools' ? (
                <div className="tool-grid">
                    {Object.entries(templates)
                        .filter(([key]) => available.includes(key))
                        .map(([key, [prompt]]) => (
                            <article className="panel stack" key={key}>
                                <h2>{titles[key]}</h2>
                                <p>{prompt}</p>
                                <Button disabled={!(fresh ?? data)?.enabled} onClick={() => choose(key)}>
                                    فتح الأداة
                                </Button>
                            </article>
                        ))}
                    {available.every((key) => key === 'chat') && <p>لا تتوفر أدوات حالياً.</p>}
                </div>
            ) : (
                <section className="chat-shell" ref={chat}>
                    <header className="chat-title">
                        <strong>{titles[mode]}</strong>
                        {mode !== 'chat' && available.includes('chat') && (
                            <Button size="sm" onClick={() => choose('chat')}>
                                سؤال عام
                            </Button>
                        )}
                    </header>
                    <div
                        className="chat-feed"
                        role="log"
                        aria-label="الرسائل"
                        ref={feed}
                        onScroll={(e) => {
                            const el = e.currentTarget
                            follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60
                            if (follow.current) unseenSet(false)
                        }}
                    >
                        {!history.length && (
                            <div className="chat-empty">
                                <h2>ما سؤالك اليوم؟</h2>
                                <p>
                                    {grant
                                        ? 'اسأل عن أداء اللاعب وحدّد المؤشرات المرفقة.'
                                        : 'اسأل عن نشاطك أو وجباتك، واختر البيانات التي تريد مشاركتها.'}
                                </p>
                            </div>
                        )}
                        {history.map((item, i) => (
                            <React.Fragment key={i}>
                                <article className="bubble outgoing">
                                    <small>
                                        أنت ·{' '}
                                        {item.fields.map((key) => labels[key]).join('، ') || 'دون سجلات'}
                                    </small>
                                    <p>{item.question}</p>
                                </article>
                                <article className="bubble incoming">
                                    <small>DeepSeek · {titles[item.mode]}</small>
                                    <Answer text={item.answer} />
                                    <small>{item.time}</small>
                                    <Button
                                        size="sm"
                                        onClick={() =>
                                            action.run(async () => {
                                                await navigator.clipboard.writeText(item.answer)
                                                setCopied(i)
                                            })
                                        }
                                    >
                                        {copied === i ? 'تم النسخ' : 'نسخ الرد'}
                                    </Button>
                                </article>
                            </React.Fragment>
                        ))}
                    </div>
                    {pending && <p role="status">جارٍ انتظار رد المساعد…</p>}
                    {unseen && (
                        <Button
                            size="sm"
                            onClick={() => {
                                feed.current.scrollTop = feed.current.scrollHeight
                            }}
                        >
                            الرد الأخير
                        </Button>
                    )}
                    <form
                        className="composer"
                        onSubmit={(e) => {
                            e.preventDefault()
                            action.run(review)
                        }}
                    >
                        <div className="attachment-row">
                            <GlassPopover>
                                <GlassPopoverTrigger>بيانات الرسالة</GlassPopoverTrigger>
                                <GlassPopoverContent over="edge" side="top" className="attachments">
                                    <GlassPopoverTitle>البيانات المشاركة</GlassPopoverTitle>
                                    {Object.entries(labels)
                                        .filter(([key]) => allowed.includes(key))
                                        .map(([key, label]) => (
                                            <label key={key}>
                                                <input
                                                    type="checkbox"
                                                    checked={fields.includes(key)}
                                                    onChange={(e) =>
                                                        fieldsSet(
                                                            e.target.checked
                                                                ? [...fields, key]
                                                                : fields.filter((f) => f !== key),
                                                        )
                                                    }
                                                />
                                                {label}
                                            </label>
                                        ))}
                                    {!grant && last && (
                                        <label>
                                            <input
                                                type="checkbox"
                                                checked={previous}
                                                onChange={(e) => previousSet(e.target.checked)}
                                            />
                                            السؤال والرد السابقان
                                        </label>
                                    )}
                                    <GlassPopoverClose>تم</GlassPopoverClose>
                                </GlassPopoverContent>
                            </GlassPopover>
                            <small>
                                {[
                                    ...fields.map((f) => labels[f]),
                                    ...(previous ? ['التبادل السابق'] : []),
                                ].join('، ') || 'سؤال عام دون سجلات'}
                            </small>
                        </div>
                        {dated && <Period value={period} onChange={setPeriod} />}
                        {dated && (
                            <label>
                                <input
                                    type="checkbox"
                                    checked={compare}
                                    disabled={mode === 'compare'}
                                    onChange={(e) => setCompare(e.target.checked)}
                                />{' '}
                                مقارنة بفترة أخرى
                            </label>
                        )}
                        {dated && compare && <Period value={prior} onChange={setBaseline} />}
                        <textarea
                            aria-label="السؤال"
                            placeholder="اكتب رسالتك…"
                            rows="2"
                            maxLength={2000}
                            value={question}
                            onChange={(e) => questionSet(e.target.value)}
                        />
                        <div className="actions">
                            <Button
                                primary
                                type="submit"
                                disabled={
                                    !(fresh ?? data)?.enabled ||
                                    !available.includes(mode) ||
                                    !balance ||
                                    action.busy ||
                                    !question.trim()
                                }
                            >
                                معاينة المشاركة
                            </Button>
                        </div>
                        <ErrorText
                            text={action.error || failure}
                            retry={failure ? () => action.run(review) : undefined}
                        />
                        {fallback && (
                            <details>
                                <summary>الملخص المحلي</summary>
                                <Payload payload={fallback} />
                            </details>
                        )}
                    </form>
                </section>
            )}
            {preview && (
                <Modal title="مشاركة الرسالة مع DeepSeek" close={() => !pending && previewSet(null)}>
                    <Payload payload={preview.payload} />
                    <Button disabled={pending} onClick={() => previewSet(null)}>
                        إلغاء
                    </Button>
                    <GlassActionButton
                        pendingLabel="جارٍ الإرسال"
                        successLabel="تم الإرسال"
                        errorLabel="إعادة المحاولة"
                        onAction={send}
                        onActionError={() => {}}
                    >
                        موافقة وإرسال
                    </GlassActionButton>
                </Modal>
            )}
        </>
    )
}
