import React, { useEffect, useRef, useState } from 'react'
import { api, Button, ErrorText, Modal, number, Period, presetPeriod, useAction, useLoad } from './ui'
import { GlassTabs } from './glass/glass-tabs'
import { GlassActionButton } from './glass/glass-action-button'
import { GlassPopover, GlassPopoverContent, GlassPopoverTitle, GlassPopoverTrigger, GlassPopoverClose } from './glass/glass-popover'

export const modeNames = {chat:'المحادثة', weekly:'مراجعة أسبوعية', activity:'تحليل النشاط', meal:'مراجعة الوجبات'}
const labels = {goal:'الهدف الرياضي', days:'أيام النشاط', minutes:'مدة النشاط', meals:'عدد الوجبات', calories:'السعرات المدخلة'}
const templates = {
  weekly:['كيف كان أسبوعي وما الذي أستطيع تحسينه؟',['goal','days','minutes','meals','calories']],
  activity:['كيف أوزّع وقت النشاط خلال الأسبوع؟',['days','minutes']],
  meal:['ما الذي يظهر في نمط تسجيل وجباتي؟',['meals','calories']]
}

function Answer({text}) {
  return text.split(/\n+/).filter(Boolean).map((line,i) => {
    const heading = /^#{1,6}\s/.test(line)
    const content = line.replace(/^#{1,6}\s/,'').replace(/^[-*]\s/,'• ').split(/(\*\*[^*]+\*\*)/).map((part,k) => part.startsWith('**') ? <strong key={k}>{part.slice(2,-2)}</strong> : part)
    return heading ? <h3 key={i}>{content}</h3> : <p key={i}>{content}</p>
  })
}

export function Assistant() {
  const {data,error,retry} = useLoad('assistant')
  const [section,sectionSet] = useState('chat')
  const [mode,modeSet] = useState('chat')
  const [fields,fieldsSet] = useState([])
  const [previous,previousSet] = useState(false)
  const [period,periodSet] = useState(() => presetPeriod('week'))
  const [question,questionSet] = useState('')
  const [history,historySet] = useState([])
  const [remaining,remainingSet] = useState(null)
  const [preview,previewSet] = useState(null)
  const [pending,pendingSet] = useState(false)
  const [failure,failureSet] = useState('')
  const [unseen,unseenSet] = useState(false)
  const feed = useRef(null)
  const follow = useRef(true)
  const action = useAction()
  const chat = useRef(null)
  const available = data?.modes || []
  const last = history.at(-1)
  const balance = remaining ?? data?.remaining
  useEffect(() => {
    if (data?.enabled && !data.modes.includes('chat') && !history.length) sectionSet('tools')
  },[data])
  const dated = fields.some(field => field !== 'goal')
  useEffect(() => {
    const viewport = window.visualViewport
    function resize() {
      chat.current?.style.setProperty('--chat-height', Math.max(230,(viewport?.height || innerHeight)-24)+'px')
    }
    resize()
    viewport?.addEventListener('resize',resize)
    return () => viewport?.removeEventListener('resize',resize)
  },[section])
  useEffect(() => {
    if (!feed.current || !history.length) return
    if (follow.current) feed.current.scrollTop = feed.current.scrollHeight
    else unseenSet(true)
  },[history,section])
  function choose(key) {
    modeSet(key)
    sectionSet('chat')
    questionSet(templates[key]?.[0] || '')
    fieldsSet(templates[key]?.[1] || [])
    previousSet(false)
    failureSet('')
    if (key === 'weekly') periodSet(presetPeriod('week'))
  }
  async function review() {
    failureSet('')
    const body = {mode,question:question.trim(),fields,...(dated ? period : {}),...(previous && last ? {previous:{question:last.question,answer:last.answer}} : {})}
    const result = await api('assistant/preview','POST',body)
    previewSet({...result,body})
  }
  async function send() {
    pendingSet(true)
    try {
      const result = await api('assistant/answer','POST',{...preview.body,ticket:preview.ticket,consent:true})
      historySet(items => [...items,{question:preview.body.question,answer:result.answer,fields:[...fields],mode}])
      remainingSet(result.remaining)
      questionSet('')
      fieldsSet([])
      previousSet(false)
      if (available.includes('chat')) modeSet('chat')
    } catch (e) {
      failureSet(e.message)
      try { remainingSet((await api('assistant')).remaining) } catch {}
      throw e
    } finally {pendingSet(false);previewSet(null)}
  }
  return <><header className="section-head"><h1>المساعد الذكي</h1>{data && <span className="quota">رصيد اليوم · {number(balance)}</span>}</header>
    <GlassTabs aria-label="أقسام المساعد" value={section} onValueChange={sectionSet} options={[{value:'chat',label:'المحادثة'},{value:'tools',label:'الأدوات'}]}/>
    <ErrorText text={error} retry={retry}/>{data?.enabled === false && <p role="status">المساعد متوقف مؤقتاً.</p>}
    {balance === 0 && <p role="status">يتجدد الرصيد عند منتصف الليل بتوقيت دمشق.</p>}
    {section === 'tools' ? <div className="tool-grid">{Object.entries(templates).filter(([key]) => available.includes(key)).map(([key,[prompt]]) => <article className="panel stack" key={key}><h2>{modeNames[key]}</h2><p>{prompt}</p><Button disabled={!data?.enabled} onClick={() => choose(key)}>فتح الأداة</Button></article>)}{available.every(key => key === 'chat') && <p>لا تتوفر أدوات حالياً.</p>}</div> :
    <section className="chat-shell" ref={chat}><header className="chat-title"><strong>{modeNames[mode]}</strong>{mode !== 'chat' && available.includes('chat') && <Button size="sm" onClick={() => choose('chat')}>سؤال عام</Button>}</header>
    <div className="chat-feed" role="log" aria-label="الرسائل" ref={feed} onScroll={e => {const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight < 60;if(follow.current) unseenSet(false)}}>
    {!history.length && <div className="chat-empty"><h2>ما سؤالك اليوم؟</h2><p>اسأل عن نشاطك أو وجباتك، واختر البيانات التي تريد مشاركتها.</p></div>}
    {history.map((item,i) => <React.Fragment key={i}><article className="bubble outgoing"><small>أنت · {item.fields.map(key=>labels[key]).join('، ') || 'دون سجلات'}</small><p>{item.question}</p></article><article className="bubble incoming"><small>DeepSeek · {modeNames[item.mode]}</small><Answer text={item.answer}/></article></React.Fragment>)}</div>
    {pending && <p role="status">جارٍ انتظار رد المساعد…</p>}{unseen && <Button size="sm" onClick={() => {feed.current.scrollTop=feed.current.scrollHeight}}>الرد الأخير</Button>}
    <form className="composer" onSubmit={e=>{e.preventDefault();action.run(review)}}>
    <div className="attachment-row"><GlassPopover><GlassPopoverTrigger>بيانات الرسالة</GlassPopoverTrigger><GlassPopoverContent over="edge" side="top" className="attachments"><GlassPopoverTitle>البيانات المشاركة</GlassPopoverTitle>
    {Object.entries(labels).map(([key,label]) => <label key={key}><input type="checkbox" checked={fields.includes(key)} onChange={e => fieldsSet(e.target.checked ? [...fields,key] : fields.filter(f=>f!==key))}/>{label}</label>)}
    {last && <label><input type="checkbox" checked={previous} onChange={e=>previousSet(e.target.checked)}/>السؤال والرد السابقان</label>}
    <GlassPopoverClose>تم</GlassPopoverClose></GlassPopoverContent></GlassPopover>
    <small>{[...fields.map(f=>labels[f]),...(previous?['التبادل السابق']:[])].join('، ') || 'سؤال عام دون سجلات'}</small></div>
    {dated && <Period value={period} onChange={periodSet}/>}
    <textarea aria-label="السؤال" placeholder="اكتب رسالتك…" rows="2" maxLength={2000} value={question} onChange={e=>questionSet(e.target.value)}/>
    <div className="actions"><Button primary type="submit" disabled={!data?.enabled || !available.includes(mode) || !balance || action.busy || !question.trim()}>معاينة المشاركة</Button></div>
    <ErrorText text={action.error || failure}/></form></section>}
    {preview && <Modal title="مشاركة الرسالة مع DeepSeek" close={() => !pending && previewSet(null)}><dl>{Object.entries(preview.payload).map(([key,value]) => <div key={key}><dt>{key}</dt><dd>{value ?? 'غير محدد'}</dd></div>)}</dl><GlassActionButton pendingLabel="جارٍ الإرسال" successLabel="تم الإرسال" errorLabel="إعادة المحاولة" onAction={send} onActionError={()=>{}}>موافقة وإرسال</GlassActionButton></Modal>}</>
}
