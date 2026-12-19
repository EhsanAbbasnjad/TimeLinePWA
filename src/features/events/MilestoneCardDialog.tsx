import { useMemo } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { CalendarDays, Plus } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Button, Field, Modal, SelectField } from '../../components/ui/controls'
import { useLanguage } from '../../locales/studio'
import type { AnnualDate, TimelineEvent, TimelineProject } from '../../types/timeline'
import { milestoneDescriptionLimit } from '../../types/timeline'
import { dateParts, editableDate, formatTimelineMonth, numeral, parseEditableDate, parseYear, yearBounds, yearCalendar } from '../../utils/dates'
import type { DateRange } from '../../utils/dates'
import { newEvent } from '../projects/defaults'

const milestoneForm = z.object({
  title: z.string().trim().min(1, 'Enter the milestone title.').max(120), description: z.string().max(milestoneDescriptionLimit), detailCard: z.boolean(),
  start: z.string(), end: z.string(), year: z.string(), precision: z.enum(['date', 'year']), categoryId: z.string(),
})

export default function MilestoneCardDialog({ project, event, date, assignedYear, assignedMonth, onClose, onSave }: {
  project: TimelineProject; event?: TimelineEvent; date?: string; assignedYear?: AnnualDate; assignedMonth?: DateRange
  onClose: () => void; onSave: (event: TimelineEvent) => void
}) {
  const { t, language } = useLanguage()
  const settings = project.settings
  const annualCalendar = assignedYear?.calendar ?? event?.annual?.calendar ?? yearCalendar(settings)
  const anchor = event?.start ?? assignedMonth?.start ?? date ?? settings.start
  const schema = useMemo(() => milestoneForm.superRefine((form, context) => {
    if (assignedYear) return
    if (form.precision === 'year') {
      if (!parseYear(form.year, annualCalendar)) context.addIssue({ code: 'custom', path: ['year'], message: 'Enter a valid year.' })
      return
    }
    const start = parseEditableDate(form.start, settings.calendar)
    const end = form.end ? parseEditableDate(form.end, settings.calendar) : undefined
    if (!start) context.addIssue({ code: 'custom', path: ['start'], message: 'Enter a valid start date.' })
    else if (assignedMonth && (start < assignedMonth.start || start > assignedMonth.end)) {
      context.addIssue({ code: 'custom', path: ['start'], message: 'Date must be within the selected month.' })
    }
    if (form.end && !end) context.addIssue({ code: 'custom', path: ['end'], message: 'Invalid date' })
    else if (start && end && end < start) context.addIssue({ code: 'custom', path: ['end'], message: 'End date must follow the start date.' })
  }), [settings.calendar, annualCalendar, assignedYear, assignedMonth])
  const { register, control, handleSubmit, formState: { errors } } = useForm<z.infer<typeof milestoneForm>>({ resolver: zodResolver(schema), defaultValues: {
    title: event?.title ?? '', description: event?.description ?? '', detailCard: event ? Boolean(event.detailCard) : true, categoryId: event?.categoryId ?? '',
    start: editableDate(anchor, settings), end: editableDate(event?.end ?? '', settings),
    year: numeral(assignedYear?.year ?? event?.annual?.year ?? dateParts(anchor, annualCalendar)[0], language),
    precision: assignedYear || event?.annual || (!event && !date && !assignedMonth && settings.grouping === 'annual') ? 'year' : 'date',
  } })
  const precision = useWatch({ control, name: 'precision' })
  const save = handleSubmit(({ title, description, detailCard, start, end, year, precision, categoryId }) => {
    const annual = assignedYear ?? (precision === 'year' ? { year: parseYear(year, annualCalendar)!, calendar: annualCalendar } : undefined)
    const startDate = annual ? yearBounds(annual.year, annual.calendar)!.start : parseEditableDate(start, settings.calendar)!
    const endDate = annual || !end ? undefined : parseEditableDate(end, settings.calendar)
    onSave({ ...(event ?? newEvent(project, startDate)), title, description, detailCard, start: startDate, end: endDate, annual, categoryId: categoryId || undefined })
  })
  const dateProps = { dir: 'ltr', placeholder: numeral(`${settings.year}/01/01`, settings.numerals) }
  const calendarLabel = t(annualCalendar === 'persian' ? 'Jalali' : 'Gregorian')
  return <Modal title={t(event ? 'Edit milestone card' : 'Add milestone card')} onClose={onClose} className="milestone-modal">
    <form onSubmit={save} noValidate><div className="milestone-form">
      {assignedYear && <p className="milestone-assigned-year"><CalendarDays size={16} aria-hidden="true" />{t('Milestone year')}
        <strong>{numeral(assignedYear.year, language)} {calendarLabel}</strong></p>}
      {assignedMonth && <p className="milestone-assigned-year"><CalendarDays size={16} aria-hidden="true" />{t('Milestone month')}
        <strong>{formatTimelineMonth(assignedMonth.start, settings, language)}</strong></p>}
      <Field label={t('Title')}><input className="input" maxLength={120} required aria-invalid={Boolean(errors.title)} {...register('title')} /></Field>
      {errors.title?.message && <span className="field-error" role="alert">{t(errors.title.message)}</span>}
      <Field label={t('Description')}><textarea className="input" rows={6} maxLength={milestoneDescriptionLimit} {...register('description')} /></Field>
      <label className="toggle-row"><span>{t('Description card on the timeline')}</span><input type="checkbox" role="switch" {...register('detailCard')} /><span className="toggle" aria-hidden="true" /></label>
      {!assignedYear && <>{!assignedMonth && <Field label={t('Date precision')}><SelectField {...register('precision')}><option value="date">{t('Exact date')}</option>
        <option value="year">{t('Year only')}</option></SelectField></Field>}
      {precision === 'year' ? <>
        <Field label={`${t('Milestone year')} (${calendarLabel})`}>
          <input className="input" dir="ltr" inputMode="numeric" maxLength={4} required aria-invalid={Boolean(errors.year)} {...register('year')} />
        </Field>
        {errors.year?.message && <span className="field-error" role="alert">{t(errors.year.message)}</span>}
      </> : <div className="milestone-form-dates"><div><Field label={t('Start date')}><input className="input" {...dateProps} required aria-invalid={Boolean(errors.start)} {...register('start')} /></Field>
        {errors.start?.message && <span className="field-error" role="alert">{t(errors.start.message)}</span>}</div>
      <div><Field label={t('End date')}><input className="input" {...dateProps} aria-invalid={Boolean(errors.end)} {...register('end')} /></Field>
        {errors.end?.message && <span className="field-error" role="alert">{t(errors.end.message)}</span>}</div></div>}</>}
      <Field label={t('Category')}><SelectField {...register('categoryId')}>
        <option value="">{t('Uncategorized')}</option>{project.categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </SelectField></Field>
    </div><div className="modal-actions"><Button onClick={onClose}>{t('Cancel')}</Button>
      <Button variant="primary" type="submit" icon={event ? undefined : Plus}>{t(event ? 'Save' : 'Add card')}</Button></div></form>
  </Modal>
}
