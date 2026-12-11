import React, { useEffect, useState } from 'react'
import {createRoot} from 'react-dom/client'
import {Auth} from './Auth'
import {Profile} from './Accounts'
import {CoachOverview,Players,Settings} from './Coach'
import {Dashboard} from './Dashboard'
import {Assistant} from './Assistant'
import {Records,RecordForm} from './Records'
import {api,Brand,ErrorText,initialPeriod,useAction} from './ui'
import {GlassTabs} from './glass/glass-tabs'
import {GlassDropdownMenu,GlassDropdownMenuTrigger,GlassDropdownMenuContent,GlassDropdownMenuItem,GlassDropdownMenuSeparator} from './glass/glass-dropdown-menu'
import '../css/app.css'

const playerTabs = {home:'الرئيسية',activity:'النشاط',meal:'الوجبات',assistant:'المساعد',profile:'ملفي'}
const coachTabs = {home:'نظرة عامة',players:'اللاعبون',limits:'حصص المساعد',settings:'إعدادات الموقع'}

function Workspace({initialUser}) {
  const [user,setUser] = useState(initialUser)
  const coach=user.role === 'admin'
  const pages=coach ? coachTabs : playerTabs
  const getTab=() => Object.hasOwn(pages,location.hash.slice(1)) ? location.hash.slice(1) : 'home'
  const [tab,setTab]=useState(getTab)
  const [period,setPeriod]=useState(initialPeriod)
  const [editor,setEditor]=useState(null)
  const [revision,setRevision]=useState(0)
  const logout=useAction()
  useEffect(() => {
    function restore() {setEditor(null);setTab(getTab())}
    window.addEventListener('hashchange',restore)
    return () => window.removeEventListener('hashchange',restore)
  },[pages])
  function navigate(key) {location.hash=key;setTab(key)}
  const edit=(kind,row=null) => setEditor({kind,row})
  const refresh=() => setRevision(r => r+1)
  const shared={period,setPeriod,revision,edit,refresh}
  const options=Object.entries(pages).map(([value,label]) => ({value,label}))
  return <div className="club"><header className="club-header"><div className="club-bar"><Brand/>
    <div className="club-account"><div><strong>{user.name}</strong><small>{coach ? 'المدرب · مدير الموقع' : 'لاعب لدى حسام الباروكي'}</small></div>
    <GlassDropdownMenu><GlassDropdownMenuTrigger>القائمة</GlassDropdownMenuTrigger><GlassDropdownMenuContent>
      {options.map(o => <GlassDropdownMenuItem key={o.value} onSelect={() => navigate(o.value)}>{o.label}</GlassDropdownMenuItem>)}
      <GlassDropdownMenuSeparator/><GlassDropdownMenuItem onSelect={() => logout.run(async () => {await api('logout','POST');location.assign('/')})}>تسجيل الخروج</GlassDropdownMenuItem>
    </GlassDropdownMenuContent></GlassDropdownMenu></div></div></header>
    <div className="club-body"><nav className="club-tabs" aria-label="أقسام اللوحة"><GlassTabs aria-label="أقسام اللوحة" options={options} value={tab} onValueChange={navigate} size="lg"/></nav>
    <ErrorText text={logout.error}/><section key={tab} className="club-page">
    {coach ? (tab === 'home' ? <CoachOverview navigate={navigate}/> : tab === 'settings' ? <Settings/> : <Players limits={tab === 'limits'}/>) :
      tab === 'home' ? <Dashboard {...shared}/> : tab === 'assistant' ? <Assistant {...shared}/> : tab === 'profile' ? <Profile user={user} setUser={setUser}/> : <Records kind={tab} {...shared}/>}
    </section>{editor && <RecordForm {...editor} close={() => setEditor(null)} saved={() => {setEditor(null);refresh()}}/>}</div></div>
}
createRoot(document.getElementById('root')).render(window.gymUser && location.pathname !== '/reset' ? <Workspace initialUser={window.gymUser}/> : <Auth/>)
