import type { Language, TimelineCategory, TimelineEvent, TimelineProject } from '../../types/timeline'
import { dateParts, eventEnd, formatDate, formatEventDate, groupLabel, numeral, quarter, yearCalendar } from '../../utils/dates'
import { calculateGrowth } from './growth'
import type { GrowthDetails } from './growth'
import { approximateWidth, colorAt, wrapText } from './metrics'
import { detailCardContent, detailCardFontSize, layoutPlacedDetailCards, sideDetailCard } from './detailCard'
import type { DetailCardContent, DetailCardLayout } from './detailCard'

export interface Point { x: number; y: number }
export interface LayoutNode extends Point {
  event: TimelineEvent
  category?: TimelineCategory
  color: string
  pathColor: string
  date: string
  group: string
  titles: string[]
  descriptions: string[]
  side: 1 | -1
  labelX: number
  anchor: 'middle' | 'start' | 'end'
  detailCard?: DetailCardLayout
}
export interface LayoutSegment { d: string; from: Point; to: Point; startColor: string; endColor: string }
export interface TimelineLayout {
  width: number
  height: number
  header: { titles: string[]; subtitles: string[]; date: string; titleSize: number; y: number }
  nodes: LayoutNode[]
  segments: LayoutSegment[]
  arrows: (Point & { angle: number })[]
  markers: (Point & { text: string })[]
  legend: (TimelineCategory & { x: number; y: number })[]
  vertical: boolean
  growth?: GrowthDetails
}

const number = (value: number) => Math.round(value * 100) / 100

export function visibleEvents(project: TimelineProject, ignoreSort = false): TimelineEvent[] {
  const hidden = new Set(project.categories.filter((category) => !category.visible).map((category) => category.id))
  const events = project.events.filter((event) => (!event.categoryId || !hidden.has(event.categoryId))
    && eventEnd(event) >= project.settings.start && event.start <= project.settings.end)
  return !ignoreSort && project.settings.sort === 'date' ? events.sort((a, b) => a.start.localeCompare(b.start)) : events
}

function splitRows(events: TimelineEvent[], columns: number, project: TimelineProject) {
  const rows: TimelineEvent[][] = []
  const annual = project.settings.grouping === 'annual' && project.template !== 'horizontal'
  let previousPeriod = ''
  for (const event of events) {
    const [year, month] = dateParts(event.start, annual ? yearCalendar(project.settings) : project.settings.calendar)
    const key = annual ? String(year) : `${year}-${Math.ceil(month / 3)}`
    if (!rows.length || rows.at(-1)?.length === columns || ((annual || project.template === 'quarterly') && previousPeriod !== key)) rows.push([])
    rows.at(-1)?.push(event)
    previousPeriod = key
  }
  return rows
}

export function calculateTimeline(project: TimelineProject, language: Language): TimelineLayout {
  const { appearance: a, settings, template } = project
  const events = visibleEvents(project)
  if (template === 'growth') return calculateGrowth(project, events, language)
  const rtl = settings.direction === 'rtl'
  const vertical = template === 'vertical'
  const straight = template === 'horizontal'
  const curved = template === 'curved'
  const hasDetailCards = events.some((event) => event.detailCard && event.description.trim())
  const detailWidth = Math.max(260, Math.min(350, a.fontSize * 16))
  const radius = a.nodeSize / 2
  const columns = vertical ? 1 : straight ? Math.max(1, events.length) : Math.min(a.columns, Math.max(1, events.length))
  const margin = a.padding + Math.max(radius + 34, hasDetailCards && !vertical ? detailWidth / 2 : 0)
  const minCell = Math.max(a.nodeSize + a.nodeGap + 24, 166 * a.fontSize / 17 + a.nodeGap, hasDetailCards ? detailWidth + 18 : 0)
  const verticalWidth = hasDetailCards ? Math.max(560, a.padding * 2 + a.nodeSize + 88 + detailWidth) : 560
  const width = Math.ceil(Math.max(a.width, vertical ? verticalWidth : margin * 2 + minCell * columns - minCell / 2))
  const left = margin + Math.min(42, width * .035)
  const right = width - left
  const step = columns > 1 ? (right - left) / (columns - 1) : 0
  const labelWidth = vertical ? width - 2 * a.padding - a.nodeSize - 88 : Math.max(a.nodeSize + 38, Math.min(330, (step || width * .65) - Math.max(14, a.nodeGap)))
  const titleSize = Math.max(31, a.fontSize * 3.75)
  const [firstYear] = dateParts(settings.start, yearCalendar(settings))
  const [lastYear] = dateParts(settings.end, yearCalendar(settings))
  const yearLabel = firstYear === lastYear ? numeral(firstYear, language) : `${numeral(firstYear, language)} – ${numeral(lastYear, language)}`
  const header = {
    titles: wrapText(settings.title, width - a.padding * 2, titleSize),
    subtitles: wrapText(settings.subtitle, width - a.padding * 2, a.fontSize + 3),
    titleSize, y: a.padding + 17, date: settings.grouping === 'annual' ? yearLabel : `${formatDate(settings.start, settings, language, { month: 'short' })} – ${formatDate(settings.end, settings, language, { month: 'short', year: 'numeric' })}`,
  }
  const firstY = header.y + 44 + header.titles.length * (titleSize * 1.04) + header.subtitles.length * (a.fontSize + 10) + Math.max(52, a.nodeSize * .95)
  const categories = new Map(project.categories.map((category) => [category.id, category]))
  const nodes: LayoutNode[] = []
  const segments: LayoutSegment[] = []
  const arrows: TimelineLayout['arrows'] = []
  const markers: TimelineLayout['markers'] = []
  const legend: TimelineLayout['legend'] = []
  const mirror = (x: number) => rtl ? width - x : x
  const rowNodes: LayoutNode[][] = []
  const detailCards = new Map<string, DetailCardContent>()
  const verticalCardTop = (node: LayoutNode) => 21 + node.titles.length * (a.fontSize + 5)
  // Match SVG text positions when separating two rows with labels facing one another.
  function labelExtent(node: LayoutNode) {
    const detail = detailCards.get(node.event.id)
    if (vertical && detail) return Math.max(radius + 20, verticalCardTop(node) + detail.height)
    return a.nodeSize / 2 + 24 + Math.max(0, node.titles.length - 1) * (a.fontSize + 5)
      + (node.descriptions.length ? 9 + node.descriptions.length * (a.fontSize + 2) : 0) + a.fontSize
  }
  function aboveExtent(node: LayoutNode) {
    const detail = detailCards.get(node.event.id)
    if (!vertical && detail) return radius + 31 + detail.height
    return node.side === -1 ? labelExtent(node) : radius + 33
  }
  let y = firstY
  splitRows(events, columns, project).forEach((row, rowIndex) => {
    const forward = rowIndex % 2 === 0 || vertical
    const laidOut = row.map((event, column): LayoutNode => {
      const index = nodes.length + column
      const category = event.categoryId ? categories.get(event.categoryId) : undefined
      const pathColor = a.colorMode === 'gradient' ? colorAt(a.gradient, index / Math.max(1, events.length - 1))
        : a.colorMode === 'category' ? event.color || category?.color || a.pathColor
          : a.colorMode === 'manual' ? event.color || a.pathColor : a.pathColor
      const coordinate = vertical ? left : columns === 1 ? width / 2 : (forward ? left + column * step : right - column * step)
      const x = mirror(coordinate)
      const date = formatEventDate(event, settings, language)
      const group = event.annual ? numeral(event.annual.year, language) : groupLabel(event.start, settings, language)
      const detail = event.detailCard && event.description.trim()
      if (detail) detailCards.set(event.id, detailCardContent(event.description, vertical ? Math.min(labelWidth, Math.max(330, detailWidth)) : detailWidth, detailCardFontSize(project, event), vertical ? undefined : group || date))
      const side = !detail && !vertical && (template === 'alternating' || a.alternate) && column % 2 === 1 ? -1 : 1
      return {
        x, y, side, event, category, color: event.color || pathColor, pathColor, group, date: !event.annual && event.end ? `${date} – ${formatDate(event.end, settings, language)}` : date,
        titles: wrapText(event.title, labelWidth, a.fontSize),
        descriptions: a.descriptions && !detail ? wrapText(event.description, labelWidth, Math.max(12, a.fontSize - 2)) : [],
        labelX: vertical ? mirror(coordinate + a.nodeSize / 2 + 27) : x,
        anchor: vertical ? 'start' : 'middle',
      }
    })
    if (rowIndex === 0) y = Math.max(y, firstY + Math.max(0, ...laidOut.map(aboveExtent)) - radius - 33)
    if (rowIndex > 0) {
      const previous = rowNodes[rowIndex - 1]
      const below = Math.max(0, ...previous.filter((node) => node.side === 1).map(labelExtent))
      const above = Math.max(radius + 33, ...laidOut.map(aboveExtent))
      const needed = vertical ? Math.max(below + radius + 24, a.nodeSize + 20) : below + above + 15
      y = previous[0].y + Math.max(a.rowGap, needed)
    }
    laidOut.forEach((node) => {
      node.y = y
      const detail = detailCards.get(node.event.id)
      if (!detail) return
      if (vertical) {
        node.detailCard = sideDetailCard(detail, { x: node.x, y, radius }, node.labelX, y + verticalCardTop(node), rtl)
      } else {
        const bottom = y - radius - 31
        const tip = y - radius - 8
        node.detailCard = { ...detail, x: node.x - detail.width / 2, y: bottom - detail.height, anchor: { x: node.x, y, radius },
          connector: `M ${node.x} ${bottom} V ${tip}`, arrow: { x: node.x, y: tip, angle: 90 } }
      }
    })
    rowNodes.push(laidOut)
    nodes.push(...laidOut)
    if (template === 'quarterly' && settings.grouping !== 'annual' && laidOut.length) {
      const label = quarter(laidOut[0].event.start, settings).number
      markers.push({ x: mirror(a.padding), y: y - a.nodeSize / 2 - 40, text: language === 'fa' ? `فصل ${numeral(label, settings.numerals)}` : `Q${numeral(label, settings.numerals)}` })
    }
  })

  const cap = a.nodeSize / 2 + 28
  const xDirection = rtl ? -1 : 1
  const last = nodes.at(-1)
  if (nodes.length && last) {
    const first = nodes[0]
    const start = vertical ? { x: first.x, y: first.y - cap } : { x: first.x - xDirection * cap, y: first.y }
    const lastRowDirection = rowNodes.length % 2 === 0 ? -xDirection : xDirection
    const end = vertical ? { x: last.x, y: last.y + cap } : { x: last.x + lastRowDirection * cap, y: last.y }
    const line = (from: Point, to: Point) => `M ${from.x} ${from.y} L ${to.x} ${to.y}`
    const push = (from: Point, to: Point, startColor: string, endColor: string, d = line(from, to)) => segments.push({ d, from, to, startColor, endColor })
    push(start, first, first.pathColor, first.pathColor)
    let offset = 0
    rowNodes.forEach((row, rowIndex) => {
      const direction = rowIndex % 2 === 0 ? xDirection : -xDirection
      row.forEach((node, column) => {
        const next = nodes[offset + 1]
        offset += 1
        if (!next) return
        const color = node.pathColor
        if (vertical || column < row.length - 1) {
          const d = curved ? `M ${node.x} ${node.y} Q ${(node.x + next.x) / 2} ${node.y + 26 * (column % 2 ? -1 : 1)} ${next.x} ${next.y}` : undefined
          push(node, next, color, next.pathColor, d)
          arrows.push({ x: (node.x + next.x) / 2, y: (node.y + next.y) / 2 + (curved ? 13 * (column % 2 ? -1 : 1) : 0), angle: vertical ? 90 : direction === 1 ? 0 : 180 })
          return
        }
        const dy = next.y - node.y
        const bend = Math.max(16, Math.min(dy / 2, margin - a.padding / 2 - 22))
        const edge = columns === 1 ? node.x + direction * cap : direction > 0 ? right + 18 : left - 18
        const bendX = edge + direction * bend
        const d = `M ${node.x} ${node.y} H ${edge} Q ${bendX} ${node.y} ${bendX} ${node.y + bend} V ${next.y - bend} Q ${bendX} ${next.y} ${edge} ${next.y} H ${next.x}`
        push(node, next, color, next.pathColor, d)
        arrows.push({ x: bendX, y: (node.y + next.y) / 2, angle: 90 })
      })
    })
    push(last, end, last.pathColor, last.pathColor)
  }

  let bottom = last ? Math.max(last.y + (vertical ? cap : 0), ...nodes.map((node) => node.y + (node.side === 1 ? labelExtent(node) : a.nodeSize / 2 + 30))) : firstY + 105
  if (vertical && last) bottom = Math.max(bottom, last.y + labelExtent(last) + 10)
  const items = a.legend ? project.categories.filter((category) => category.visible) : []
  const legendRows: (TimelineCategory & { span: number })[][] = []
  let filled = 0
  for (const item of items) {
    const span = Math.min(width - a.padding * 2, approximateWidth(item.name, 15) + 48)
    if (!legendRows.length || filled + span > width - a.padding * 2) { legendRows.push([]); filled = 0 }
    legendRows.at(-1)?.push({ ...item, span })
    filled += span
  }
  const naturalHeight = Math.ceil(Math.max(a.height, bottom + a.padding + legendRows.length * 34 + (legendRows.length ? 38 : 0)))
  const height = layoutPlacedDetailCards(nodes, { width, height: naturalHeight })
  bottom = height - a.padding - legendRows.length * 34 + 14
  legendRows.forEach((row, index) => {
    let x = (width - row.reduce((sum, item) => sum + item.span, 0)) / 2 + 10
    row.forEach((category) => {
      legend.push({ ...category, x: number(mirror(x)), y: bottom + index * 34 })
      x += category.span
    })
  })
  return { width, height, header, nodes, segments, arrows, markers, legend, vertical }
}
