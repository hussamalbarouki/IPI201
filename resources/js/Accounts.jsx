import React, { useState } from 'react'
import { api, Button, ErrorText, Field, GlassSelect, Modal, Pager, number, useAction, useLoad } from './ui'
export function Profile({user,setUser}) {
  const [goal,setGoal] = useState(user.goal)
  const [saved,setSaved] = useState(false)
  const action=useAction()
  return <><h1>الملف الشخصي</h1><section className="panel stack"><h2>{user.name}</h2><p dir="ltr">{user.email}</p><GlassSelect label="الهدف الرياضي" placeholder="اختيار الهدف" value={goal} onValueChange={v => {setGoal(v);setSaved(false)}} options={['تحسين اللياقة','بناء العضلات','خفض الوزن'].map(value => ({value,label:value}))}/><Button primary disabled={action.busy} onClick={() => action.run(async () => {setUser(await api('goal','PUT',{goal}));setSaved(true)})}>حفظ الهدف</Button>{saved && <p role="status">تم حفظ الهدف.</p>}<ErrorText text={action.error}/></section></>
}
export function Accounts() {
  const [search,setSearch] = useState('')
  const [page,setPage] = useState(1)
  const [revision,setRevision] = useState(0)
  const [row,setRow] = useState(null)
  const action=useAction()
  const {data,error}=useLoad('accounts?'+new URLSearchParams({search,page}),revision)
  return <><h1>إدارة الحسابات</h1><section className="panel stack"><Field label="البحث بالاسم أو البريد" value={search} onChange={v => {setSearch(v);setPage(1)}}/><ErrorText text={error}/>{data && <>{data.data.length === 0 && <p>لا توجد حسابات مطابقة.</p>}{data.data.map(item => <article className="record" key={item.id}><div><h3>{item.name}</h3><p dir="ltr">{item.email}</p></div><span>{item.status === 'active' ? 'نشط' : 'معطّل'}</span><small>الحد اليومي {number(item.ai_daily_limit)}</small><Button onClick={() => setRow(item)}>إدارة</Button></article>)}<Pager data={data} setPage={setPage}/></>}</section>
    {row && <Modal title={row.name} close={() => setRow(null)}><form className="stack" onSubmit={e => {e.preventDefault(); action.run(async () => {await api('accounts/'+row.id,'PUT',{status:row.status,ai_daily_limit:row.ai_daily_limit});setRow(null);setRevision(r => r+1)})}}>
      <GlassSelect label="حالة الحساب" options={[{value:'active',label:'نشط'},{value:'disabled',label:'معطّل'}]} value={row.status} onValueChange={status => setRow({...row,status})}/>
      <Field label="الحد اليومي للمساعد" value={row.ai_daily_limit} onChange={v => setRow({...row,ai_daily_limit:v})} type="number" step="1" min="0" required/>
      <ErrorText text={action.error}/><div className="actions"><Button primary type="submit" disabled={action.busy}>حفظ</Button><Button onClick={() => setRow(null)}>إلغاء</Button></div></form></Modal>}</>
}
