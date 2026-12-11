import React, { useState } from 'react'
import {createRoot} from 'react-dom/client'
import {Auth} from './Auth'
import {Accounts,Profile} from './Accounts'
import {Dashboard} from './Dashboard'
import {Assistant} from './Assistant'
import {Records,RecordForm} from './Records'
import {api,Brand,Button,ErrorText,initialPeriod,useAction} from './ui'
import '../css/app.css'

const tabs = {home:'لوحة المتدرب',activity:'سجل النشاط',meal:'سجل الوجبات',assistant:'المساعد الذكي',profile:'الملف الشخصي'}
function App() {
  const [user,setUser] = useState(window.gymUser)
  const [tab,setTab] = useState('home')
  const [period,setPeriod] = useState(initialPeriod)
  const [editor,setEditor] = useState(null)
  const [revision,setRevision] = useState(0)
  const logout=useAction()
  if (!user || location.pathname === '/reset') return <Auth/>
  const admin=user.role === 'admin'
  const edit=(kind,row=null) => setEditor({kind,row})
  const refresh=() => setRevision(r => r+1)
  const shared={period,setPeriod,revision,edit,refresh}
  return <div className="workspace"><aside className="sidebar"><Brand/><nav aria-label="القائمة الرئيسية">{Object.entries(admin ? {accounts:'إدارة الحسابات'} : tabs).map(([key,title]) => <Button key={key} primary={tab === key || admin} onClick={() => setTab(key)}>{title}</Button>)}</nav><div className="identity"><strong>{user.name}</strong><Button size="sm" onClick={() => logout.run(async () => {await api('logout','POST');location.assign('/')})}>تسجيل الخروج</Button><ErrorText text={logout.error}/></div></aside><section className="content">
    {admin ? <Accounts/> : tab === 'home' ? <Dashboard {...shared}/> : tab === 'assistant' ? <Assistant {...shared}/> : tab === 'profile' ? <Profile user={user} setUser={setUser}/> : <Records key={tab} kind={tab} {...shared}/>}
    {editor && <RecordForm {...editor} close={() => setEditor(null)} saved={() => {setEditor(null);refresh()}}/>}
  </section></div>
}
createRoot(document.getElementById('root')).render(<App/>)
