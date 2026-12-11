import React from 'react'
import { Button, ErrorText, number, Period, useLoad } from './ui'
export function Dashboard({period,setPeriod,edit,revision}) {
  const {data,error} = useLoad('summary?'+new URLSearchParams(period),revision)
  return <><header className="hero"><div><h1>لوحة المتدرب</h1><div className="actions"><Button onClick={() => edit('activity')}>إضافة نشاط</Button><Button onClick={() => edit('meal')}>إضافة وجبة</Button></div></div></header>
    <div className="section-head"><h2>ملخص الفترة</h2><Period value={period} onChange={setPeriod}/></div>
    <ErrorText text={error}/>{!data && !error && <p role="status">جارٍ تحميل المؤشرات…</p>}
    {data && <><div className="metrics">{[['أيام النشاط',data.activity_days,'يوم'],['الوجبات المسجلة',data.meals,'وجبة'],['السعرات المدخلة',data.calories,'سعرة']].map(([label,value,unit]) => <section key={label}><h3>{label}</h3><div><strong>{value == null ? '—' : number(value)}</strong><small>{value == null ? 'غير متوفرة' : unit}</small></div></section>)}</div>
    <section className="panel trend"><h2>اتجاه السعرات</h2>{data.daily.length ? <div className="bars">{data.daily.map(day => <div className="bar-row" key={day.date}><time>{day.date}</time><div className="track">{day.calories != null && <i style={{width:100*day.calories/Math.max(1,...data.daily.map(d => Number(d.calories)))+'%'}}/>}</div><b>{day.calories == null ? 'غير مدخلة' : number(day.calories)}</b></div>)}</div> : <p>لا توجد وجبات مسجلة خلال الفترة.</p>}</section></>}
  </>
}
