import type { Language, TimelineEvent, TimelineProject } from '../../types/timeline'
import { dateParts, formatEventDate, numeral, yearCalendar } from '../../utils/dates'
import { approximateWidth, colorAt, wrapText } from './metrics'
import { detailCardContent, detailCardFontSize, layoutPlacedDetailCards, sideDetailCard } from './detailCard'
import type { LayoutNode, TimelineLayout } from './timeline'

interface GrowthEntry { node: LayoutNode; height: number }
interface GrowthYear { year: string; yearNumber: number; range: string; baseline: number; bottom: number; entries: GrowthEntry[] }
interface LegendPill { id: string; name: string; label: string; color: string; x: number; y: number; width: number }

export interface GrowthDetails {
  sections: GrowthYear[]
  pills: LegendPill[]
  inset: number
  fontSize: number
  detailSize: number
  iconSize: number
}

export function calculateGrowth(project: TimelineProject, events: TimelineEvent[], language: Language): TimelineLayout {
  const { appearance: a, settings } = project
  const inset = a.padding
  const width = Math.max(a.width, inset * 2 + 320)
  const rtl = settings.direction === 'rtl'
  const x = (distance: number) => rtl ? width - distance : distance
  const titleSize = Math.max(34, a.fontSize * 2.45)
  const fontSize = Math.max(19, a.fontSize * 1.33)
  const detailSize = Math.max(15, a.fontSize)
  const iconSize = a.iconSize + 2
  const header = {
    titles: wrapText(settings.title, width - inset * 2, titleSize),
    subtitles: wrapText(settings.subtitle, width - inset * 2, detailSize + 1),
    titleSize, y: inset + titleSize * .7, date: '',
  }
  const categoryById = new Map(project.categories.map((category) => [category.id, category]))
  const calendar = yearCalendar(settings)
  const dateOptions: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: settings.calendar === calendar ? undefined : 'numeric' }
  const byYear = new Map<number, { event: TimelineEvent; quarter: number }[]>()
  if (settings.grouping === 'annual') {
    const [first] = dateParts(settings.start, calendar)
    const [last] = dateParts(settings.end, calendar)
    for (let year = first; year <= last; year++) byYear.set(year, [])
  }
  for (const event of events) {
    const anchor = event.annual && event.start < settings.start ? settings.start : event.start
    const [year, month] = dateParts(anchor, calendar)
    const items = byYear.get(year) ?? []
    items.push({ event, quarter: Math.ceil(month / 3) })
    byYear.set(year, items)
  }
  const properties = header.titles.length || header.subtitles.length
  let cursor = inset + (properties ? header.titles.length * (titleSize + 5) + header.subtitles.length * (detailSize + 8) + 32 : 4)
  let index = 0
  const nodes: LayoutNode[] = []
  const sections: GrowthYear[] = []
  const innerWidth = width - inset * 2
  const dateWidth = Math.min(175, innerWidth * .30)
  const labelWidth = innerWidth - iconSize - dateWidth - 35
  const quarterName = (value: number) => language === 'fa' ? `فصل ${numeral(value, settings.numerals)}` : `Q${numeral(value, settings.numerals)}`
  const annualLabel = language === 'fa' ? (calendar === 'persian' ? 'سال شمسی' : 'سال میلادی') : (calendar === 'persian' ? 'Solar Hijri year' : 'Gregorian year')
  for (const [year, items] of [...byYear.entries()].sort(([a], [b]) => a - b)) {
    const quarters = items.filter(({ event }) => !event.annual).map(({ quarter }) => quarter)
    const quarterStart = Math.min(...quarters)
    const quarterEnd = Math.max(...quarters)
    const baseline = cursor + 14
    cursor += 54
    const entries = items.map(({ event }): GrowthEntry => {
      const category = event.categoryId ? categoryById.get(event.categoryId) : undefined
      const categoryColor = a.colorMode === 'category' ? category?.color : undefined
      const gradientColor = a.colorMode === 'gradient' ? colorAt(a.gradient, index / Math.max(1, events.length - 1)) : undefined
      const color = event.color || categoryColor || gradientColor || a.pathColor
      const titles = wrapText(event.title, labelWidth, fontSize)
      const detail = event.detailCard && event.description.trim()
      const descriptions = a.descriptions && !detail ? wrapText(event.description, labelWidth, detailSize) : []
      const node: LayoutNode = {
        event, category, color, pathColor: color, x: x(inset + iconSize / 2), y: cursor,
        date: formatEventDate(event, settings, language, dateOptions), group: '', titles, descriptions,
        side: 1, labelX: x(inset + iconSize + 18), anchor: 'start',
      }
      if (detail) {
        const content = detailCardContent(event.description, Math.min(620, labelWidth), detailCardFontSize(project, event))
        const top = node.y + titles.length * (fontSize + 5) + 2
        node.detailCard = sideDetailCard(content, { x: node.x, y: node.y, radius: iconSize / 2 }, node.labelX, top, rtl)
      }
      const textHeight = titles.length * (fontSize + 5) + descriptions.length * (detailSize + 5)
      const cardHeight = node.detailCard ? node.detailCard.y + node.detailCard.height - node.y : 0
      const height = Math.max(iconSize + 12, Math.max(textHeight, cardHeight) + a.nodeGap * .7)
      cursor += height
      index += 1
      nodes.push(node)
      return { node, height }
    })
    if (!entries.length) cursor += detailSize + 4
    const range = settings.grouping === 'annual' || !quarters.length ? annualLabel
      : quarterStart === quarterEnd ? quarterName(quarterStart) : `${quarterName(quarterStart)} ${language === 'fa' ? 'تا' : '–'} ${quarterName(quarterEnd)}`
    sections.push({ year: numeral(year, language), yearNumber: year, range,
      baseline, bottom: cursor - 2, entries })
    cursor += Math.max(24, a.rowGap / 5)
  }
  if (!sections.length) cursor += 135

  const pills: LegendPill[] = []
  const pillWidth = width - inset * 2
  const pillSize = detailSize - 1
  let filled = 0
  let row = 0
  for (const category of a.legend ? project.categories.filter((item) => item.visible) : []) {
    const [first, ...others] = wrapText(category.name, pillWidth - 68, pillSize)
    const label = others.length ? `${first}…` : first
    const span = Math.ceil(approximateWidth(label, pillSize) + 52)
    if (filled + span > pillWidth) { filled = 0; row += 1 }
    const start = x(inset + filled)
    pills.push({ ...category, label, x: rtl ? start - span : start, y: row * 37, width: span })
    filled += span + 10
  }
  const legendHeight = pills.length ? (row + 1) * 37 : 0
  const naturalHeight = Math.ceil(Math.max(a.height, cursor + inset + legendHeight))
  const height = layoutPlacedDetailCards(nodes, { width, height: naturalHeight })
  pills.forEach((pill) => { pill.y += height - inset - legendHeight })
  return { width, height, header, nodes, segments: [], arrows: [], markers: [], legend: [], vertical: true,
    growth: { sections, pills, inset, fontSize, detailSize, iconSize } }
}
