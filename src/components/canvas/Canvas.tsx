import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { CalendarDays, CalendarPlus, Crosshair, Expand, Hand, LayoutGrid, Maximize, Minus, MousePointer2, Plus, Route, Shrink } from 'lucide-react'
import type { TimelineLayout } from '../../engine/layout/timeline'
import { TimelineSvg } from '../../engine/renderers/TimelineSvg'
import { MilestoneCards } from '../../features/events/MilestoneCards'
import { useLanguage } from '../../locales/studio'
import type { AnnualDate, DetailCardPlacement, Selection, TimelineEvent, TimelineProject } from '../../types/timeline'
import { formatTimelineMonth, numeral, timelineMonths, timelineYearSpan, yearBounds, yearCalendar } from '../../utils/dates'
import type { DateRange } from '../../utils/dates'
import { Button, IconButton, SelectField } from '../ui/controls'

export type RevealedPeriod = { type: 'year'; value: AnnualDate } | { type: 'month'; start: string }

interface Props {
  project: TimelineProject
  layout: TimelineLayout
  selection: Selection
  preview: boolean
  cards: boolean
  onToggleCards: () => void
  onAddCard: () => void
  onAddYear: () => void
  onAddMonth: () => void
  revealedPeriod: RevealedPeriod | null
  onAddForYear: (annual: AnnualDate) => void
  onAddForMonth: (month: DateRange) => void
  onGrowthGrouping: (grouping: 'annual' | 'monthly') => void
  onEditCard: (event: TimelineEvent) => void
  onDetailCardPlacement: (id: string, placement: DetailCardPlacement) => void
  onSelect: (id: string) => void
  onTitle: () => void
  onNotice: (text: string) => void
}

export function Canvas({ project, layout, selection, preview, cards, onToggleCards, onAddCard, onAddYear, onAddMonth, revealedPeriod, onAddForYear, onAddForMonth, onGrowthGrouping, onEditCard, onDetailCardPlacement, onSelect, onTitle, onNotice }: Props) {
  const { language, t } = useLanguage()
  const pane = useRef<HTMLElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const drag = useRef<{ pointer: number; x: number; y: number; scrollX: number; scrollY: number } | null>(null)
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 })
  const [zoom, setZoom] = useState<number | null>(null)
  const [hand, setHand] = useState(false)
  const [moving, setMoving] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const annualCalendar = yearCalendar(project.settings)
  const isEditingTimeline = !preview && !cards
  const monthly = Boolean(layout.growth && project.settings.grouping === 'monthly')
  const yearControls = isEditingTimeline && !layout.growth && project.settings.grouping === 'annual'
  const monthControls = isEditingTimeline && !layout.growth && project.settings.grouping === 'monthly'
  const months = useMemo(() => monthControls ? Array.from(timelineMonths(project.settings).values()) : [], [monthControls, project.settings])
  const { first, last } = timelineYearSpan(project.settings, annualCalendar)
  const firstYear = Math.max(1, first)
  const lastYear = Math.min(annualCalendar === 'persian' ? 9377 : 9999, last)
  const revealedYear = revealedPeriod?.type === 'year' ? revealedPeriod.value : undefined
  const revealedRange = monthly && revealedYear ? yearBounds(revealedYear.year, revealedYear.calendar) : undefined
  const revealMonth = revealedPeriod?.type === 'month' ? revealedPeriod.start
    : revealedRange && layout.growth?.sections.find(({ month }) => month && month.end >= revealedRange.start && month.start <= revealedRange.end)?.month?.start
  useEffect(() => {
    if (!revealedYear && !revealMonth) return
    const frame = requestAnimationFrame(() => {
      const selector = revealMonth ? `[data-add-card-month="${revealMonth}"]` : `[data-add-card-year="${revealedYear?.year}"]`
      const target = pane.current?.querySelector<HTMLButtonElement>(selector)
      target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [revealedYear, revealMonth])
  useEffect(() => {
    const element = viewport.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setDimensions({ width: entry.contentRect.width, height: entry.contentRect.height }))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const change = () => setFullscreen(document.fullscreenElement === pane.current)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  useEffect(() => {
    const element = paper.current
    if (!element || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let active = true
    let revert: (() => void) | undefined
    void import('gsap').then(({ gsap }) => {
      if (!active) return
      const entrance = gsap.from(element, { opacity: 0, y: 7, duration: 0.26, ease: 'power2.out', clearProps: 'opacity,transform' })
      revert = () => { entrance.revert() }
    }).catch(() => { /* Keep the canvas visible if motion cannot load. */ })
    return () => { active = false; revert?.() }
  }, [project.id])

  const padding = dimensions.width > 600 ? 33 : dimensions.width > 400 ? 23 : 12
  const widthFit = dimensions.width ? Math.max(.02, Math.min(1, (dimensions.width - padding * 2) / layout.width)) : .65
  const fit = dimensions.height ? Math.max(.02, Math.min(widthFit, (dimensions.height - padding * 2) / layout.height)) : widthFit
  const scale = zoom ?? (monthly ? widthFit : fit)
  const stageWidth = Math.max(dimensions.width, layout.width * scale + padding * 2)
  const stageHeight = Math.max(dimensions.height, layout.height * scale + padding * 2)
  const begin = (event: PointerEvent<HTMLDivElement>) => {
    if (!(event.button === 1 || (hand && event.button === 0))) return
    event.preventDefault()
    const element = event.currentTarget
    element.setPointerCapture(event.pointerId)
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, scrollX: element.scrollLeft, scrollY: element.scrollTop }
    setMoving(true)
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current
    if (!state || state.pointer !== event.pointerId) return
    event.currentTarget.scrollTo(state.scrollX - event.clientX + state.x, state.scrollY - event.clientY + state.y)
  }
  const end = () => { drag.current = null; setMoving(false) }
  const changeZoom = (direction: 1 | -1) => setZoom(Math.max(.04, Math.min(4, Math.round((scale + direction * .15) * 100) / 100)))
  const fitView = () => { setZoom(monthly ? fit : null); viewport.current?.scrollTo(0, 0) }
  const setGrouping = (grouping: 'annual' | 'monthly') => {
    setZoom(null)
    viewport.current?.scrollTo(0, 0)
    onGrowthGrouping(grouping)
  }
  const goToMonth = (start: string) => {
    const element = viewport.current
    const month = element?.querySelector(`[data-timeline-month="${start}"]`)
    if (element && month) element.scrollTop += month.getBoundingClientRect().top - element.getBoundingClientRect().top - 16
  }
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === pane.current) await document.exitFullscreen()
      else if (pane.current) await pane.current.requestFullscreen()
    } catch { onNotice(t('Unable to enter fullscreen')) }
  }
  const heading = t(preview ? 'Preview' : cards ? 'Milestone cards' : 'Canvas')
  const viewLabel = t(cards ? 'Timeline canvas' : 'Milestone cards')
  const addMonth = <Button icon={CalendarDays} className="canvas-add-month" onClick={() => { setHand(false); onAddMonth() }}>{t('Add month')}</Button>
  return <main className="canvas-pane" id="canvas" ref={pane} tabIndex={-1} aria-label={heading}>
    <header className="canvas-header"><div className="canvas-heading"><span className="canvas-heading-icon">
      {cards ? <LayoutGrid size={16} aria-hidden="true" /> : <Crosshair size={16} aria-hidden="true" />}</span>
      <h1>{heading}</h1>{!cards && <><span className="canvas-header-divider" /><span className="canvas-project-name">{project.name}</span></>}</div>
      <div className="canvas-header-actions">
        {!preview && <><Button icon={cards ? Route : LayoutGrid} aria-label={viewLabel} title={viewLabel} className="canvas-view-button" onClick={onToggleCards}><span>{viewLabel}</span></Button>
          {!cards && <Button icon={CalendarPlus} className="canvas-add-year" onClick={() => { setHand(false); onAddYear() }}>{t('Add year')}</Button>}
          <Button icon={Plus} variant="primary" className="canvas-add-card" onClick={onAddCard}>{t('Add card')}</Button></>}
        <IconButton icon={fullscreen ? Shrink : Maximize} className="canvas-fullscreen" label={t(fullscreen ? 'Exit fullscreen' : 'Fullscreen')} onClick={toggleFullscreen} />
      </div>
    </header>
    {isEditingTimeline && layout.growth && <div className="canvas-year-bar growth-view-bar">
      <div className="growth-grouping" role="group" aria-label={t('Grouping')}>
        <Button variant="quiet" aria-pressed={!monthly} onClick={() => setGrouping('annual')}>{t('Year by year')}</Button>
        <Button variant="quiet" aria-pressed={monthly} onClick={() => setGrouping('monthly')}>{t('Month by month')}</Button>
      </div>
      <div className="growth-month-actions">
        {monthly && <SelectField aria-label={t('Go to month')} value="" onChange={(event) => goToMonth(event.target.value)}>
          <option value="" disabled>{t('Go to month')}</option>
          {layout.growth.sections.map(({ id, month, label }) => month && <option key={id} value={month.start}>{label}</option>)}
        </SelectField>}
        {addMonth}
      </div>
    </div>}
    {isEditingTimeline && !layout.growth && <div className="canvas-year-bar canvas-period-bar">
      {addMonth}
      {yearControls && <div className="canvas-period-list" role="group" aria-label={t('Annual range')}>
        {Array.from({ length: Math.max(0, lastYear - firstYear + 1) }, (_, index) => {
          const year = firstYear + index
          const label = numeral(year, language)
          return <Button key={year} icon={Plus} className="canvas-year-chip" data-add-card-year={year} title={`${t('Add card')} · ${label}`}
            aria-label={language === 'fa' ? `افزودن کارت برای سال ${label}` : `Add card for ${label}`} onClick={() => onAddForYear({ year, calendar: annualCalendar })}>{label}</Button>
        })}
      </div>}
      {monthControls && <div className="canvas-period-list" role="group" aria-label={t('Monthly range')}>
        {months.map((month) => {
          const label = formatTimelineMonth(month.start, project.settings, language)
          return <Button key={month.start} icon={Plus} className="canvas-year-chip" data-add-card-month={month.start}
            aria-label={language === 'fa' ? `افزودن کارت برای ${label}` : `Add card for ${label}`} onClick={() => onAddForMonth(month)}>{label}</Button>
        })}
      </div>}
    </div>}
    {cards && <MilestoneCards project={project} selected={selection?.type === 'event' ? selection.id : undefined} onEdit={onEditCard} onAdd={onAddCard} />}
    <div className={`canvas-viewport${cards ? ' is-hidden' : ''}${hand ? ' pan-mode' : ''}${moving ? ' panning' : ''}`} dir="ltr" ref={viewport} onPointerDown={begin}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <div className="canvas-stage" style={{ width: stageWidth, height: stageHeight }}>
        <div className="canvas-paper" ref={paper} style={{ width: layout.width * scale, height: layout.height * scale }}>
          <TimelineSvg project={project} language={language} calculatedLayout={layout} selected={!preview && selection?.type === 'event' ? selection.id : undefined}
            onSelect={preview || hand ? undefined : (node) => onSelect(node.event.id)} onAddForYear={preview || hand ? undefined : onAddForYear}
            onAddForMonth={preview || hand ? undefined : onAddForMonth}
            onDetailCardPlacement={preview || hand ? undefined : onDetailCardPlacement}
            onTitle={preview || hand ? undefined : onTitle} />
        </div>
      </div>
    </div>
    {!cards && <footer className="canvas-footer"><span className="canvas-size"><bdi>{numeral(layout.width, language)} × {numeral(layout.height, language)}</bdi> {t('Pixels')}</span>
      <div className="canvas-controls" role="group" aria-label={t('Canvas controls')}>
        <IconButton icon={MousePointer2} label={t('Select')} aria-pressed={!hand} onClick={() => setHand(false)} />
        <IconButton icon={Hand} label={t('Pan')} aria-pressed={hand} onClick={() => setHand(true)} /><span className="tool-divider" />
        <IconButton icon={Minus} label={t('Zoom out')} disabled={scale <= .04} onClick={() => changeZoom(-1)} />
        <span className="zoom-number">{numeral(Math.round(scale * 100), language)}%</span>
        <IconButton icon={Plus} label={t('Zoom in')} disabled={scale >= 4} onClick={() => changeZoom(1)} /><span className="tool-divider" />
        <IconButton icon={Expand} label={t('Fit to view')} onClick={fitView} />
      </div><span className="canvas-count">{numeral(layout.nodes.length, language)} {t('Milestones').toLocaleLowerCase(language)}</span>
    </footer>}
  </main>
}
