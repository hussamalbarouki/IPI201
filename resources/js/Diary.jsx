import React, { useState } from 'react'
import { api, Button, ErrorText, GlassSelect, Modal, Pager, Period, number, presetPeriod, useAction, useLoad } from './ui'
import { GlassAccordion, GlassAccordionItem, GlassAccordionTrigger, GlassAccordionContent } from './glass/glass-accordion'

const scopes = {both:'النشاط والوجبات',activity:'النشاط',meal:'الوجبات'}
export function Disclosure({title,children}) {
  return <GlassAccordion variant="tiles"><GlassAccordionItem value="details"><GlassAccordionTrigger>{title}</GlassAccordionTrigger><GlassAccordionContent>{children}</GlassAccordionContent></GlassAccordionItem></GlassAccordion>
}
export function PlayerGrant() {
  const {data,error,retry} = useLoad('diary-grant')
  const [period,setPeriod] = useState(()=>presetPeriod('week'))
  const [scope,setScope] = useState('activity')
  const [confirm,setConfirm] = useState(false)
  const action = useAction()
  const grant = data?.grant
  return <section className="panel stack"><h2>تفويض المدرب</h2><ErrorText text={error} retry={retry}/>
    {data && <>{grant ? <p>التفويض الحالي · {scopes[grant.scope]} · <bdi>{grant.from_date} — {grant.to_date}</bdi></p> : <p>يومياتك خاصة.</p>}
    <GlassSelect label="السجلات المتاحة للمدرب" options={Object.entries(scopes).map(([value,label])=>({value,label}))} value={scope} onValueChange={setScope}/><Period value={period} onChange={setPeriod}/>
    <div className="actions"><Button onClick={()=>setConfirm(true)}>{grant ? 'تغيير التفويض' : 'منح تفويض'}</Button>{grant && <Button disabled={action.busy} onClick={()=>action.run(async()=>{await api('diary-grant','DELETE');retry()})}>سحب التفويض</Button>}</div></>}
    <ErrorText text={action.error}/>{confirm && <Modal title="تفويض قراءة اليوميات" close={()=>setConfirm(false)}><p>أسمح للمدرب حسام الباروكي بقراءة سجلات {scopes[scope]} التفصيلية، بما فيها الملاحظات، للفترة <bdi>{period.from} — {period.to}</bdi>. يمكنني سحب التفويض من ملفي.</p><div className="actions"><Button primary disabled={action.busy} onClick={()=>action.run(async()=>{await api('diary-grant','PUT',{scope,...period,consent:true});setConfirm(false);retry()})}>أوافق على التفويض</Button><Button onClick={()=>setConfirm(false)}>إلغاء</Button></div></Modal>}</section>
}

function DiaryRows({grant,kind}) {
  const [page,setPage] = useState(1)
  const {data,error,retry} = useLoad('coach/grants/'+grant.user_id+'/'+kind+'?page='+page)
  return <><ErrorText text={error} retry={retry}/>{data && <>{!data.total && <p>لا توجد سجلات في الفترة.</p>}{data.data.map(row=><article className="record" key={row.id}><div><small>{row[kind+'_date']}</small><h3>{row.name}</h3><p>{kind==='activity' ? number(row.duration_minutes)+' دقيقة' : row.calories == null ? 'السعرات غير مدخلة' : number(row.calories)+' سعرة'}</p>{row.note && <p className="record-note">{row.note}</p>}</div></article>)}<Pager data={data} setPage={setPage}/></>}</>
}

export function Grants() {
  const [page,setPage] = useState(1)
  const {data,error,retry} = useLoad('coach/grants?page='+page)
  const [opened,setOpened] = useState(null)
  return <><h1>تفويضات اليوميات</h1><section className="panel stack"><ErrorText text={error} retry={retry}/>
    {data && <>{!data.total && <p>لا توجد تفويضات من اللاعبين.</p>}{data.data.map(grant=><article className="record" key={grant.user_id}><div><h2>{grant.name}</h2><p>{scopes[grant.scope]} · <bdi>{grant.from_date} — {grant.to_date}</bdi></p></div>
    {['activity','meal'].filter(k=>grant.scope==='both'||grant.scope===k).map(kind=><Button key={kind} onClick={()=>setOpened({grant,kind})}>{scopes[kind]}</Button>)}</article>)}<Pager data={data} setPage={setPage}/></>}</section>
    {opened && <Modal title={opened.grant.name+' · '+scopes[opened.kind]} close={()=>{setOpened(null);retry()}}><DiaryRows {...opened}/></Modal>}</>
}
