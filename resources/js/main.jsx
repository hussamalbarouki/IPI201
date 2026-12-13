import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Auth } from './Auth'
import { Profile } from './Accounts'
import { CoachOverview, Players, Settings } from './Coach'
import { Grants, PlayerGrant } from './Diary'
import { Follow } from './Follow'
import { Dashboard } from './Dashboard'
import { Assistant } from './Assistant'
import { Records, RecordForm } from './Records'
import { api, Brand, Button, ErrorText, presetPeriod, useAction } from './ui'
import { GlassTabs } from './glass/glass-tabs'
import {
    GlassDropdownMenu,
    GlassDropdownMenuTrigger,
    GlassDropdownMenuContent,
    GlassDropdownMenuItem,
    GlassDropdownMenuSeparator,
} from './glass/glass-dropdown-menu'
import '../css/app.css'

const playerTabs = {
    home: 'الرئيسية',
    activity: 'النشاط',
    meal: 'الوجبات',
    assistant: 'المساعد',
    profile: 'ملفي',
}
const coachTabs = {
    home: 'نظرة عامة',
    players: 'اللاعبون',
    follow: 'المتابعة',
    grants: 'التفويضات',
    limits: 'أدوات المساعد',
    settings: 'إعدادات الموقع',
}

function Workspace({ initialUser }) {
    const [user, setUser] = useState(initialUser)
    const coach = user.role === 'admin'
    const pages = coach ? coachTabs : playerTabs
    const getTab = () => (Object.hasOwn(pages, location.hash.slice(1)) ? location.hash.slice(1) : 'home')
    const [tab, setTab] = useState(getTab)
    const [period, setPeriod] = useState(presetPeriod)
    const [receipt, setReceipt] = useState(null)
    const [focus, setFocus] = useState(null)
    const [adding, setAdding] = useState(false)
    const [editor, setEditor] = useState(null)
    const [revision, setRevision] = useState(0)
    const [selected, select] = useState(null)
    const [analysis, setAnalysis] = useState(0)
    const logout = useAction()
    useEffect(() => {
        function restore() {
            setEditor(null)
            setTab(getTab())
        }
        window.addEventListener('hashchange', restore)
        return () => window.removeEventListener('hashchange', restore)
    }, [pages])
    function navigate(key, player = null) {
        if (key === 'analysis') {
            setAnalysis((n) => n + 1)
            key = 'assistant'
        }
        select(player)
        setFocus(null)
        location.hash = key
        setTab(key)
    }
    const edit = (kind, row = null, repeat = null) => setEditor({ kind, row, repeat })
    const refresh = () => setRevision((r) => r + 1)
    const shared = { period, setPeriod, revision, edit, refresh }
    function viewSaved() {
        navigate(receipt.kind)
        setPeriod({ from: receipt.date, to: receipt.date })
        setFocus(receipt.id)
        setReceipt(null)
    }
    const options = Object.entries(pages).map(([value, label]) => ({ value, label }))
    return (
        <div className="club">
            <header className="club-header">
                <div className="club-bar">
                    <Brand />
                    <div className="club-account">
                        <div>
                            <strong>{user.name}</strong>
                            <small>{coach ? 'المدرب · مدير الموقع' : 'لاعب لدى حسام الباروكي'}</small>
                        </div>
                        <GlassDropdownMenu>
                            <GlassDropdownMenuTrigger>القائمة</GlassDropdownMenuTrigger>
                            <GlassDropdownMenuContent>
                                {options.map((o) => (
                                    <GlassDropdownMenuItem
                                        key={o.value}
                                        onSelect={() => navigate(o.value)}
                                    >
                                        {o.label}
                                    </GlassDropdownMenuItem>
                                ))}
                                <GlassDropdownMenuSeparator />
                                <GlassDropdownMenuItem
                                    onSelect={() =>
                                        logout.run(async () => {
                                            await api('logout', 'POST')
                                            location.assign('/')
                                        })
                                    }
                                >
                                    تسجيل الخروج
                                </GlassDropdownMenuItem>
                            </GlassDropdownMenuContent>
                        </GlassDropdownMenu>
                    </div>
                </div>
            </header>
            <div className="club-body">
                <nav className="club-tabs" aria-label="أقسام اللوحة">
                    <GlassTabs
                        aria-label="أقسام اللوحة"
                        options={options}
                        value={tab}
                        onValueChange={(key) => navigate(key)}
                        size="lg"
                    />
                </nav>
                <ErrorText text={logout.error} />
                {receipt && (
                    <aside className="save-notice">
                        <span role="status">
                            تم حفظ «{receipt.name}» · <bdi>{receipt.date}</bdi>
                        </span>
                        <Button size="sm" onClick={viewSaved}>
                            عرض السجل
                        </Button>
                        <Button size="sm" onClick={() => setReceipt(null)}>
                            إغلاق
                        </Button>
                    </aside>
                )}
                <section key={tab} className="club-page">
                    {coach ? (
                        tab === 'home' ? (
                            <CoachOverview
                                navigate={navigate}
                                add={() => {
                                    setAdding(true)
                                    navigate('players')
                                }}
                            />
                        ) : tab === 'follow' ? (
                            <Follow initial={selected} />
                        ) : tab === 'grants' ? (
                            <Grants />
                        ) : tab === 'settings' ? (
                            <Settings />
                        ) : (
                            <Players
                                navigate={navigate}
                                limits={tab === 'limits'}
                                adding={adding}
                                setAdding={setAdding}
                            />
                        )
                    ) : tab === 'home' ? (
                        <Dashboard
                            {...shared}
                            user={user}
                            navigate={navigate}
                            openRecord={(row) => {
                                navigate(row.kind)
                                setFocus(String(row.id))
                            }}
                        />
                    ) : tab === 'assistant' ? null : tab === 'profile' ? (
                        <>
                            <Profile user={user} setUser={setUser} />
                            <PlayerGrant />
                        </>
                    ) : (
                        <Records key={focus || tab} focus={focus} kind={tab} {...shared} />
                    )}
                </section>
                {!coach && (
                    <div hidden={tab !== 'assistant'} className="club-page">
                        <Assistant
                            onBack={() => navigate('home')}
                            {...shared}
                            analysis={analysis}
                            visible={tab === 'assistant'}
                        />
                    </div>
                )}
                {editor && (
                    <RecordForm
                        {...editor}
                        close={() => setEditor(null)}
                        saved={(info, another) => {
                            if (!another) setEditor(null)
                            setReceipt(info)
                            refresh()
                        }}
                    />
                )}
            </div>
        </div>
    )
}
createRoot(document.getElementById('root')).render(
    window.gymUser && location.pathname !== '/reset' ? (
        <Workspace initialUser={window.gymUser} />
    ) : (
        <Auth />
    ),
)
