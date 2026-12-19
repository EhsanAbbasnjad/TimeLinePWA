import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { useLanguage } from '../../locales/studio'
import type { TimelineProject } from '../../types/timeline'
import { dateParts, formatDate, fromPersianDate, numeral, utcDate } from '../../utils/dates'
import { Button, IconButton, Modal } from '../../components/ui/controls'

const dayMs = 86_400_000
const offset = (date: string, days: number) => new Date(utcDate(date).getTime() + days * dayMs).toISOString().slice(0, 10)

function monthStart(year: number, month: number, persian: boolean) {
  if (year < 1 || year > (persian ? 9377 : 9999)) return
  return persian ? fromPersianDate(year, month, 1) : `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`
}

export function Calendar({ project, onClose, onSelect, onAdd }: { project: TimelineProject; onClose: () => void; onSelect: (id: string) => void; onAdd: (date: string) => void }) {
  const { t, language } = useLanguage()
  const settings = project.settings
  const persian = settings.calendar === 'persian'
  const [year, month] = dateParts(settings.start, settings.calendar)
  const [cursor, setCursor] = useState({ year, month })
  const [selected, setSelected] = useState(settings.start)
  const first = monthStart(cursor.year, cursor.month, persian) ?? settings.start
  const startOfWeek = persian ? 6 : 0
  const shift = (utcDate(first).getUTCDay() - startOfWeek + 7) % 7
  const dates = Array.from({ length: 42 }, (_, day) => offset(first, day - shift))
  const navigate = (direction: 1 | -1) => {
    const number = cursor.month + direction
    const next = { year: cursor.year + (number > 12 ? 1 : number < 1 ? -1 : 0), month: (number + 11) % 12 + 1 }
    if (monthStart(next.year, next.month, persian)) setCursor(next)
  }
  const datedEvents = project.events.filter((event) => !event.annual)
  const matches = datedEvents.filter((event) => event.start === selected)
  const weekday = new Intl.DateTimeFormat(language, { weekday: 'short', timeZone: 'UTC' })
  return <Modal title={t('Month view')} onClose={onClose} className="calendar-modal">
    <div className="calendar-top"><strong>{formatDate(first, settings, language, { month: 'long', year: 'numeric' })}</strong>
      <div className="inline-actions"><IconButton icon={language === 'fa' ? ChevronRight : ChevronLeft} label={t('Previous month')} onClick={() => navigate(-1)} />
        <IconButton icon={language === 'fa' ? ChevronLeft : ChevronRight} label={t('Next month')} onClick={() => navigate(1)} /></div></div>
    <div className="calendar-grid">
      {dates.slice(0, 7).map((date) => <span className="calendar-weekday" key={`weekday-${date}`}>{weekday.format(utcDate(date))}</span>)}
      {dates.map((date) => {
        const [, displayMonth, day] = dateParts(date, settings.calendar)
        const count = datedEvents.filter(({ start }) => start === date).length
        return <button key={date} type="button" className={`calendar-day${displayMonth === cursor.month ? '' : ' outside-month'}`} onClick={() => setSelected(date)}
          aria-pressed={selected === date} aria-label={`${formatDate(date, settings, language, { dateStyle: 'full' })} · ${numeral(count, settings.numerals)} ${t('Milestones')}`}>
          {numeral(day, settings.numerals)}{count > 0 && <span aria-hidden="true" />}</button>
      })}
    </div>
    <div className="calendar-events"><strong>{formatDate(selected, settings, language)}</strong>
      {matches.length ? matches.map((event) => <Button key={event.id} onClick={() => { onSelect(event.id); onClose() }}>{event.title}</Button>) : <span>{t('No milestone on this day')}</span>}
    </div>
    <div className="modal-actions"><Button variant="primary" icon={Plus} onClick={() => { onAdd(selected); onClose() }}>{t('Add milestone')}</Button></div>
  </Modal>
}
