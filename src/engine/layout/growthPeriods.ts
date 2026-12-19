import type { AnnualDate, Language, TimelineEvent, TimelineSettings } from '../../types/timeline'
import { dateParts, formatEventDate, formatTimelineMonth, numeral, timelineMonths, timelineYearSpan, yearCalendar } from '../../utils/dates'
import type { DateRange } from '../../utils/dates'

export interface GrowthPeriod {
  id: string
  label: string
  subtitle: string
  annual?: AnnualDate
  month?: DateRange
}

interface PeriodWithEvents extends GrowthPeriod { events: TimelineEvent[] }

function growthYears(settings: TimelineSettings, events: TimelineEvent[], language: Language): PeriodWithEvents[] {
  const calendar = yearCalendar(settings)
  const byYear = new Map<number, TimelineEvent[]>()
  if (settings.grouping === 'annual') {
    const { first, last } = timelineYearSpan(settings, calendar)
    for (let year = first; year <= last; year++) byYear.set(year, [])
  }
  for (const event of events) {
    const anchor = event.annual && event.start < settings.start ? settings.start : event.start
    const [year] = dateParts(anchor, calendar)
    const list = byYear.get(year)
    if (list) list.push(event)
    else byYear.set(year, [event])
  }
  const quarterName = (value: number) => language === 'fa' ? `فصل ${numeral(value, settings.numerals)}` : `Q${numeral(value, settings.numerals)}`
  const annualLabel = language === 'fa' ? (calendar === 'persian' ? 'سال شمسی' : 'سال میلادی') : (calendar === 'persian' ? 'Solar Hijri year' : 'Gregorian year')
  return [...byYear.entries()].sort(([a], [b]) => a - b).map(([year, items]) => {
    const quarters = items.filter((event) => !event.annual).map((event) => Math.ceil(dateParts(event.start, calendar)[1] / 3))
    const first = Math.min(...quarters)
    const last = Math.max(...quarters)
    const subtitle = settings.grouping === 'annual' || !quarters.length ? annualLabel
      : first === last ? quarterName(first) : `${quarterName(first)} ${language === 'fa' ? 'تا' : '–'} ${quarterName(last)}`
    return { id: `year-${year}`, label: numeral(year, language), subtitle, annual: { year, calendar }, events: items }
  })
}

export function growthPeriods(settings: TimelineSettings, events: TimelineEvent[], language: Language): PeriodWithEvents[] {
  if (settings.grouping !== 'monthly') return growthYears(settings, events, language)
  const monthly = new Map<number, PeriodWithEvents>()
  for (const [index, month] of timelineMonths(settings)) {
    monthly.set(index, { id: `month-${month.start}`, label: formatTimelineMonth(month.start, settings, language), subtitle: '', month, events: [] })
  }
  const annual = new Map<string, PeriodWithEvents & { anchor: string }>()
  for (const event of events) {
    const anchor = event.start < settings.start ? settings.start : event.start
    if (!event.annual) {
      const [year, month] = dateParts(anchor, settings.calendar)
      monthly.get(year * 12 + month - 1)?.events.push(event)
      continue
    }
    const id = `year-only-${event.annual.calendar}-${event.annual.year}`
    const period = annual.get(id)
    if (period) period.events.push(event)
    else annual.set(id, { id, label: formatEventDate(event, settings, language), subtitle: language === 'fa' ? 'نقاط عطف بدون ماه مشخص' : 'Milestones without a month',
      annual: event.annual, events: [event], anchor })
  }
  return [...annual.values(), ...monthly.values()].sort((a, b) => {
    const start = (period: PeriodWithEvents) => period.month?.start ?? annual.get(period.id)?.anchor ?? ''
    return start(a).localeCompare(start(b))
  })
}
