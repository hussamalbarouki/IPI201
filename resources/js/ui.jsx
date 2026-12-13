import React, { useEffect, useId, useRef, useState } from 'react'
import { GlassButton } from './glass/glass-button'
import { GlassInput } from './glass/glass-input'
import { GlassDateReel } from './glass/glass-date-reel'
import { GlassDialog, GlassDialogContent, GlassDialogTitle } from './glass/glass-dialog'

export { GlassSelect } from './glass/glass-select'
export const number = (value) => new Intl.NumberFormat('ar-SY').format(value)
const damascusDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Damascus' })
export const today = () => damascusDate.format(new Date())
export function presetPeriod(preset = 'month') {
    const to = today()
    if (preset === 'today') return { from: to, to }
    if (preset === 'yesterday') {
        const date = new Date(Date.parse(to) - 86400000).toISOString().slice(0, 10)
        return { from: date, to: date }
    }
    if (preset === 'week' || preset === 'quarter') {
        const start = new Date(to + 'T12:00:00Z')
        start.setUTCDate(start.getUTCDate() - (preset === 'week' ? 6 : 89))
        return { from: start.toISOString().slice(0, 10), to }
    }
    return { from: to.slice(0, 8) + '01', to }
}

export async function api(path, method = 'GET', body, signal) {
    const token = document.cookie
        .split('; ')
        .find((part) => part.startsWith('XSRF-TOKEN='))
        ?.slice(11)
    const response = await fetch('/api/' + path, {
        method,
        signal,
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': decodeURIComponent(token || ''),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: 'no-store',
    })
    if (response.status === 401 || response.status === 419) {
        location.assign('/')
        throw new Error('انتهت الجلسة.')
    }
    if (response.status === 204) return response.headers.get('X-Record-Id')
    const result = await response.json().catch(() => ({}))
    if (!response.ok) {
        const message = Object.values(result.errors || {}).flat()[0] || result.message
        const error = new Error(
            message && /[ء-ي]/.test(message) ? message : 'تعذّر إتمام العملية. حاول مجدداً.',
        )
        error.status = response.status
        error.fields = result.errors || {}
        throw error
    }
    return result
}

export function useLoad(path, revision = 0) {
    const [state, set] = useState({})
    const [attempt, setAttempt] = useState(0)
    useEffect(() => {
        const controller = new AbortController()
        let current = true
        set({})
        api(path, 'GET', undefined, controller.signal)
            .then((data) => current && set({ data }))
            .catch((error) => current && set({ error: 'تعذّر تحميل البيانات. حاول مجدداً.' }))
        return () => {
            current = false
            controller.abort()
        }
    }, [path, revision, attempt])
    return { ...state, retry: () => setAttempt((n) => n + 1) }
}

export function useAction() {
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [fields, setFields] = useState({})
    const locked = useRef(false)
    async function run(work) {
        if (locked.current) return
        locked.current = true
        setBusy(true)
        setError('')
        setFields({})
        try {
            await work()
        } catch (e) {
            setFields(e.fields || {})
            setError(e instanceof TypeError ? 'تعذّر الاتصال. تحقق من الشبكة وحاول مجدداً.' : e.message)
        } finally {
            locked.current = false
            setBusy(false)
        }
    }
    return { busy, error, fields, run }
}

export function Button({ primary, children, ...props }) {
    return (
        <GlassButton
            type="button"
            material={primary ? 'tinted' : 'clear'}
            className={primary ? 'bg-[#302821] text-white' : ''}
            {...props}
        >
            <span>{children}</span>
        </GlassButton>
    )
}
export function Field({ label, value, onChange, error, multiline, ...props }) {
    const id = useId()
    const common = {
        ...props,
        value: value ?? '',
        'aria-label': label,
        'aria-invalid': Boolean(error),
        'aria-describedby': error ? id : undefined,
    }
    return (
        <label className="field">
            <span>{label}</span>
            {multiline ? (
                <textarea {...common} rows={3} onChange={(event) => onChange(event.target.value)} />
            ) : (
                <GlassInput {...common} size="lg" clearable={false} onValueChange={onChange} />
            )}
            {error && (
                <span id={id} className="error">
                    {error[0]}
                </span>
            )}
        </label>
    )
}
export function Day({ label, value, onChange }) {
    return (
        <div className="field">
            <span>{label}</span>
            <GlassDateReel
                mode="date"
                locale="ar-SY-u-ca-gregory"
                aria-label={label}
                value={value}
                onValueChange={onChange}
            />
        </div>
    )
}
export function Period({ value, onChange }) {
    const [draft, setDraft] = useState(value)
    const [invalid, setInvalid] = useState(false)
    const [custom, setCustom] = useState(false)
    const panel = useRef(null)
    function apply(next) {
        if (!next.from || !next.to || next.from > next.to) {
            setInvalid(true)
            return
        }
        onChange(next)
        panel.current.open = false
    }
    return (
        <details
            className="period"
            ref={panel}
            onToggle={(e) => {
                if (e.currentTarget.open) {
                    setDraft(value)
                    setCustom(false)
                    setInvalid(false)
                }
            }}
        >
            <summary>
                الفترة{' '}
                <bdi>
                    {value.from} — {value.to}
                </bdi>
            </summary>
            <section className="period-body">
                <div className="actions">
                    {[
                        ['today', 'اليوم'],
                        ['yesterday', 'أمس'],
                        ['week', 'آخر 7 أيام'],
                        ['month', 'هذا الشهر'],
                        ['quarter', 'آخر ٩٠ يوماً'],
                    ].map(([key, title]) => (
                        <Button key={key} size="sm" onClick={() => apply(presetPeriod(key))}>
                            {title}
                        </Button>
                    ))}
                    <Button size="sm" onClick={() => setCustom(true)}>
                        فترة مخصصة
                    </Button>
                </div>
                {custom && (
                    <>
                        {['from', 'to'].map((key, i) => (
                            <Day
                                key={key}
                                label={i ? 'إلى تاريخ' : 'من تاريخ'}
                                value={draft[key]}
                                onChange={(v) => setDraft((d) => ({ ...d, [key]: v }))}
                            />
                        ))}
                        <Button onClick={() => apply(draft)}>تطبيق الفترة</Button>
                    </>
                )}
                <ErrorText text={invalid && 'تحقق من تاريخ بداية الفترة ونهايتها.'} />
            </section>
        </details>
    )
}
export function ErrorText({ text, retry }) {
    return text ? (
        <div className="error" role="alert">
            {text}
            {retry && (
                <Button size="sm" onClick={retry}>
                    إعادة المحاولة
                </Button>
            )}
        </div>
    ) : null
}
export function Modal({ title, children, close, footer, className = '' }) {
    return (
        <GlassDialog
            open
            onOpenChange={(open) => {
                if (!open) close()
            }}
        >
            <GlassDialogContent className={('gym-dialog ' + className).trim()}>
                <GlassDialogTitle>{title}</GlassDialogTitle>
                <div className="dialog-scroll">{children}</div>
                {footer}
            </GlassDialogContent>
        </GlassDialog>
    )
}
export function Pager({ data, setPage }) {
    return (
        data.last_page > 1 && (
            <div className="actions">
                <Button
                    disabled={data.current_page === 1}
                    onClick={() => setPage(data.current_page - 1)}
                >
                    السابق
                </Button>
                <span>
                    {number(data.current_page)} / {number(data.last_page)}
                </span>
                <Button
                    disabled={data.current_page === data.last_page}
                    onClick={() => setPage(data.current_page + 1)}
                >
                    التالي
                </Button>
            </div>
        )
    )
}
export function Brand() {
    return (
        <img
            className="gym-logo"
            src="/media/hussam-gym-logo.jpg"
            alt="Hussam Gym"
            width="592"
            height="436"
        />
    )
}

export function previousPeriod({ from, to }) {
    const first = Date.parse(from)
    return {
        from: new Date(first - (Date.parse(to) - first) - 86400000).toISOString().slice(0, 10),
        to: new Date(first - 86400000).toISOString().slice(0, 10),
    }
}
