import type { Language, TimelineEvent, TimelineSettings } from '../types/timeline'

const persianParts = new Intl.DateTimeFormat('en-US-u-ca-persian', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' })
const dayMs = 86_400_000

export function utcDate(value: string) {
  return new Date(`${value}T00:00:00Z`)
}

export function dateParts(value: string, calendar: TimelineSettings['calendar']) {
  if (calendar === 'gregorian') return value.split('-').map(Number)
  const parts = persianParts.formatToParts(utcDate(value))
  return ['year', 'month', 'day'].map((type) => Number(parts.find((part) => part.type === type)?.value))
}

export function fromPersianDate(year: number, month: number, day: number): string | undefined {
  if (year < 1 || year > 9377 || month < 1 || month > 12 || day < 1 || day > 31) return
  const target = year * 10000 + month * 100 + day
  let low = Date.UTC(year + 621, 0, 1) / dayMs
  let high = Date.UTC(year + 622, 11, 31) / dayMs
  while (low <= high) {
    const middle = Math.floor((low + high) / 2)
    const iso = new Date(middle * dayMs).toISOString().slice(0, 10)
    const [y, m, d] = dateParts(iso, 'persian')
    const candidate = y * 10000 + m * 100 + d
    if (candidate === target) return iso
    if (candidate < target) low = middle + 1
    else high = middle - 1
  }
}

export function numeral(value: string | number, system: Language) {
  return system === 'fa' ? String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]) : String(value)
}

export function englishDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 15))
}

export function yearBounds(year: number, calendar: TimelineSettings['calendar']) {
  if (!Number.isInteger(year) || year < 1 || year > (calendar === 'persian' ? 9377 : 9999)) return undefined
  if (calendar === 'persian') {
    const start = fromPersianDate(year, 1, 1)
    const end = fromPersianDate(year, 12, 30) ?? fromPersianDate(year, 12, 29)
    return start && end ? { start, end } : undefined
  }
  const prefix = String(year).padStart(4, '0')
  return { start: `${prefix}-01-01`, end: `${prefix}-12-31` }
}

export interface DateRange { start: string; end: string }

export function monthStart(year: number, month: number, calendar: TimelineSettings['calendar']) {
  if (month < 1 || month > 12 || year < 1 || year > (calendar === 'persian' ? 9377 : 9999)) return
  return calendar === 'persian' ? fromPersianDate(year, month, 1) : `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`
}

export function monthBounds(year: number, month: number, calendar: TimelineSettings['calendar']): DateRange | undefined {
  const start = monthStart(year, month, calendar)
  if (!start) return undefined
  const next = monthStart(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, calendar)
  const end = next ? new Date(utcDate(next).getTime() - dayMs).toISOString().slice(0, 10) : yearBounds(year, calendar)?.end
  return end ? { start, end } : undefined
}

export function timelineMonths(settings: TimelineSettings) {
  const { start, end, calendar } = settings
  const [firstYear, firstMonth] = dateParts(start, calendar)
  const [lastYear, lastMonth] = dateParts(end, calendar)
  const months = new Map<number, DateRange>()
  for (let index = firstYear * 12 + firstMonth - 1; index <= lastYear * 12 + lastMonth - 1; index++) {
    const year = Math.floor(index / 12)
    const month = index % 12 + 1
    const range = monthBounds(year, month, calendar)
    if (range) months.set(index, { start: range.start < start ? start : range.start, end: range.end > end ? end : range.end })
  }
  return months
}

export function parseYear(value: string, calendar: TimelineSettings['calendar']) {
  const normalized = englishDigits(value.trim())
  if (!/^\d{1,4}$/.test(normalized)) return undefined
  const year = Number(normalized)
  return yearBounds(year, calendar) ? year : undefined
}

export function yearCalendar(settings: TimelineSettings) {
  return settings.yearCalendar ?? settings.calendar
}

export function timelineYearSpan(settings: TimelineSettings, calendar = yearCalendar(settings)) {
  return { first: dateParts(settings.start, calendar)[0], last: dateParts(settings.end, calendar)[0] }
}

export function eventEnd(event: TimelineEvent) {
  return (event.annual && yearBounds(event.annual.year, event.annual.calendar)?.end) || event.end || event.start
}

export function editableDate(iso: string, settings: TimelineSettings) {
  if (!iso) return ''
  const [year, month, day] = dateParts(iso, settings.calendar)
  return numeral(`${String(year).padStart(4, '0')}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`, settings.numerals)
}

export function parseEditableDate(value: string, calendar: TimelineSettings['calendar']) {
  const normalized = englishDigits(value.trim()).replaceAll('/', '-')
  if (calendar === 'persian') {
    const parts = /^(\d{1,4})-(\d{1,2})-(\d{1,2})$/.exec(normalized)
    return parts ? fromPersianDate(Number(parts[1]), Number(parts[2]), Number(parts[3])) : undefined
  }
  const parts = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(normalized)
  if (!parts || parts[1] === '0000') return undefined
  const iso = `${parts[1]}-${parts[2].padStart(2, '0')}-${parts[3].padStart(2, '0')}`
  const date = utcDate(iso)
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === iso ? iso : undefined
}

const formatters = new Map<string, Intl.DateTimeFormat>()

export function formatDate(value: string, settings: TimelineSettings, language: Language, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  const locale = `${language}-u-ca-${settings.calendar === 'persian' ? 'persian' : 'gregory'}-nu-${settings.numerals === 'fa' ? 'arabext' : 'latn'}`
  const key = `${locale}:${JSON.stringify(options)}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })
    formatters.set(key, formatter)
  }
  return formatter.format(utcDate(value))
}

export function formatTimelineMonth(value: string, settings: TimelineSettings, language: Language) {
  const [year] = dateParts(value, settings.calendar)
  return `${formatDate(value, settings, language, { month: 'long' })} ${numeral(year, language)}`
}

export function formatEventDate(event: TimelineEvent, settings: TimelineSettings, language: Language, options?: Intl.DateTimeFormatOptions) {
  if (!event.annual) return formatDate(event.start, settings, language, options)
  const year = numeral(event.annual.year, language)
  if (language === 'en') return year
  return `${year} ${event.annual.calendar === 'persian' ? 'شمسی' : 'میلادی'}`
}

export function quarter(value: string, settings: TimelineSettings) {
  const [year, month] = dateParts(value, settings.calendar)
  return { year, number: Math.ceil(month / 3) }
}

export function groupLabel(value: string, settings: TimelineSettings, language: Language) {
  switch (settings.grouping) {
    case 'annual': return numeral(dateParts(value, yearCalendar(settings))[0], language)
    case 'monthly': return formatDate(value, settings, language, { month: 'short' }).toLocaleUpperCase(language)
    case 'quarterly': {
      const { number } = quarter(value, settings)
      return language === 'fa' ? `فصل ${numeral(number, settings.numerals)}` : `Q${numeral(number, settings.numerals)}`
    }
    case 'weekly': {
      const date = utcDate(value)
      const [year] = dateParts(value, settings.calendar)
      const first = settings.calendar === 'persian' ? fromPersianDate(year, 1, 1) : `${String(year).padStart(4, '0')}-01-01`
      const week = first ? Math.floor((date.getTime() - utcDate(first).getTime()) / (7 * dayMs)) + 1 : 1
      return language === 'fa' ? `هفته ${numeral(week, settings.numerals)}` : `WK ${numeral(week, settings.numerals)}`
    }
    case 'exact': return formatDate(value, settings, language)
    case 'milestones': return ''
  }
}
