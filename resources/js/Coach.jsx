import React, { useState } from 'react'
import { api, Button, ErrorText, Field, GlassSelect, Modal, Pager, number, useAction, useLoad } from './ui'

const states = [{value:'active',label:'نشط'}, {value:'disabled',label:'معطّل'}]

export function CoachOverview({navigate}) {
  const {data,error} = useLoad('coach/overview')
  return <><header className="hero coach-hero"><div><p>حسام الباروكي</p><h1>لوحة المدرب والإدارة</h1></div></header>
    <h2>ملخص الفريق</h2><ErrorText text={error}/>
    {!data && !error && <p role="status">جارٍ تحميل الملخص…</p>}
    {data && <div className="metrics team-metrics">{[['players','إجمالي اللاعبين'],['active','الحسابات النشطة'],['disabled','الحسابات المعطّلة'],['requests_today','طلبات المساعد اليوم']].map(([key,title]) =>
      <section key={key}><h3>{title}</h3><strong>{number(data[key])}</strong></section>)}</div>}
    <div className="coach-destinations"><section className="panel"><h2>فريق اللاعبين</h2><p>الحسابات المسجّلة وحالة العضوية</p><Button onClick={() => navigate('players')}>إدارة اللاعبين</Button></section>
    <section className="panel"><h2>المساعد الذكي</h2><p>الحصة اليومية والاستخدام بتوقيت دمشق</p><Button onClick={() => navigate('limits')}>إدارة الحصص</Button></section></div></>
}

function EditPlayer({player, limits, close, saved}) {
  const action = useAction()
  const [value,setValue] = useState(limits ? String(player.ai_daily_limit) : player.status)
  async function save() {
    await api('accounts/'+player.id,'PUT',limits ? {ai_daily_limit:value} : {status:value})
    saved()
  }
  return <Modal title={player.name} close={close}><form className="stack" onSubmit={e => {e.preventDefault();action.run(save)}}>
    {limits ? <Field label="الحد اليومي للمساعد" value={value} onChange={setValue} type="number" step="1" min="0" required/> :
      <GlassSelect label="حالة الحساب" options={states} value={value} onValueChange={setValue}/>}
    <ErrorText text={action.error}/><div className="actions"><Button primary type="submit" disabled={action.busy}>حفظ التعديل</Button><Button onClick={close}>إلغاء</Button></div>
  </form></Modal>
}

export function Players({limits}) {
  const [search,setSearch] = useState('')
  const [status,setStatus] = useState('all')
  const [page,setPage] = useState(1)
  const [revision,setRevision] = useState(0)
  const [player,setPlayer] = useState(null)
  const query = new URLSearchParams({search,page})
  if (status !== 'all') query.set('status',status)
  const {data,error} = useLoad('accounts?'+query,revision)
  return <><header className="section-head"><h1>{limits ? 'حصص المساعد' : 'قائمة اللاعبين'}</h1></header>
    <section className="panel stack"><div className="player-filters">
      <Field label="بحث بالاسم أو البريد" value={search} onChange={v => {setSearch(v);setPage(1)}}/>
      <GlassSelect label="عرض الحسابات" options={[{value:'all',label:'جميع الحالات'},...states]} value={status} onValueChange={v => {setStatus(v);setPage(1)}}/>
    </div><ErrorText text={error}/>{!data && !error && <p role="status">جارٍ تحميل اللاعبين…</p>}
    {data && <><p className="result-count">عدد اللاعبين · {number(data.total)}</p>{data.data.length === 0 && <p>لا يوجد لاعبون مطابقون.</p>}
      {data.data.map(item => <article className="record player-row" key={item.id}><div><h3>{item.name}</h3><p dir="ltr">{item.email}</p></div>
        {limits ? <div><small>استخدام اليوم / الحد</small><p>{number(item.used_today ?? 0)} / {number(item.ai_daily_limit)}</p></div> :
          <span className={'player-state '+item.status}>{item.status === 'active' ? 'نشط' : 'معطّل'}</span>}
        <Button onClick={() => setPlayer(item)}>{limits ? 'تعديل الحد' : 'تعديل الحالة'}</Button></article>)}
      <Pager data={data} setPage={setPage}/></>}
    </section>{player && <EditPlayer limits={limits} player={player} close={() => setPlayer(null)} saved={() => {setPlayer(null);setRevision(r => r+1)}}/>}</>
}
