import React, { useEffect, useRef, useState } from 'react'
import { GlassButton } from './glass/glass-button'
import { GlassInput } from './glass/glass-input'
import { GlassDateReel } from './glass/glass-date-reel'
import { GlassDialog, GlassDialogContent, GlassDialogTitle } from './glass/glass-dialog'

export { GlassSelect } from './glass/glass-select'
export const number = value => new Intl.NumberFormat('ar-SY').format(value)
export const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Damascus' }).format(new Date())
export const initialPeriod = { from: today.slice(0, 8) + '01', to: today }

export async function api(path, method = 'GET', body) {
  const token = document.cookie.split('; ').find(part => part.startsWith('XSRF-TOKEN='))?.slice(11)
  const response = await fetch('/api/' + path, {
    method,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(token || '') },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store'
  })
  if (response.status === 401 || response.status === 419) {
    location.assign('/')
    throw new Error('انتهت الجلسة.')
  }
  if (response.status === 204) return null
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = Object.values(result.errors || {}).flat()[0] || result.message
    throw new Error(message && /[ء-ي]/.test(message) ? message : 'تعذّر إتمام العملية. حاول مجدداً.')
  }
  return result
}

export function useLoad(path, revision = 0) {
  const [state, set] = useState({})
  useEffect(() => {
    let current = true
    set({})
    api(path).then(data => current && set({ data })).catch(error => current && set({ error: error.message }))
    return () => { current = false }
  }, [path, revision])
  return state
}

export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const locked = useRef(false)
  async function run(work) {
    if (locked.current) return
    locked.current = true
    setBusy(true)
    setError('')
    try { await work() } catch (e) { setError(e.message) }
    finally { locked.current = false; setBusy(false) }
  }
  return { busy, error, run }
}

export function Button({ primary, children, ...props }) {
  return <GlassButton type="button" material={primary ? 'tinted' : 'clear'} className={primary ? 'bg-[#253e31] text-white' : ''} {...props}><span>{children}</span></GlassButton>
}
export function Field({ label, value, onChange, ...props }) {
  return <label className="field"><span>{label}</span><GlassInput aria-label={label} size="lg" clearable={false} value={value ?? ''} onValueChange={onChange} {...props}/></label>
}
export function Day({ label, value, onChange }) {
  return <div className="field"><span>{label}</span><GlassDateReel mode="date" locale="ar-SY-u-ca-gregory" aria-label={label} value={value} onValueChange={onChange}/></div>
}
export function Period({ value, onChange }) {
  const [draft, setDraft] = useState(value)
  const [invalid, setInvalid] = useState(false)
  return <details className="period"><summary>الفترة <bdi>{value.from} — {value.to}</bdi></summary><section className="period-body">
    {['from','to'].map((key,i) => <Day key={key} label={i ? 'إلى تاريخ' : 'من تاريخ'} value={draft[key]} onChange={v => setDraft(d => ({...d, [key]:v}))}/>)}
    <Button onClick={e => { if (!draft.from || !draft.to || draft.from > draft.to) return setInvalid(true); setInvalid(false); onChange(draft); e.currentTarget.closest('details').open = false }}>تطبيق الفترة</Button>
    <ErrorText text={invalid && 'تاريخ النهاية يسبق تاريخ البداية.'}/>
  </section></details>
}
export function ErrorText({ text }) { return text ? <p className="error" role="alert">{text}</p> : null }
export function Modal({ title, children, close }) {
  return <GlassDialog open onOpenChange={open => { if (!open) close() }}><GlassDialogContent className="gym-dialog"><GlassDialogTitle>{title}</GlassDialogTitle><div className="dialog-scroll">{children}</div></GlassDialogContent></GlassDialog>
}
export function Pager({ data, setPage }) {
  return data.last_page > 1 && <div className="actions"><Button disabled={data.current_page === 1} onClick={() => setPage(data.current_page-1)}>السابق</Button><span>{number(data.current_page)} / {number(data.last_page)}</span><Button disabled={data.current_page === data.last_page} onClick={() => setPage(data.current_page+1)}>التالي</Button></div>
}
export function Brand() { return <img className="gym-logo" src="/media/hussam-gym-logo.jpg" alt="Hussam Gym" width="592" height="436"/> }
