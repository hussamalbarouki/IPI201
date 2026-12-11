import React, { useState } from 'react'
import { api, Button, ErrorText, Field, GlassSelect, Modal, number, Period, useAction, useLoad } from './ui'
export function Assistant({period,setPeriod}) {
  const [revision,setRevision] = useState(0)
  const {data,error,retry} = useLoad('assistant',revision)
  const [question,setQuestion] = useState('')
  const [scope,setScope] = useState('both')
  const [preview,setPreview] = useState(null)
  const [answer,setAnswer] = useState('')
  const action = useAction()
  async function send() {
    try {
      const result = await api('assistant/answer','POST',{...period,scope,question,ticket:preview.ticket,consent:true})
      setAnswer(result.answer)
    } finally {setPreview(null); setRevision(r => r+1)}
  }
  return <><h1>المساعد الذكي</h1><section className="panel stack">
    {data && <p className="balance">الطلبات المتبقية اليوم <strong>{number(data.remaining)}</strong></p>}
    {data?.enabled === false && <p>المساعد متوقف مؤقتاً.</p>}
    {data?.remaining === 0 && <p>يتجدد الرصيد عند منتصف الليل بتوقيت دمشق.</p>}

    <form className="stack" onSubmit={e => {e.preventDefault(); action.run(async () => {setAnswer(''); setPreview(await api('assistant/preview','POST',{...period,scope,question}))})}}>
      <Field error={action.fields.question} label="السؤال" required value={question} maxLength={2000} onChange={setQuestion}/>
      <Period value={period} onChange={setPeriod}/>
      <GlassSelect label="الملخص المشارك" value={scope} onValueChange={setScope} options={[{value:'both',label:'النشاط والوجبات'},{value:'activity',label:'النشاط فقط'},{value:'meal',label:'الوجبات فقط'}]}/>
      <Button primary type="submit" disabled={!data?.enabled || !data?.remaining || action.busy}>معاينة المشاركة</Button>
    </form><ErrorText text={error} retry={retry}/><ErrorText text={action.error}/>
    {answer && <section aria-live="polite"><h2>رد المساعد</h2><p className="answer">{answer}</p></section>}
    </section>{preview && <Modal title="مشاركة الملخص مع DeepSeek" close={() => !action.busy && setPreview(null)}><dl>{Object.entries(preview.payload).map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value ?? 'غير محدد'}</dd></div>)}</dl><p>الطلبات المتبقية اليوم: {number(preview.remaining)}</p><div className="actions"><Button primary disabled={action.busy} onClick={() => action.run(send)}>موافقة وإرسال</Button><Button disabled={action.busy} onClick={() => setPreview(null)}>إلغاء</Button></div></Modal>}</>
}
