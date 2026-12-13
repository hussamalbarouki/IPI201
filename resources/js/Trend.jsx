import React, { useEffect, useRef } from 'react'
import { number } from './ui'

const palette = ['#bd4c13', '#483b32', '#e68b4e', '#807061', '#e6bd91', '#aa9781']

export function ActivityTrend({ stats }) {
    const ref = useRef(null)
    const days = Object.entries(stats.daily)
    useEffect(() => {
        const canvas = ref.current
        if (!canvas) return
        const context = canvas.getContext('2d')
        const render = () => {
            const scale = Math.min(2, window.devicePixelRatio || 1)
            const width = canvas.clientWidth
            canvas.width = width * scale
            canvas.height = 146 * scale
            context.scale(scale, scale)
            const max = Math.max(...days.map(([, day]) => day.total), 1)
            const first = Date.parse(days[0][0])
            const span = Date.parse(days.at(-1)[0]) - first
            const points = days.map(([date, day]) => [
                span ? 8 + ((Date.parse(date) - first) * (width - 16)) / span : width / 2,
                135 - (day.total * 120) / max,
            ])
            context.strokeStyle = '#e7e0d9'
            for (const y of [15, 55, 95, 135]) {
                context.beginPath()
                context.moveTo(0, y)
                context.lineTo(width, y)
                context.stroke()
            }
            context.beginPath()
            for (const [x, y] of points) context.lineTo(x, y)
            context.strokeStyle = palette[0]
            context.lineWidth = 2.5
            context.stroke()
            context.fillStyle = palette[0]
            for (const [x, y] of points) {
                context.beginPath()
                context.arc(x, y, 3.8, 0, Math.PI * 2)
                context.fill()
            }
        }
        const observer = new ResizeObserver(render)
        observer.observe(canvas)
        return () => observer.disconnect()
    }, [stats])
    if (!days.length) return null
    const entries = Object.entries(stats.frequent)
    const top = entries.slice(0, 5)
    const rest = stats.count - top.reduce((sum, [, count]) => sum + count, 0)
    if (rest) top.push(['أنشطة أخرى', rest])
    let offset = 0
    const gradient = top
        .map(([, count], index) => {
            const start = offset
            offset += (100 * count) / stats.count
            return palette[index] + ' ' + start + '% ' + offset + '%'
        })
        .join(',')
    return (
        <div className="coach-destinations">
            <section className="panel">
                <h2>دقائق النشاط في أيام التسجيل</h2>
                <canvas
                    ref={ref}
                    className="minute-chart"
                    aria-label="دقائق النشاط حسب التواريخ، القيم في الجدول التالي"
                />
                <div className="actions" dir="ltr">
                    <time>{days[0][0]}</time>
                    <time>{days.at(-1)[0]}</time>
                </div>
            </section>
            <section className="panel">
                <h2>توزيع الحصص</h2>
                <div className="distribution">
                    <div className="donut" style={{ background: 'conic-gradient(' + gradient + ')' }}>
                        <strong>{number(stats.count)}</strong>
                    </div>
                    <div>
                        {top.map(([name, count], index) => (
                            <p key={index}>
                                <i style={{ background: palette[index] }} />
                                {name} · {number(count)}
                            </p>
                        ))}
                    </div>
                </div>
            </section>
        </div>
    )
}
