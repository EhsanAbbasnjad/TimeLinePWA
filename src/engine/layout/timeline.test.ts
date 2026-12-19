import { describe, expect, it } from 'vitest'
import { demoProject, growthDemoProject, localizeLegacyDemo, newProject } from '../../features/projects/defaults'
import { projectSchema, templates } from '../../types/timeline'
import { dateParts, editableDate, formatEventDate, fromPersianDate, monthBounds, parseEditableDate, parseYear, yearBounds } from '../../utils/dates'
import { calculateTimeline } from './timeline'
import { wrapText } from './metrics'

describe('timeline layout', () => {
  it.each([1, 5, 12, 24, 50])('lays out %i milestones in date order in both directions', (size) => {
    const project = demoProject()
    project.settings.direction = 'ltr'
    project.events = Array.from({ length: size }, (_, i) => ({
      ...project.events[i % 12], id: String(i), start: `2027-01-${String(Math.floor(i / 2) + 1).padStart(2, '0')}`,
    })).reverse()
    const ltr = calculateTimeline(project, 'en')
    const rtl = calculateTimeline({ ...project, settings: { ...project.settings, direction: 'rtl' } }, 'fa')
    expect(ltr.nodes).toHaveLength(size)
    expect(ltr.segments).toHaveLength(size + 1)
    expect(new Set(ltr.nodes.map(({ x, y }) => `${x},${y}`)).size).toBe(size)
    expect(new Set(ltr.nodes.map(({ y }) => y)).size).toBe(Math.ceil(size / 4))
    expect(ltr.nodes.map(({ event }) => event.start)).toEqual(ltr.nodes.map(({ event }) => event.start).sort())
    ltr.nodes.forEach(({ x, y }, i) => {
      expect(x + rtl.nodes[i].x).toBeCloseTo(ltr.width)
      expect(y).toBe(rtl.nodes[i].y)
      expect(y).toBeLessThan(ltr.height - project.appearance.padding)
    })
  })

  it('keeps long labels within their cells and grows the canvas for long descriptions', () => {
    const project = demoProject()
    project.events = project.events.map((event) => ({ ...event, title: 'A title'.repeat(12), description: 'A long description of this particular milestone. '.repeat(12) }))
    const normal = calculateTimeline(project, 'en')
    const expanded = calculateTimeline({ ...project, appearance: { ...project.appearance, descriptions: true, alternate: true } }, 'en')
    expect(expanded.height).toBeGreaterThan(normal.height)
    expect(expanded.nodes[0].descriptions.length).toBeGreaterThan(10)
    expect(wrapText('supercalifragilistic', 36, 16).join('')).toBe('supercalifragilistic')
  })

  it.each(templates)('renders %s with the same project data', (template) => {
    const project = demoProject()
    const result = calculateTimeline({ ...project, template }, 'en')
    expect(result.nodes.map(({ event }) => event.id)).toEqual(project.events.map(({ id }) => id))
    expect(result.segments.every(({ d }) => !d.includes('NaN'))).toBe(true)
  })

  it('filters hidden categories while retaining an explicit milestone color', () => {
    const project = demoProject()
    project.events[1].color = '#112233'
    project.categories[1].visible = false
    const result = calculateTimeline(project, 'en')
    expect(result.nodes.some(({ event }) => event.categoryId === project.categories[1].id)).toBe(false)
    expect(result.nodes[1].color).toBe('#112233')
    expect(result.nodes[1].pathColor).not.toBe('#112233')
  })

  it('changes the actual rows when changing nodes per row', () => {
    const project = demoProject()
    project.appearance.columns = 3
    expect(new Set(calculateTimeline(project, 'en').nodes.map(({ y }) => y)).size).toBe(4)
  })

  it('groups growth milestones by year and grows enough for long card descriptions', () => {
    const project = growthDemoProject()
    const layout = calculateTimeline(project, 'fa')
    expect(layout.growth?.sections.map(({ label, entries }) => [label, entries.length])).toEqual([['۲۰۲۳', 4], ['۲۰۲۴', 3]])
    expect(layout.growth?.pills).toHaveLength(4)
    expect(layout.nodes[0].x).toBeGreaterThan(layout.width / 2)
    const reversed = calculateTimeline({ ...project, settings: { ...project.settings, direction: 'ltr' } }, 'fa')
    expect(layout.nodes[0].x + reversed.nodes[0].x).toBeCloseTo(layout.width)
    project.events[0].description = 'شرح مفصل نقطه عطف و نتایج پروژه '.repeat(24)
    const expanded = calculateTimeline(project, 'fa')
    expect(expanded.height).toBeGreaterThan(layout.height)
    expect(expanded.nodes[1].y).toBeGreaterThan(layout.nodes[1].y)
  })

  it('keeps defined annual sections with no events and displays day-level dates in Persian', () => {
    const project = growthDemoProject()
    project.events = [project.events[0]]
    const layout = calculateTimeline(project, 'fa')
    expect(layout.growth?.sections.map(({ label, entries }) => [label, entries.length])).toEqual([['۲۰۲۳', 1], ['۲۰۲۴', 0]])
    expect(layout.nodes[0].date).toBe('۲۲ بهمن ۱۴۰۱')
  })

  it('keeps year headings in Persian while retaining a calendar year for each section', () => {
    const project = growthDemoProject()
    project.settings.numerals = 'en'
    const sections = calculateTimeline(project, 'fa').growth?.sections
    expect(sections?.map(({ label, annual }) => [label, annual?.year])).toEqual([['۲۰۲۳', 2023], ['۲۰۲۴', 2024]])
  })

  it('creates Persian month sections across Nowruz and keeps year-only milestones separate', () => {
    const project = growthDemoProject()
    project.settings = { ...project.settings, grouping: 'monthly', start: '2024-03-19', end: '2024-05-22' }
    project.events = [
      { ...project.events[0], start: '2024-03-20' },
      { ...project.events[1], start: '2024-01-01', annual: { year: 2024, calendar: 'gregorian' } },
    ]
    const sections = calculateTimeline(project, 'fa').growth!.sections
    expect(sections.filter(({ month }) => month).map(({ label, entries }) => [label, entries.length])).toEqual([
      ['اسفند ۱۴۰۲', 0], ['فروردین ۱۴۰۳', 1], ['اردیبهشت ۱۴۰۳', 0], ['خرداد ۱۴۰۳', 0],
    ])
    expect(sections.find(({ month }) => !month)?.entries[0].node.event.annual?.year).toBe(2024)
    expect(sections.find(({ label }) => label === 'اسفند ۱۴۰۲')?.month).toEqual({ start: '2024-03-19', end: '2024-03-19' })
    expect(sections.at(-1)?.month).toEqual({ start: '2024-05-21', end: '2024-05-22' })
  })

  it('uses the date calendar to group months, including the end of a Gregorian leap February', () => {
    const project = growthDemoProject()
    project.settings = { ...project.settings, calendar: 'gregorian', grouping: 'monthly', start: '2024-02-01', end: '2024-03-07' }
    const sections = calculateTimeline(project, 'fa').growth!.sections
    expect(sections.map(({ month }) => month)).toEqual([
      { start: '2024-02-01', end: '2024-02-29' },
      { start: '2024-03-01', end: '2024-03-07' },
    ])
  })

  it('calculates complete month bounds at leap days and calendar year changes', () => {
    expect(monthBounds(1403, 12, 'persian')).toEqual({ start: '2025-02-19', end: '2025-03-20' })
    expect(monthBounds(1404, 1, 'persian')).toEqual({ start: '2025-03-21', end: '2025-04-20' })
    expect(monthBounds(2025, 1, 'gregorian')).toEqual({ start: '2025-01-01', end: '2025-01-31' })
    expect(monthBounds(9999, 12, 'gregorian')).toEqual({ start: '9999-12-01', end: '9999-12-31' })
  })

  it('reserves space above the serpentine node and wraps all paragraphs in the connected card', () => {
    const project = demoProject()
    const original = calculateTimeline(project, 'fa')
    const event = project.events[0]
    event.detailCard = true
    event.description = `${'این بخش متن توضیحی مفصل برای نقطه عطف است. '.repeat(60)}\n\nپاراگراف پایانی`
    const { nodes, width, height } = calculateTimeline(project, 'fa')
    const node = nodes[0]
    const card = node.detailCard!
    expect(card.lines).toContain('')
    expect(card.lines.at(-1)).toBe('پاراگراف پایانی')
    expect(card.y + card.height).toBeLessThan(node.y - project.appearance.nodeSize / 2)
    expect(card.x).toBeGreaterThan(0)
    expect(card.x + card.width).toBeLessThan(width)
    expect(height).toBeGreaterThan(original.height)
    expect(projectSchema.parse(JSON.parse(JSON.stringify(project))).events[0]).toMatchObject({ detailCard: true, description: event.description })
  })

  it.each(['growth', 'vertical'] as const)('leaves room before the next node for a %s description card', (template) => {
    const project = { ...growthDemoProject(), template }
    project.events[0].detailCard = true
    project.events[0].description = 'شرح مفصل برای این مرحله از برنامه. '.repeat(52)
    const { nodes } = calculateTimeline(project, 'fa')
    expect(nodes[0].detailCard!.y + nodes[0].detailCard!.height).toBeLessThan(nodes[1].y)
  })

  it('reflows a manually positioned description card when its own font grows', () => {
    const project = demoProject()
    const event = project.events[0]
    event.detailCard = true
    event.description = 'متن توضیحات چندپاراگرافی برای بررسی چیدمان. '.repeat(5)
    event.detailCardPlacement = { offsetX: -450, offsetY: 28, width: 280, height: 80 }
    const original = calculateTimeline(project, 'fa').nodes[0].detailCard!
    event.detailCardFontSize = 34
    event.detailCardColors = { text: '#unusable' }
    expect(projectSchema.safeParse(project).success).toBe(false)
    event.detailCardColors.text = '#432387'
    const edited = calculateTimeline(project, 'fa').nodes[0].detailCard!
    expect(edited.font).toBe(34)
    expect(edited.width).toBe(original.width)
    expect(edited.height).toBeGreaterThan(original.height)
    expect(projectSchema.parse(JSON.parse(JSON.stringify(project))).events[0]).toMatchObject({ detailCardFontSize: 34, detailCardColors: { text: '#432387' } })
  })

  it.each(['serpentine', 'growth'] as const)('preserves the milestone and routes the connector after moving and resizing a %s description card', (template) => {
    const project = { ...growthDemoProject(), template }
    const event = project.events[0]
    event.detailCard = true
    event.description = 'مراحل اجرای پروژه و توضیحات کامل هر نقطه عطف. '.repeat(5)
    const original = calculateTimeline(project, 'fa').nodes[0]
    event.detailCardPlacement = { offsetX: -470, offsetY: 72, width: 310, height: 290 }
    const edited = calculateTimeline(project, 'fa').nodes[0]
    const card = edited.detailCard!
    expect([edited.x, edited.y]).toEqual([original.x, original.y])
    expect(card.x - edited.x).toBeCloseTo(-470)
    expect(card.y - edited.y).toBeCloseTo(72)
    expect([card.width, card.height]).toEqual([310, 290])
    expect(Math.hypot(card.arrow.x - edited.x, card.arrow.y - edited.y)).toBeCloseTo(card.anchor.radius + 4)
    expect(card.connector).not.toContain('NaN')
    expect(projectSchema.parse(JSON.parse(JSON.stringify(project))).events[0].detailCardPlacement).toEqual(event.detailCardPlacement)
    event.detailCardPlacement.height = 60
    expect(calculateTimeline(project, 'fa').nodes[0].detailCard!.height).toBeGreaterThan(60)
  })

  it('uses the entire year to include year-only milestones in a shorter date range', () => {
    const project = growthDemoProject()
    const annual = { year: 2024, calendar: 'gregorian' } as const
    const event = { ...project.events[0], start: '2024-01-01', annual }
    project.events = [event]
    project.settings.start = '2024-03-01'
    const [node] = calculateTimeline(project, 'fa').nodes
    expect(node.date).toBe('۲۰۲۴ میلادی')
    expect(formatEventDate(event, project.settings, 'fa')).toBe('۲۰۲۴ میلادی')
    expect(projectSchema.parse(JSON.parse(JSON.stringify(project))).events[0].annual).toEqual(annual)
  })
})

describe('project files and calendar dates', () => {
  it('round-trips the demo as validated project JSON', () => {
    const project = demoProject()
    expect(projectSchema.parse(JSON.parse(JSON.stringify(project)))).toEqual(project)
  })

  it('converts Jalali dates and rejects an impossible day', () => {
    expect(fromPersianDate(1403, 1, 1)).toBe('2024-03-20')
    expect(dateParts('2024-03-20', 'persian')).toEqual([1403, 1, 1])
    expect(fromPersianDate(1403, 7, 31)).toBeUndefined()
  })

  it('edits Gregorian dates in Persian digits and rejects impossible dates', () => {
    expect(editableDate('2024-07-14', { ...growthDemoProject().settings, calendar: 'gregorian' })).toBe('۲۰۲۴/۰۷/۱۴')
    expect(editableDate('2024-07-14', growthDemoProject().settings)).toBe('۱۴۰۳/۰۴/۲۴')
    expect(parseEditableDate('۲۰۲۴/۷/۱۴', 'gregorian')).toBe('2024-07-14')
    expect(parseEditableDate('۲۰۲۳/۲/۲۹', 'gregorian')).toBeUndefined()
  })

  it('accepts Persian and English year digits for Gregorian and Solar Hijri ranges', () => {
    expect(parseYear('۲۰۲۳', 'gregorian')).toBe(2023)
    expect(parseYear('2024', 'gregorian')).toBe(2024)
    expect(parseYear('۱۴۰۳', 'persian')).toBe(1403)
    expect(parseYear('۰۰۰۰', 'persian')).toBeUndefined()
    expect(yearBounds(1403, 'persian')).toEqual({ start: '2024-03-20', end: '2025-03-20' })
  })

  it('starts fresh Persian projects with a full Solar Hijri year', () => {
    const project = newProject('نمونه', 1405)
    expect(project.settings).toMatchObject({ calendar: 'persian', direction: 'rtl', numerals: 'fa', year: 1405 })
    expect(dateParts(project.settings.start, 'persian')).toEqual([1405, 1, 1])
    expect(dateParts(project.settings.end, 'persian').slice(0, 2)).toEqual([1405, 12])
  })

  it('localizes a legacy starter without replacing custom milestone text', () => {
    const project = demoProject()
    project.name = 'Annual Roadmap'
    project.settings.title = '2027 Roadmap'
    project.events[0].title = 'My custom milestone'
    project.events[1].title = 'Discovery'
    const localized = localizeLegacyDemo(project)
    expect(localized.events[0].title).toBe('My custom milestone')
    expect(localized.events[1].title).toBe('شناخت نیازها')
    expect(localizeLegacyDemo(localized)).toBe(localized)
  })
})
