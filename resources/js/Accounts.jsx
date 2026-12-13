import React, { useState } from 'react'
import { api, Button, ErrorText, Field, GlassSelect, useAction } from './ui'
export function Profile({ user, setUser }) {
    const [goal, setGoal] = useState(user.goal)
    const [saved, setSaved] = useState(false)
    const action = useAction()
    return (
        <>
            <h1>الملف الشخصي</h1>
            <section className="panel stack">
                <h2>{user.name}</h2>
                <p dir="ltr">{user.email}</p>
                <p>المدرب · حسام الباروكي</p>
                <GlassSelect
                    label="الهدف الرياضي"
                    placeholder="اختيار الهدف"
                    value={goal}
                    onValueChange={(v) => {
                        setGoal(v)
                        setSaved(false)
                    }}
                    options={['تحسين اللياقة', 'بناء العضلات', 'خفض الوزن'].map((value) => ({
                        value,
                        label: value,
                    }))}
                />
                <Button
                    primary
                    disabled={action.busy}
                    onClick={() =>
                        action.run(async () => {
                            setUser(await api('goal', 'PUT', { goal }))
                            setSaved(true)
                        })
                    }
                >
                    حفظ الهدف
                </Button>
                {saved && <p role="status">تم حفظ الهدف.</p>}
                <ErrorText text={action.error} />
            </section>
        </>
    )
}
