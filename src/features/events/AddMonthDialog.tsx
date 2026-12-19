import { useMemo, useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import { Button, Field, Modal, SelectField } from '../../components/ui/controls'
import { useLanguage } from '../../locales/studio'
import type { Language, TimelineSettings } from '../../types/timeline'
import { dateParts, formatDate, monthBounds, monthStart, numeral, parseYear } from '../../utils/dates'
import type { DateRange } from '../../utils/dates'

type Calendar = TimelineSettings['calendar']

function suggestMonth(settings: TimelineSettings, calendar: Calendar, language: Language) {
  const [year, month] = dateParts(settings.end, calendar)
  const nextMonth = month % 12 + 1
  const nextYear = year + (nextMonth === 1 ? 1 : 0)
  return { month: nextMonth, year: nextYear <= (calendar === 'persian' ? 9377 : 9999) ? numeral(nextYear, language) : '' }
}

export default function AddMonthDialog({ settings, onClose, onSave }: {
  settings: TimelineSettings; onClose: () => void; onSave: (month: DateRange, calendar: Calendar) => void
}) {
  const { t, language } = useLanguage()
  const [calendar, setCalendar] = useState(settings.calendar)
  const [selection, setSelection] = useState(() => suggestMonth(settings, settings.calendar, language))
  const [error, setError] = useState<'year' | 'duplicate' | null>(null)
  const months = useMemo(() => Array.from({ length: 12 }, (_, index) => {
    const month = index + 1
    const date = monthStart(calendar === 'persian' ? 1400 : 2024, month, calendar)!
    return { month, label: formatDate(date, { ...settings, calendar }, language, { month: 'long' }) }
  }), [calendar, language, settings])

  const save = () => {
    const year = parseYear(selection.year, calendar)
    const range = year && monthBounds(year, selection.month, calendar)
    if (!range) { setError('year'); return }
    if (calendar === settings.calendar && range.start >= settings.start && range.end <= settings.end) {
      setError('duplicate')
      return
    }
    onSave(range, calendar)
  }

  return <Modal title={t('Add month')} onClose={onClose}>
    <form onSubmit={(event) => { event.preventDefault(); save() }}><div className="milestone-form">
      <Field label={t('Date calendar')}><SelectField value={calendar} onChange={(event) => {
        const next = event.target.value as Calendar
        setCalendar(next); setSelection(suggestMonth(settings, next, language)); setError(null)
      }}><option value="persian">{t('Jalali')}</option><option value="gregorian">{t('Gregorian')}</option></SelectField></Field>
      <div className="milestone-form-dates">
        <Field label={t('Month')}><SelectField value={selection.month} onChange={(event) => {
          setSelection({ ...selection, month: Number(event.target.value) }); setError(null)
        }}>{months.map(({ month, label }) => <option key={month} value={month}>{label}</option>)}</SelectField></Field>
        <Field label={t('Year number')}><input className="input" dir="ltr" inputMode="numeric" maxLength={4} value={selection.year} aria-invalid={error === 'year'}
          onChange={(event) => { setSelection({ ...selection, year: event.target.value }); setError(null) }} /></Field>
      </div>
      {error && <span className="field-error" role="alert">{t(error === 'year' ? 'Enter a valid year.' : 'Month already exists')}</span>}
    </div><div className="modal-actions"><Button onClick={onClose}>{t('Cancel')}</Button><Button type="submit" variant="primary" icon={CalendarPlus}>{t('Add month')}</Button></div></form>
  </Modal>
}
