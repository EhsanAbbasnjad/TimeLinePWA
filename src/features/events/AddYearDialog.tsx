import { useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import { Button, Field, Modal, SelectField } from '../../components/ui/controls'
import { useLanguage } from '../../locales/studio'
import type { AnnualDate, TimelineSettings } from '../../types/timeline'
import { numeral, parseYear, timelineYearSpan, yearCalendar } from '../../utils/dates'

export function AddYearDialog({ settings, onClose, onSave }: { settings: TimelineSettings; onClose: () => void; onSave: (annual: AnnualDate) => void }) {
  const { t, language } = useLanguage()
  const [calendar, setCalendar] = useState(yearCalendar(settings))
  const suggestedYear = (system: TimelineSettings['calendar']) => {
    const next = timelineYearSpan(settings, system).last + 1
    return next <= (system === 'persian' ? 9377 : 9999) ? numeral(next, language) : ''
  }
  const [value, setValue] = useState(() => suggestedYear(calendar))
  const [error, setError] = useState('')
  const save = () => {
    const year = parseYear(value, calendar)
    if (!year) { setError(t('Enter a valid year.')); return }
    const { first, last } = timelineYearSpan(settings, calendar)
    if (settings.grouping === 'annual' && calendar === yearCalendar(settings) && year >= first && year <= last) {
      setError(t('Year already exists'))
      return
    }
    onSave({ year, calendar })
  }
  return <Modal title={t('Add year')} onClose={onClose}>
    <form onSubmit={(event) => { event.preventDefault(); save() }}><div className="milestone-form">
      <Field label={t('Year calendar')}><SelectField value={calendar} onChange={(event) => {
        const next = event.target.value as TimelineSettings['calendar']
        setCalendar(next); setValue(suggestedYear(next)); setError('')
      }}><option value="persian">{t('Jalali')}</option><option value="gregorian">{t('Gregorian')}</option></SelectField></Field>
      <Field label={t('Year number')}><input className="input" dir="ltr" inputMode="numeric" maxLength={4} value={value} aria-invalid={Boolean(error)}
        onChange={(event) => { setValue(event.target.value); setError('') }} /></Field>
      {error && <span className="field-error" role="alert">{error}</span>}
    </div><div className="modal-actions"><Button onClick={onClose}>{t('Cancel')}</Button><Button type="submit" variant="primary" icon={CalendarPlus}>{t('Add year')}</Button></div></form>
  </Modal>
}
