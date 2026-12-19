import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { arrayMove } from '@dnd-kit/sortable'
import { ChevronLeft, ChevronRight, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, SlidersHorizontal } from 'lucide-react'
import { Canvas } from '../components/canvas/Canvas'
import type { RevealedPeriod } from '../components/canvas/Canvas'
import { Sidebar } from '../components/editor/Sidebar'
import type { ItemAction, Panel } from '../components/editor/Sidebar'
import { SettingsFields } from '../components/editor/SettingsFields'
import { CategoryProperties, EventProperties } from '../components/properties/ItemProperties'
import { TimelineProperties } from '../components/properties/TimelineProperties'
import { Confirm, IconButton } from '../components/ui/controls'
import { calculateTimeline } from '../engine/layout/timeline'
import { applyTemplate, newCategory } from '../features/projects/defaults'
import { useLanguage } from '../locales/studio'
import { useStudio } from '../store/studio'
import type { AnnualDate, Selection, TimelineEvent, TimelineProject, TimelineSettings } from '../types/timeline'
import { dateParts, yearBounds, yearCalendar } from '../utils/dates'
import type { DateRange } from '../utils/dates'

type ItemType = 'category' | 'event'
const MilestoneCardDialog = lazy(() => import('../features/events/MilestoneCardDialog'))
const AddYearDialog = lazy(() => import('../features/events/AddYearDialog').then(({ AddYearDialog }) => ({ default: AddYearDialog })))
const AddMonthDialog = lazy(() => import('../features/events/AddMonthDialog'))

function ResizeHandle({ label, value, min, max, sign, onChange }: { label: string; value: number; min: number; max: number; sign: number; onChange: (value: number) => void }) {
  const start = useRef<{ position: number; width: number } | null>(null)
  const clamp = (width: number) => onChange(Math.min(max, Math.max(min, width)))
  const begin = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    start.current = { position: event.clientX, width: value }
  }
  return <div className="resize-handle" role="separator" aria-label={label} aria-valuenow={value} aria-valuemin={min} aria-valuemax={max} aria-orientation="vertical" tabIndex={0}
    onPointerDown={begin} onLostPointerCapture={() => { start.current = null }} onPointerMove={(event) => {
      if (start.current) clamp(start.current.width + (event.clientX - start.current.position) * sign)
    }} onKeyDown={(event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); clamp(value + (event.key === 'ArrowRight' ? 8 : -8) * sign) }
    }} />
}

export function EditorPage({ project, preview, onNotice }: { project: TimelineProject; preview: boolean; onNotice: (text: string) => void }) {
  const { t, language } = useLanguage()
  const [panel, setPanel] = useState<Panel>('timeline')
  const [selection, setSelection] = useState<Selection>(null)
  const [confirm, setConfirm] = useState<Selection>(null)
  const [leftOpen, setLeftOpen] = useState(true)
  const [rightOpen, setRightOpen] = useState(true)
  const [leftWidth, setLeftWidth] = useState(246)
  const [rightWidth, setRightWidth] = useState(274)
  const [cards, setCards] = useState(false)
  const [periodDialog, setPeriodDialog] = useState<'year' | 'month' | null>(null)
  const [revealedPeriod, setRevealedPeriod] = useState<RevealedPeriod | null>(null)
  const [cardDialog, setCardDialog] = useState<{ event?: TimelineEvent; date?: string; assignedYear?: AnnualDate; assignedMonth?: DateRange } | null>(null)
  const properties = useRef<HTMLElement>(null)
  const update = useStudio((state) => state.update)
  const event = selection?.type === 'event' ? project.events.find(({ id }) => id === selection.id) : undefined
  const layout = useMemo(() => calculateTimeline(project, language), [project, language])
  const selectedNode = event ? layout.nodes.find((node) => node.event.id === event.id) : undefined
  const category = selection?.type === 'category' ? project.categories.find(({ id }) => id === selection.id) : undefined
  const actualSelection = event || category ? selection : null

  const openProperties = (scroll = false) => {
    setRightOpen(true)
    if (scroll && matchMedia('(max-width: 860px)').matches) requestAnimationFrame(() => properties.current?.scrollIntoView({ block: 'start' }))
  }
  const select = (type: ItemType, id: string, scroll = false) => { setSelection({ type, id }); openProperties(scroll) }
  const show = (next: Panel, scroll = false) => { setSelection(null); setPanel(next); openProperties(scroll) }

  const add = (type: ItemType, date?: string) => {
    if (type === 'category') {
      const item = newCategory(project, t('New category'))
      update((current) => ({ ...current, categories: [...current.categories, item] }))
      select(type, item.id, true)
    } else {
      setCardDialog({ date })
    }
  }
  const saveCard = (item: TimelineEvent) => {
    const editing = Boolean(cardDialog?.event)
    update((current) => ({ ...current, events: editing ? current.events.map((event) => event.id === item.id ? item : event) : [...current.events, item] }))
    select('event', item.id)
    if (!cardDialog?.assignedYear && !cardDialog?.assignedMonth) setCards(true)
    setCardDialog(null)
    onNotice(t(editing ? 'Milestone card updated' : 'Milestone card added'))
  }
  const addYear = (annual: AnnualDate) => {
    const range = yearBounds(annual.year, annual.calendar)
    if (!range) return
    update((current) => {
      const { settings } = current
      const start = range.start < settings.start ? range.start : settings.start
      const end = range.end > settings.end ? range.end : settings.end
      const [year] = dateParts(start, settings.calendar)
      const grouping = current.template === 'growth' && settings.grouping === 'monthly' ? 'monthly' : 'annual'
      return { ...current, settings: { ...settings, year: Math.max(1, year), start, end, grouping, yearCalendar: annual.calendar } }
    })
    setPeriodDialog(null)
    setRevealedPeriod({ type: 'year', value: annual })
    onNotice(t('Year added'))
  }
  const addMonth = (month: DateRange, calendar: TimelineSettings['calendar']) => {
    update((current) => {
      const { settings } = current
      const start = month.start < settings.start ? month.start : settings.start
      const end = month.end > settings.end ? month.end : settings.end
      const [year] = dateParts(start, calendar)
      return { ...current, settings: { ...settings, year: Math.max(1, year), start, end, calendar, yearCalendar: yearCalendar(settings), grouping: 'monthly' } }
    })
    setPeriodDialog(null)
    setRevealedPeriod({ type: 'month', start: month.start })
    onNotice(t('Month added'))
  }
  const action = (type: ItemType, id: string, name: ItemAction) => {
    if (name === 'delete') { setConfirm({ type, id }); return }
    if (type === 'category') {
      const item = project.categories.find((category) => category.id === id)
      if (!item) return
      if (name === 'toggle') {
        update((current) => ({ ...current, categories: current.categories.map((category) => category.id === id ? { ...category, visible: !category.visible } : category) }))
        return
      }
      const duplicate = { ...item, id: crypto.randomUUID(), name: `${item.name.slice(0, 68)} (${t('Copy')})` }
      update((current) => ({ ...current, categories: [...current.categories, duplicate] }))
      select(type, duplicate.id, true)
    } else {
      const item = project.events.find((event) => event.id === id)
      if (!item) return
      const duplicate = { ...item, id: crypto.randomUUID(), title: `${item.title.slice(0, 107)} (${t('Copy')})` }
      update((current) => ({ ...current, events: [...current.events, duplicate] }))
      select(type, duplicate.id, true)
    }
  }
  const move = (type: ItemType, from: string, to: string) => {
    update((current) => {
      const list = type === 'category' ? current.categories : current.settings.sort === 'date' ? [...current.events].sort((a, b) => a.start.localeCompare(b.start)) : current.events
      const source = list.findIndex(({ id }) => id === from)
      const destination = list.findIndex(({ id }) => id === to)
      if (source < 0 || destination < 0 || source === destination) return current
      return type === 'category' ? { ...current, categories: arrayMove(current.categories, source, destination) }
        : { ...current, events: arrayMove(list as TimelineProject['events'], source, destination), settings: { ...current.settings, sort: 'manual' } }
    })
  }
  const remove = () => {
    if (!confirm) return
    const { type, id } = confirm
    update((current) => type === 'event' ? { ...current, events: current.events.filter((item) => item.id !== id) }
      : { ...current, categories: current.categories.filter((item) => item.id !== id), events: current.events.map((item) => item.categoryId === id ? { ...item, categoryId: undefined } : item) })
    if (selection?.id === id) setSelection(null)
    setConfirm(null)
  }
  const rightLabel = event ? event.title : category ? category.name : t('Properties')
  return <div className={`editor-workspace${preview ? ' preview-workspace' : ''}`} style={{ '--left-size': `${leftOpen ? leftWidth : 45}px`, '--right-size': `${rightOpen ? rightWidth : 45}px` } as React.CSSProperties}>
    {!preview && <aside className={`editor-sidebar${leftOpen ? '' : ' collapsed-panel'}`} aria-label={t('Editor')}>
      <header className="panel-header">{leftOpen && <h2>{t('Editor')}</h2>}<IconButton icon={leftOpen ? PanelLeftClose : PanelLeftOpen} label={t(leftOpen ? 'Collapse editor' : 'Expand editor')} onClick={() => setLeftOpen(!leftOpen)} /></header>
      {leftOpen && <><Sidebar project={project} selection={actualSelection} panel={panel} showPanel={(next) => show(next, true)} select={(type, id) => select(type, id, true)}
        onAdd={add} onAction={action} onMove={move} onSort={(sort) => update((current) => ({ ...current, settings: { ...current.settings, sort } }))} />
      <ResizeHandle label={t('Resize editor')} value={leftWidth} min={195} max={350} sign={language === 'fa' ? -1 : 1} onChange={setLeftWidth} /></>}
    </aside>}
    <Canvas project={project} layout={layout} selection={actualSelection} preview={preview} cards={cards && !preview} onToggleCards={() => setCards(!cards)}
      revealedPeriod={revealedPeriod} onAddYear={() => setPeriodDialog('year')} onAddMonth={() => setPeriodDialog('month')}
      onAddCard={() => setCardDialog({})} onAddForYear={(assignedYear) => setCardDialog({ assignedYear })} onEditCard={(event) => setCardDialog({ event })}
      onAddForMonth={(assignedMonth) => setCardDialog({ assignedMonth })}
      onGrowthGrouping={(grouping) => update((current) => grouping === current.settings.grouping ? current : { ...current, settings: { ...current.settings, grouping } })}
      onDetailCardPlacement={(id, detailCardPlacement) => update((current) => ({ ...current,
        events: current.events.map((item) => item.id === id ? { ...item, detailCardPlacement } : item) }))}
      onSelect={(id) => select('event', id, true)} onTitle={() => show('general', true)} onNotice={onNotice} />
    {!preview && <aside ref={properties} className={`properties-sidebar${rightOpen ? '' : ' collapsed-panel'}`} aria-label={t('Properties')}>
      <header className="panel-header properties-header">{rightOpen && <>{actualSelection && <IconButton icon={language === 'fa' ? ChevronRight : ChevronLeft} label={t('Hide details')} onClick={() => setSelection(null)} />}
        {!actualSelection && <SlidersHorizontal size={15} aria-hidden="true" />}<h2 title={rightLabel}>{rightLabel}</h2></>}
        <IconButton icon={rightOpen ? PanelRightClose : PanelRightOpen} label={t(rightOpen ? 'Collapse properties' : 'Expand properties')} onClick={() => setRightOpen(!rightOpen)} /></header>
      {rightOpen && <><div className="properties-scroll">
        {event ? <EventProperties key={event.id} project={project} event={event} nodeColor={selectedNode?.color}
          onChange={(patch, batch) => update((current) => ({ ...current, events: current.events.map((item) => item.id === event.id ? { ...item, ...patch } : item) }), batch && `${event.id}-${batch}`)}
          onDuplicate={() => action('event', event.id, 'duplicate')} onDelete={() => action('event', event.id, 'delete')} />
        : category ? <CategoryProperties key={category.id} category={category} globalIconColor={project.appearance.iconColor}
          onChange={(patch, batch) => update((current) => ({ ...current, categories: current.categories.map((item) => item.id === category.id ? { ...item, ...patch } : item) }), batch && `${category.id}-${batch}`)}
          onDuplicate={() => action('category', category.id, 'duplicate')} onDelete={() => action('category', category.id, 'delete')} />
        : panel === 'general' ? <SettingsFields settings={project.settings} update={(patch, batch) => update((current) => ({ ...current, settings: { ...current.settings, ...patch } }), batch)} />
        : <TimelineProperties project={project} mode={panel} onTemplate={(template) => { update((current) => applyTemplate(current, template)); setCards(false) }}
          update={(patch, batch) => update((current) => ({ ...current, appearance: { ...current.appearance, ...patch } }), batch)} />}
      </div><ResizeHandle label={t('Resize properties')} value={rightWidth} min={222} max={370} sign={language === 'fa' ? 1 : -1} onChange={setRightWidth} /></>}
    </aside>}
    {confirm && <Confirm title={t(confirm.type === 'category' ? 'Delete category' : 'Delete milestone')}
      detail={t(confirm.type === 'category' ? 'Milestones in this category will become uncategorized.' : 'Remove this milestone from the timeline?')} onClose={() => setConfirm(null)} onConfirm={remove} />}
    {periodDialog && <Suspense fallback={<div className="toast" role="status">{t('Preparing…')}</div>}>
      {periodDialog === 'year' ? <AddYearDialog settings={project.settings} onClose={() => setPeriodDialog(null)} onSave={addYear} />
        : <AddMonthDialog settings={project.settings} onClose={() => setPeriodDialog(null)} onSave={addMonth} />}
    </Suspense>}
    {cardDialog && <Suspense fallback={<div className="toast" role="status">{t('Preparing…')}</div>}>
      <MilestoneCardDialog project={project} event={cardDialog.event} date={cardDialog.date} assignedYear={cardDialog.assignedYear} assignedMonth={cardDialog.assignedMonth}
        onClose={() => setCardDialog(null)} onSave={saveCard} />
    </Suspense>}
  </div>
}
