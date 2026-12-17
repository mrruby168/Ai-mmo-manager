import { useEffect, useState } from 'react'
import { formatMonthTitle, formatWeekdayName } from '@shared/calendar'
import { formatLunarDate } from '@shared/lunar'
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
      <header className="dashboard-calendar-card__head">
        <h2 className="dashboard-calendar-card__month">{formatMonthTitle(today)}</h2>
        <p className="dashboard-calendar-card__weekday">{formatWeekdayName(today)}</p>
      </header>
      <div className="dashboard-calendar-card__body">
        <div className="dashboard-calendar-card__day-wrap">
          <time className="dashboard-calendar-card__day" dateTime={today}>
            {Number(today.slice(8, 10))}
          </time>
          <svg
            className="dashboard-calendar-card__star"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M12 2c.8 5.5 4.5 9.2 10 10-5.5.8-9.2 4.5-10 10-.8-5.5-4.5-9.2-10-10 5.5-.8 9.2-4.5 10-10z" />
          </svg>
        </div>
        <p className="dashboard-calendar-card__lunar">
          Âm lịch: <strong>{formatLunarDate(today)}</strong>
        </p>
      </div>
    </section>
  )
}
