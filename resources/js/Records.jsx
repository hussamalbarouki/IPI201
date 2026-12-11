import React, { useState } from 'react'
import { api, Button, Day, ErrorText, Field, Modal, number, Pager, Period, today, useAction, useLoad } from './ui'
export const names = { activity:'نشاط', meal:'وجبة' }
export function RecordForm({ kind, row, close, saved }) {
  const date = kind + '_date'
  const value = kind === 'activity' ? 'duration_minutes' : 'calories'
  const [form,set] = useState(row || { [date]:today, name:'', [value]:'', note:'' })
  const action = useAction()
  const update = key => v => set(d => ({...d,[key]:v}))
  async function save() {
    await api('logs/'+kind+(row ? '/'+row.id : ''), row ? 'PUT' : 'POST', {...form, [value]: form[value] === '' ? null : form[value]})
    saved()
  }
  return <Modal title={(row ? 'تعديل ' : 'إضافة ') + names[kind]} close={close}><form className="stack" onSubmit={e => { e.preventDefault(); action.run(save) }}>
    <Field label={kind === 'activity' ? 'اسم النشاط' : 'اسم الوجبة'} required maxLength={120} value={form.name} onChange={update('name')}/>
    <details className="record-date"><summary>التاريخ <bdi>{form[date]}</bdi></summary>
      <Day label="تحديد التاريخ" value={form[date]} onChange={update(date)}/>
    </details>
    <Field label={kind === 'activity' ? 'المدة بالدقائق' : 'السعرات الحرارية (اختياري)'} type="number" step="1" min={kind === 'activity' ? 1 : 0} required={kind === 'activity'} value={form[value]} onChange={update(value)}/>
    <Field label="ملاحظة (اختياري)" value={form.note} onChange={update('note')}/>
    <ErrorText text={action.error}/><div className="actions"><Button primary type="submit" disabled={action.busy}>حفظ</Button><Button onClick={close}>إلغاء</Button></div>
  </form></Modal>
}
export function Records({kind, period, setPeriod, revision, refresh, edit}) {
  const [page,setPage] = useState(1)
  const [remove,setRemove] = useState(null)
  const action = useAction()
  const {data,error} = useLoad('logs/'+kind+'?'+new URLSearchParams({...period,page}),revision)
  return <><header className="section-head"><h1>{kind === 'activity' ? 'سجل النشاط' : 'سجل الوجبات'}</h1><Button primary onClick={() => edit(kind)}>إضافة {names[kind]}</Button></header>
    <Period value={period} onChange={v => {setPage(1); setPeriod(v)}}/><ErrorText text={error}/>
    {!data && !error && <p role="status">جارٍ تحميل السجل…</p>}
    {data && <section className="panel">{data.data.length === 0 ? <p>لا توجد سجلات في هذه الفترة.</p> : data.data.map(row => <article className="record" key={row.id}><div><small dir="ltr">{row[kind+'_date']}</small><h3>{row.name}</h3>{row.note && <p>{row.note}</p>}</div><strong>{kind === 'activity' ? number(row.duration_minutes)+' د' : row.calories == null ? 'السعرات غير مدخلة' : number(row.calories)+' سعرة'}</strong><div className="actions"><Button size="sm" onClick={() => edit(kind,row)}>تعديل</Button><Button size="sm" onClick={() => setRemove(row)}>حذف</Button></div></article>)}<Pager data={data} setPage={setPage}/></section>}
    {remove && <Modal title="حذف السجل" close={() => setRemove(null)}><p>هل تريد حذف «{remove.name}»؟</p><ErrorText text={action.error}/><div className="actions"><Button disabled={action.busy} primary onClick={() => action.run(async () => {await api('logs/'+kind+'/'+remove.id,'DELETE'); setRemove(null); setPage(1); refresh()})}>تأكيد الحذف</Button><Button onClick={() => setRemove(null)}>إلغاء</Button></div></Modal>}
  </>
}
