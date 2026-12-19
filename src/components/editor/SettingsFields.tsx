import { useState } from 'react'
import { useLanguage } from '../../locales/studio'
import { groupingModes } from '../../types/timeline'
import type { TimelineSettings } from '../../types/timeline'
import { dateParts, numeral, parseYear, yearBounds, yearCalendar } from '../../utils/dates'
import { Button, DateField, Field, SelectField } from '../ui/controls'

const groupingNames: Record<TimelineSettings['grouping'], string> = {
  monthly: 'Monthly', quarterly: 'Quarterly', annual: 'Annual', weekly: 'Weekly', milestones: 'Custom milestones', exact: 'Exact dates',
}

function AnnualRange({ settings, update }: { settings: TimelineSettings; update: (patch: Partial<TimelineSettings>) => void }) {
  const { t, language } = useLanguage()
  const calendar = yearCalendar(settings)
  const [first, setFirst] = useState(() => numeral(dateParts(settings.start, calendar)[0], language))
  const [last, setLast] = useState(() => numeral(dateParts(settings.end, calendar)[0], language))
  const [error, setError] = useState<'year' | 'range' | null>(null)
  const apply = () => {
    const from = parseYear(first, calendar)
    const to = parseYear(last, calendar)
    if (!from || !to) { setError('year'); return }
    if (to < from) { setError('range'); return }
    const start = yearBounds(from, calendar)!.start
    const end = yearBounds(to, calendar)!.end
    setError(null)
    setFirst(numeral(from, language))
    setLast(numeral(to, language))
    update({ start, end, year: dateParts(start, settings.calendar)[0], grouping: 'annual' })
  }
  return <section className="panel-section"><h3>{t('Annual range')}</h3>
    <Field label={t('Year calendar')}><SelectField value={calendar} onChange={(event) => update({ yearCalendar: event.target.value as TimelineSettings['calendar'] })}>
      <option value="persian">{t('Jalali')}</option><option value="gregorian">{t('Gregorian')}</option>
    </SelectField></Field>
    <div className="annual-range-fields">
      <Field label={t('First year')}><input className="input" dir="ltr" inputMode="numeric" maxLength={4} value={first}
        onChange={(event) => { setFirst(event.target.value); setError(null) }} /></Field>
      <Field label={t('Last year')}><input className="input" dir="ltr" inputMode="numeric" maxLength={4} value={last}
        onChange={(event) => { setLast(event.target.value); setError(null) }} /></Field>
    </div>
    {error && <span className="field-error" role="alert">{t(error === 'range' ? 'The last year must be at or after the first year.' : 'Enter a valid year.')}</span>}
    <Button onClick={apply}>{t('Apply year range')}</Button>
  </section>
}

export function SettingsFields({ settings, update }: { settings: TimelineSettings; update: (patch: Partial<TimelineSettings>, batch?: string) => void }) {
  const { t } = useLanguage()
  const [dateError, setDateError] = useState(false)
  const updateDate = (key: 'start' | 'end', value: string) => {
    const invalid = key === 'start' ? value > settings.end : value < settings.start
    setDateError(invalid)
    if (!invalid) update(key === 'start' ? { start: value, year: dateParts(value, settings.calendar)[0] } : { end: value })
  }
  return <><section className="panel-section"><h3>{t('Title and range')}</h3>
    <Field label={t('Timeline title')}><input className="input" maxLength={120} value={settings.title} onChange={(e) => update({ title: e.target.value }, 'title')} /></Field>
    <Field label={t('Subtitle')}><input className="input" maxLength={240} value={settings.subtitle} onChange={(e) => update({ subtitle: e.target.value }, 'subtitle')} /></Field>
    <Field label={t('Date calendar')}><SelectField value={settings.calendar} onChange={(e) => {
      const calendar = e.target.value as TimelineSettings['calendar']
      const [year] = dateParts(settings.start, calendar)
      update({ calendar, year: Number.isFinite(year) ? year : settings.year, yearCalendar: yearCalendar(settings) })
    }}><option value="persian">{t('Jalali')}</option><option value="gregorian">{t('Gregorian')}</option></SelectField></Field>
    <DateField label={t('Start date')} value={settings.start} settings={settings} onChange={(value) => updateDate('start', value)} />
    <DateField label={t('End date')} value={settings.end} settings={settings} onChange={(value) => updateDate('end', value)} />
    {dateError && <p className="field-error" role="alert">{t('End date must follow the start date.')}</p>}
  </section><AnnualRange key={`${settings.start}:${settings.end}:${yearCalendar(settings)}`} settings={settings} update={update} />
  <section className="panel-section"><h3>{t('Layout')}</h3>
    <Field label={t('Direction')}><SelectField value={settings.direction} onChange={(e) => update({ direction: e.target.value as TimelineSettings['direction'] })}>
      <option value="ltr">{t('Left to right')}</option><option value="rtl">{t('Right to left')}</option></SelectField></Field>
    <Field label={t('Numerals')}><SelectField value={settings.numerals} onChange={(e) => update({ numerals: e.target.value as TimelineSettings['numerals'] })}>
      <option value="en">{t('English')}</option><option value="fa">{t('Persian')}</option></SelectField></Field>
    <Field label={t('Grouping')}><SelectField value={settings.grouping} onChange={(e) => update({ grouping: e.target.value as TimelineSettings['grouping'] })}>
      {groupingModes.map((mode) => <option value={mode} key={mode}>{t(groupingNames[mode])}</option>)}</SelectField></Field>
  </section></>
}
