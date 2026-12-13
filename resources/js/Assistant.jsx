import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api, Button, ErrorText, Modal, number, Period, useAction, useLoad } from './ui'
import { previousPeriod } from './ui'
import { createPortal } from 'react-dom'
import './conversation.css'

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

export function Assistant({
    onBack,
    grant,
    period,
    setPeriod,
    comparison,
    analysis = 0,
    visible = true,
}) {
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
    const [panel, setPanel] = useState(null)
    const input = useRef(null)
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
        if (data?.enabled && !data.modes.includes('chat') && !history.length) setPanel('tools')
    }, [data])
    const dated = fields.some((field) => field !== 'goal')
    useLayoutEffect(() => {
        if (!visible) return
        const viewport = window.visualViewport
        const root = document.getElementById('root')
        const previousInert = root.inert
        root.inert = true
        document.documentElement.classList.add('in-conversation')
        function resize() {
            if (viewport?.scale > 1) return
            const style = chat.current?.style
            style?.setProperty('--visible-height', (viewport?.height ?? innerHeight) + 'px')
            style?.setProperty('--visible-top', (viewport?.offsetTop ?? 0) + 'px')
            if (follow.current && feed.current) feed.current.scrollTop = feed.current.scrollHeight
        }
        resize()
        viewport?.addEventListener('resize', resize)
        viewport?.addEventListener('scroll', resize)
        window.addEventListener('resize', resize)
        return () => {
            root.inert = previousInert
            document.documentElement.classList.remove('in-conversation')
            viewport?.removeEventListener('resize', resize)
            viewport?.removeEventListener('scroll', resize)
            window.removeEventListener('resize', resize)
        }
    }, [visible])
    useLayoutEffect(() => {
        if (!input.current) return
        const el = input.current
        el.style.height = 'auto'
        el.style.height = el.scrollHeight + 'px'
        if (follow.current && feed.current) feed.current.scrollTop = feed.current.scrollHeight
    }, [question, visible])
    useLayoutEffect(() => {
        if (!feed.current || !history.length) return
        if (follow.current) feed.current.scrollTop = feed.current.scrollHeight
        else unseenSet(true)
    }, [history, visible])
    useEffect(() => {
        if (!visible) {
            setPanel(null)
            previewSet(null)
        }
    }, [visible])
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
        setPanel(null)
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
            else setPanel('tools')
        }
    }, [analysis, visible, data])
    async function review() {
        input.current?.blur()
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
        follow.current = true
        unseenSet(false)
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
                    payload: preview.payload,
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
        } finally {
            pendingSet(false)
            previewSet(null)
        }
    }

    if (!visible) return null
    const tools = Object.keys(templates).filter((key) => available.includes(key))
    const count = fields.length + Number(previous)
    const disabled =
        !(fresh ?? data)?.enabled || !available.includes(mode) || !balance || action.busy || pending
    function newChat() {
        drafts.current = {}
        historySet([])
        questionSet('')
        fieldsSet([])
        previousSet(false)
        setCompare(false)
        setBaseline(null)
        setFallback(null)
        failureSet('')
        setCopied(null)
        unseenSet(false)
        follow.current = true
        modeSet('chat')
        if (!available.includes('chat')) setPanel('tools')
    }
    function openPanel(name) {
        input.current?.blur()
        setPanel(name)
    }
    const chooseTool = (key) => (
        <Button staticSurface key={key} onClick={() => choose(key)}>
            <Icon name={key} />
            {titles[key]}
            <Icon name="diagonal" />
        </Button>
    )
    return createPortal(
        <section
            className="conversation"
            aria-label={grant ? 'مساعد المدرب' : 'المساعد الذكي'}
            ref={chat}
        >
            <header className="conversation-head">
                <div className="chat-width">
                    <Button
                        aria-label={grant ? 'العودة إلى متابعة اللاعب' : 'العودة إلى الرئيسية'}
                        onClick={onBack}
                    >
                        <Icon name="back" />
                    </Button>
                    <div className="conversation-identity">
                        <h1>{grant ? 'مساعد المدرب' : 'المساعد الذكي'}</h1>
                        <div>
                            {grant && <bdi>{grant.name}</bdi>}
                            {data && <span>رصيد اليوم · {number(balance)}</span>}
                        </div>
                    </div>
                    <Button
                        aria-label="محادثة جديدة"
                        title="محادثة جديدة"
                        disabled={pending || action.busy}
                        onClick={newChat}
                    >
                        <Icon name="new" />
                        <span>محادثة جديدة</span>
                    </Button>
                </div>
            </header>
            <div
                className="conversation-feed"
                role="log"
                aria-label="الرسائل"
                ref={feed}
                onScroll={(e) => {
                    const el = e.currentTarget
                    follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 50
                    if (follow.current) unseenSet(false)
                }}
            >
                <div className="chat-width thread">
                    {!history.length && (
                        <div className="conversation-start">
                            <div className="chat-symbol">
                                <Icon name="spark" />
                            </div>
                            <h2>{grant ? 'ما الذي تودّ تحليله؟' : 'كيف أساعدك اليوم؟'}</h2>
                            {tools.length > 0 && (
                                <div className="quick-tools">{tools.slice(0, 3).map(chooseTool)}</div>
                            )}
                        </div>
                    )}
                    {history.map((item, i) => (
                        <div className="exchange" key={i}>
                            <article className="question-message">
                                <p dir="auto">{item.question}</p>
                                {(item.fields.length > 0 || item.payload['التبادل السابق']) && (
                                    <details>
                                        <summary>البيانات المرفقة</summary>
                                        <Payload payload={item.payload} />
                                    </details>
                                )}
                            </article>
                            <article className="response-message">
                                <header>
                                    <Icon name="spark" />
                                    <bdi>DeepSeek</bdi>
                                    {item.mode !== 'chat' && <small>· {titles[item.mode]}</small>}
                                </header>
                                <Answer text={item.answer} />
                                <footer>
                                    <Button
                                        staticSurface
                                        size="sm"
                                        onClick={() =>
                                            action.run(async () => {
                                                await navigator.clipboard.writeText(item.answer)
                                                setCopied(i)
                                            })
                                        }
                                    >
                                        <Icon name="copy" />
                                        {copied === i ? 'تم النسخ' : 'نسخ الرد'}
                                    </Button>
                                    <time>{item.time}</time>
                                </footer>
                            </article>
                        </div>
                    ))}
                </div>
            </div>
            <div className="chat-width compose-area">
                {unseen && (
                    <div className="jump">
                        <Button
                            aria-label="الرد الأخير"
                            onClick={() => {
                                feed.current.scrollTop = feed.current.scrollHeight
                                unseenSet(false)
                            }}
                        >
                            <Icon name="down" />
                        </Button>
                    </div>
                )}
                <ErrorText text={error} retry={retry} />
                <ErrorText
                    text={action.error || failure}
                    retry={failure ? () => action.run(review) : undefined}
                />
                {fallback && <Button onClick={() => openPanel('fallback')}>الملخص المحلي</Button>}
                {(fresh ?? data)?.enabled === false ? (
                    <p role="status">المساعد متوقف مؤقتاً.</p>
                ) : balance === 0 ? (
                    <p role="status">يتجدد الرصيد عند منتصف الليل بتوقيت دمشق.</p>
                ) : data && !available.length ? (
                    <p role="status">لا توجد أدوات متاحة حالياً.</p>
                ) : null}
                <form
                    className="chat-composer"
                    onSubmit={(e) => {
                        e.preventDefault()
                        if (!disabled && question.trim()) action.run(review)
                    }}
                >
                    {mode !== 'chat' && (
                        <div className="selected-tool">
                            <span>{titles[mode]}</span>
                            {available.includes('chat') && (
                                <Button
                                    staticSurface
                                    size="sm"
                                    aria-label="سؤال عام"
                                    onClick={() => choose('chat')}
                                >
                                    ×
                                </Button>
                            )}
                        </div>
                    )}
                    <textarea
                        ref={input}
                        dir="auto"
                        aria-label="السؤال"
                        placeholder="اكتب رسالتك…"
                        rows={1}
                        maxLength={2000}
                        value={question}
                        onChange={(e) => questionSet(e.target.value)}
                        onKeyDown={(e) => {
                            if (
                                e.key === 'Enter' &&
                                !e.shiftKey &&
                                !e.nativeEvent.isComposing &&
                                window.matchMedia('(pointer:fine)').matches
                            ) {
                                e.preventDefault()
                                e.currentTarget.form.requestSubmit()
                            }
                        }}
                    />
                    <div className="chat-actions">
                        <Button
                            staticSurface
                            aria-label="بيانات الرسالة"
                            onClick={() => openPanel('fields')}
                        >
                            <Icon name="paperclip" />
                            البيانات{count > 0 && <b>{number(count)}</b>}
                        </Button>
                        {tools.length > 0 && (
                            <Button staticSurface onClick={() => openPanel('tools')}>
                                <Icon name="tools" />
                                الأدوات
                            </Button>
                        )}
                        <Button
                            primary
                            type="submit"
                            aria-label="معاينة المشاركة"
                            title="معاينة المشاركة"
                            disabled={disabled || !question.trim()}
                        >
                            <Icon name="up" />
                        </Button>
                    </div>
                </form>
            </div>
            {panel === 'tools' && (
                <Modal
                    className="chat-modal"
                    title="الأدوات"
                    close={() => setPanel(null)}
                    footer={<Button onClick={() => setPanel(null)}>إغلاق</Button>}
                >
                    <div className="quick-tools">{tools.map(chooseTool)}</div>
                </Modal>
            )}
            {panel === 'fields' && (
                <Modal
                    className="chat-modal"
                    title="بيانات الرسالة"
                    close={() => setPanel(null)}
                    footer={
                        <Button primary onClick={() => setPanel(null)}>
                            تم
                        </Button>
                    }
                >
                    <div className="chat-options">
                        {allowed.map((key) => (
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
                                {labels[key]}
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
                        {dated && (
                            <>
                                <Period value={period} onChange={setPeriod} />
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={compare}
                                        disabled={mode === 'compare'}
                                        onChange={(e) => setCompare(e.target.checked)}
                                    />
                                    مقارنة بفترة أخرى
                                </label>
                                {compare && <Period value={prior} onChange={setBaseline} />}
                            </>
                        )}
                    </div>
                </Modal>
            )}
            {panel === 'fallback' && fallback && (
                <Modal
                    className="chat-modal"
                    title="الملخص المحلي"
                    close={() => setPanel(null)}
                    footer={<Button onClick={() => setPanel(null)}>إغلاق</Button>}
                >
                    <Payload payload={fallback} />
                </Modal>
            )}
            {preview && (
                <Modal
                    className="chat-modal"
                    title="مشاركة الرسالة مع DeepSeek"
                    close={() => !pending && previewSet(null)}
                    footer={
                        <div className="consent-actions">
                            <Button primary disabled={pending} onClick={() => action.run(send)}>
                                {pending ? 'جارٍ الإرسال…' : 'موافقة وإرسال'}
                            </Button>
                            <Button disabled={pending} onClick={() => previewSet(null)}>
                                إلغاء
                            </Button>
                        </div>
                    }
                >
                    <Payload payload={preview.payload} />
                </Modal>
            )}
        </section>,
        document.body,
    )
}

const paths = {
    back: 'M5 12h14m-7-7 7 7-7 7',
    up: 'M12 20V4m-7 7 7-7 7 7',
    down: 'M12 4v16m-7-7 7 7 7-7',
    new: 'M13 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6M9 15l1-4 9-9 3 3-9 9z',
    tools: 'M4 6h7m4 0h5M4 18h3m4 0h9M4 12h11m4 0h1M11 4v4m4 2v4M7 16v4',
    paperclip: 'M20 11 11 20a6 6 0 0 1-8-8l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8',
    spark: 'M10 3c1 6 2 8 8 9-6 1-7 3-8 9-1-6-2-8-8-9 6-1 7-3 8-9ZM19 2v6m-3-3h6',
    copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
    diagonal: 'M18 18 6 6m0 11V6h11',
    activity: 'M2 12h5l3-9 4 18 3-9h5',
    meal: 'M4 3v5a3 3 0 0 0 6 0V3M7 3v18M19 3c-3 2-4 5-4 10h4m0-10v18',
    weekly: 'M4 20v-6m8 6V4m8 16V9',
}
function Icon({ name }) {
    return (
        <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d={paths[name] || paths.spark} />
        </svg>
    )
}
