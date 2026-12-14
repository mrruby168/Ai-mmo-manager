import { useEffect, useState } from 'react'
import { WEEKDAY_SHORT, buildMonthWeeks, formatFullDate, formatMonthTitle } from '@shared/calendar'
import { todayGmt7 } from '@shared/week'
import { useApp } from '../../state/AppContext'

/** Card Lịch trên Dashboard: hôm nay theo GMT+7, tự đổi khi qua ngày hoặc khi bấm Làm mới. */
export function CalendarCard(): React.JSX.Element {
  const { dataVersion } = useApp()
  const [today, setToday] = useState(() => todayGmt7())

  useEffect(() => {
    setToday(todayGmt7())
    const timer = window.setInterval(() => setToday(todayGmt7()), 30_000)
    return () => window.clearInterval(timer)
  }, [dataVersion])

  return (
    <section className="card dashboard-calendar-card" aria-label="Lịch">
      <div className="dashboard-calendar-card__head">
        <h2 className="dashboard-card-title">Lịch</h2>
        <span className="muted dashboard-card-subtitle">{formatFullDate(today)}</span>
      </div>
      <table className="dashboard-calendar">
        <caption>{formatMonthTitle(today)}</caption>
        <thead>
          <tr>
            {WEEKDAY_SHORT.map((label) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {buildMonthWeeks(today).map((week, index) => (
            <tr key={index} className={week.includes(today) ? 'dashboard-calendar__week--current' : undefined}>
              {week.map((day, column) => (
                <td key={column} aria-current={day === today ? 'date' : undefined}>
                  {day ? <span>{Number(day.slice(8, 10))}</span> : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
