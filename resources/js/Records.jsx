import React, { useEffect, useRef, useState } from 'react'
import {
    api,
    Button,
    Day,
    ErrorText,
    Field,
    Modal,
    number,
    Pager,
    Period,
    today,
    useAction,
    useLoad,
} from './ui'
export const names = { activity: 'نشاط', meal: 'وجبة' }
export function RecordForm({ kind, row, close, saved, repeat }) {
    const date = kind + '_date'
    const value = kind === 'activity' ? 'duration_minutes' : 'calories'
    const [form, set] = useState(() =>
        repeat
            ? {
                  [date]: today(),
                  name: repeat.name,
                  [value]: repeat[value] ?? '',
                  note: repeat.note ?? '',
              }
            : row || { [date]: today(), name: '', [value]: '', note: '' },
    )
    const action = useAction()
    const update = (key) => (v) => set((d) => ({ ...d, [key]: v }))
    async function save(another = false) {
        const id = await api('logs/' + kind + (row ? '/' + row.id : ''), row ? 'PUT' : 'POST', {
            ...form,
            [value]: form[value] === '' ? null : form[value],
        })
        saved({ kind, id, name: form.name, date: form[date] }, another)
        if (another) set({ [date]: form[date], name: '', [value]: '', note: '' })
    }
    return (
        <Modal title={(row ? 'تعديل ' : 'إضافة ') + names[kind]} close={close}>
            <form
                className="stack"
                onSubmit={(e) => {
                    e.preventDefault()
                    action.run(() => save())
                }}
            >
                <Field
                    label={kind === 'activity' ? 'اسم النشاط' : 'اسم الوجبة'}
                    error={action.fields.name}
                    required
                    maxLength={120}
                    value={form.name}
                    onChange={update('name')}
                />
                <details className="record-date">
                    <summary>
                        التاريخ <bdi>{form[date]}</bdi>
                    </summary>
                    <Day label="تحديد التاريخ" value={form[date]} onChange={update(date)} />
                </details>
                <ErrorText text={action.fields[date]?.[0]} />
                <Field
                    error={action.fields[value]}
                    label={kind === 'activity' ? 'المدة بالدقائق' : 'السعرات الحرارية (اختياري)'}
                    type="number"
                    step="1"
                    min={kind === 'activity' ? 1 : 0}
                    required={kind === 'activity'}
                    value={form[value]}
                    onChange={update(value)}
                />
                <Field
                    multiline
                    error={action.fields.note}
                    label="ملاحظة (اختياري)"
                    value={form.note}
                    onChange={update('note')}
                />
                <ErrorText text={action.error} />
                <div className="actions">
                    <Button primary type="submit" disabled={action.busy}>
                        {action.busy ? 'جارٍ الحفظ…' : 'حفظ'}
                    </Button>
                    {!row && (
                        <Button
                            disabled={action.busy}
                            onClick={(e) => {
                                if (e.currentTarget.form.reportValidity()) action.run(() => save(true))
                            }}
                        >
                            حفظ وإضافة آخر
                        </Button>
                    )}
                    <Button onClick={close}>إلغاء</Button>
                </div>
            </form>
        </Modal>
    )
}
export function Records({ kind, period, setPeriod, revision, refresh, edit, focus }) {
    const [page, setPage] = useState(null)
    const [remove, setRemove] = useState(null)
    const action = useAction()
    const filter = useRef(null)
    const scroll = useRef(null)
    const params = new URLSearchParams(period)
    if (page) params.set('page', page)
    else if (focus) params.set('focus', focus)
    const { data, error, retry } = useLoad('logs/' + kind + '?' + params, revision)
    useEffect(() => {
        if (!data) return
        if (data.current_page > data.last_page) {
            setPage(data.last_page)
            return
        }
        if (scroll.current !== null) {
            window.scrollTo(0, scroll.current)
            scroll.current = null
        }
    }, [data])
    useEffect(() => {
        if (data && focus && !page)
            document.getElementById('record-' + focus)?.scrollIntoView({ block: 'nearest' })
    }, [data, focus, page])
    return (
        <>
            <header className="section-head">
                <h1>{kind === 'activity' ? 'سجل النشاط' : 'سجل الوجبات'}</h1>
                <Button primary onClick={() => edit(kind)}>
                    إضافة {names[kind]}
                </Button>
            </header>
            <div ref={filter}>
                <Period
                    value={period}
                    onChange={(v) => {
                        setPage(1)
                        setPeriod(v)
                    }}
                />
            </div>
            <ErrorText text={error} retry={retry} />
            {!data && !error && <p role="status">جارٍ تحميل السجل…</p>}
            {data && (
                <section className="panel">
                    {data.data.length === 0 && (
                        <div className="stack">
                            <p>لا توجد سجلات في هذه الفترة.</p>
                            <div className="actions">
                                <Button onClick={() => edit(kind)}>إضافة {names[kind]}</Button>
                                <Button
                                    onClick={() => {
                                        const panel = filter.current.querySelector('details')
                                        panel.open = true
                                        panel.querySelector('summary').focus()
                                    }}
                                >
                                    تغيير الفترة
                                </Button>
                            </div>
                        </div>
                    )}
                    {data.data.map((row, index) => {
                        const date = row[kind + '_date']
                        const firstOfDay = date !== data.data[index - 1]?.[kind + '_date']
                        const measurement =
                            kind === 'activity'
                                ? number(row.duration_minutes) + ' د'
                                : row.calories == null
                                  ? 'السعرات غير مدخلة'
                                  : number(row.calories) + ' سعرة'
                        return (
                            <React.Fragment key={row.id}>
                                {firstOfDay && (
                                    <h2 className="record-day">
                                        <bdi>{date}</bdi>
                                    </h2>
                                )}
                                <article
                                    className="record"
                                    id={'record-' + row.id}
                                    data-selected={String(row.id) === focus}
                                >
                                    <div>
                                        <h3>{row.name}</h3>
                                        {row.note && <p className="record-note">{row.note}</p>}
                                    </div>
                                    <strong>{measurement}</strong>
                                    <div className="actions">
                                        <Button
                                            staticSurface
                                            size="sm"
                                            onClick={() => {
                                                scroll.current = window.scrollY
                                                edit(kind, row)
                                            }}
                                        >
                                            تعديل
                                        </Button>
                                        <Button
                                            staticSurface
                                            size="sm"
                                            onClick={() => edit(kind, null, row)}
                                        >
                                            تكرار
                                        </Button>
                                        <Button staticSurface size="sm" onClick={() => setRemove(row)}>
                                            حذف
                                        </Button>
                                    </div>
                                </article>
                            </React.Fragment>
                        )
                    })}
                    <Pager data={data} setPage={setPage} />
                </section>
            )}
            {remove && (
                <Modal title="حذف السجل" close={() => setRemove(null)}>
                    <p>هل تريد حذف «{remove.name}»؟</p>
                    <ErrorText text={action.error} />
                    <div className="actions">
                        <Button
                            disabled={action.busy}
                            primary
                            onClick={() =>
                                action.run(async () => {
                                    await api('logs/' + kind + '/' + remove.id, 'DELETE')
                                    setRemove(null)
                                    setPage(
                                        data.data.length === 1
                                            ? Math.max(1, data.current_page - 1)
                                            : data.current_page,
                                    )
                                    refresh()
                                })
                            }
                        >
                            تأكيد الحذف
                        </Button>
                        <Button onClick={() => setRemove(null)}>إلغاء</Button>
                    </div>
                </Modal>
            )}
        </>
    )
}
