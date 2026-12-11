import React from 'react'
import { Button, ErrorText, number, Period, useLoad } from './ui'
export function Dashboard({period,setPeriod,edit,revision,user,navigate}) {
  const {data,error,retry} = useLoad('summary?'+new URLSearchParams(period),revision)
  const peak = data?.daily.reduce((max,day) => Math.max(max,Number(day.calories)),1) ?? 1
  return <><header className="hero"><div><h1>لوحة اللاعب</h1><p className="player-goal">{user.name} · {user.goal || <Button size="sm" onClick={() => navigate('profile')}>تحديد هدفي</Button>}</p><div className="actions"><Button onClick={() => edit('activity')}>إضافة نشاط</Button><Button onClick={() => edit('meal')}>إضافة وجبة</Button></div></div></header>
    <div className="section-head"><h2>ملخص الفترة</h2><Period value={period} onChange={setPeriod}/></div>
    <ErrorText text={error} retry={retry}/>{!data && !error && <p role="status">جارٍ تحميل المؤشرات…</p>}
    {data && <><div className="metrics">{[['أيام النشاط',data.activity_days,'يوم'],['الوجبات المسجلة',data.meals,'وجبة'],['السعرات المدخلة',data.calories,'سعرة']].map(([label,value,unit]) => <section key={label}><h3>{label}</h3><div><strong>{value == null ? '—' : number(value)}</strong><small>{value == null ? 'غير متوفرة' : unit}</small></div></section>)}</div>
    <section className="panel trend"><h2>اتجاه السعرات</h2>{data.daily.length ? <div className="bars">{data.daily.map(day => <div className="bar-row" key={day.date}><time>{day.date}</time><div className="track">{day.calories != null && <i style={{width:100*day.calories/peak+'%'}}/>}</div><b>{day.calories == null ? 'غير مدخلة' : number(day.calories)}</b></div>)}</div> : <p>لا توجد وجبات مسجلة خلال الفترة.</p>}</section></>}
  </>
}
