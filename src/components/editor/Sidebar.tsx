import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowDown, ArrowUp, CalendarDays, ChevronDown, ChevronRight, Copy, Ellipsis, Eye, EyeOff, GripVertical, Palette, Plus, Route, Settings2, Trash2 } from 'lucide-react'
import { Calendar } from '../../features/events/Calendar'
import { useLanguage } from '../../locales/studio'
import type { Selection, TimelineProject } from '../../types/timeline'
import { formatEventDate, numeral } from '../../utils/dates'
import { iconPaint, StudioIcon } from '../icons/StudioIcon'
import { Button, IconButton, SelectField } from '../ui/controls'

export type Panel = 'general' | 'timeline' | 'appearance'
type ItemType = 'category' | 'event'
export type ItemAction = 'duplicate' | 'delete' | 'toggle'

function SortableList({ ids, onMove, children }: { ids: string[]; onMove: (from: string, to: string) => void; children: ReactNode }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  return <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
    if (over && active.id !== over.id) onMove(String(active.id), String(over.id))
  }}><SortableContext items={ids} strategy={verticalListSortingStrategy}>{children}</SortableContext></DndContext>
}

function SortableRow({ id, name, selected, children, meta, onSelect, menu, hidden }: { id: string; name: string; selected: boolean; children: ReactNode; meta?: string; onSelect: () => void; menu: ReactNode; hidden?: boolean }) {
  const { t } = useLanguage()
  const menuId = `actions${useId().replace(/:/g, '-')}`
  const { setNodeRef, isDragging, transform, transition, attributes, listeners } = useSortable({ id })
  return <div ref={setNodeRef} className={`editor-row${selected ? ' selected-row' : ''}${hidden ? ' hidden-row' : ''}${isDragging ? ' dragging-row' : ''}`}
    style={{ transform: CSS.Transform.toString(transform), transition }}>
    <button className="row-handle" type="button" title={`${t('Reorder')} ${name}`} {...attributes} {...listeners}
      aria-label={`${t('Reorder')} ${name}`}><GripVertical size={13} aria-hidden="true" /></button>
    <button className="row-main" type="button" aria-pressed={selected} onClick={onSelect} title={name}>{children}<span>{name}</span>{meta && <time>{meta}</time>}</button>
    <IconButton icon={Ellipsis} className="row-menu-trigger" popoverTarget={menuId} label={`${t('Menu')} ${name}`} />
    <div id={menuId} popover="auto" className="row-popover" onClick={(event) => { if ((event.target as Element).closest('button')) event.currentTarget.hidePopover() }}>{menu}</div>
  </div>
}

interface Props {
  project: TimelineProject
  selection: Selection
  panel: Panel
  showPanel: (panel: Panel) => void
  select: (type: ItemType, id: string) => void
  onAdd: (type: ItemType, date?: string) => void
  onAction: (type: ItemType, id: string, action: ItemAction) => void
  onMove: (type: ItemType, from: string, to: string) => void
  onSort: (sort: TimelineProject['settings']['sort']) => void
}

export function Sidebar({ project, selection, panel, showPanel, select, onAdd, onAction, onMove, onSort }: Props) {
  const { t, language } = useLanguage()
  const [calendar, setCalendar] = useState(false)
  const [categoryOpen, setCategoryOpen] = useState(true)
  const [eventOpen, setEventOpen] = useState(true)
  const events = project.settings.sort === 'date' ? [...project.events].sort((a, b) => a.start.localeCompare(b.start)) : project.events
  const groups = new Map(project.categories.map((category) => [category.id, category]))
  const pages = [
    { key: 'general', name: 'Project settings', icon: Settings2 },
    { key: 'timeline', name: 'Timeline', icon: Route },
    { key: 'appearance', name: 'Appearance', icon: Palette },
  ] as const
  const menu = (type: ItemType, id: string, list: string[], visible = true) => {
    const index = list.indexOf(id)
    return <><Button icon={ArrowUp} variant="quiet" disabled={index === 0} onClick={() => onMove(type, id, list[index - 1])}>{t('Move up')}</Button>
      <Button icon={ArrowDown} variant="quiet" disabled={index === list.length - 1} onClick={() => onMove(type, id, list[index + 1])}>{t('Move down')}</Button>
      {type === 'category' && <Button variant="quiet" icon={visible ? EyeOff : Eye} onClick={() => onAction(type, id, 'toggle')}>{t(visible ? 'Hide' : 'Show')}</Button>}
      <Button variant="quiet" icon={Copy} onClick={() => onAction(type, id, 'duplicate')}>{t('Duplicate')}</Button>
      <Button variant="quiet" icon={Trash2} onClick={() => onAction(type, id, 'delete')}>{t('Delete')}</Button></>
  }
  const categories = project.categories.map(({ id }) => id)
  const eventIds = events.map(({ id }) => id)
  return <div className="sidebar-scroll">
    <nav className="editor-nav" aria-label={t('Editor')}>{pages.map(({ key, name, icon: Icon }) => <button key={key}
      aria-current={!selection && panel === key ? 'page' : undefined} onClick={() => showPanel(key)}><Icon size={17} aria-hidden="true" /><span>{t(name)}</span>
      {!selection && panel === key && <ChevronRight className="nav-arrow" size={14} aria-hidden="true" />}</button>)}</nav>
    <section className="sidebar-section"><div className="sidebar-section-header">
      <button className="section-label" aria-expanded={categoryOpen} onClick={() => setCategoryOpen(!categoryOpen)}>
        {categoryOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}<span>{t('Categories')}</span><small>{numeral(categories.length, language)}</small></button>
      <IconButton icon={Plus} label={t('Add category')} onClick={() => { setCategoryOpen(true); onAdd('category') }} />
    </div>
    {categoryOpen && <><SortableList ids={categories} onMove={(from, to) => onMove('category', from, to)}>
      {project.categories.map((category) => <SortableRow key={category.id} id={category.id} name={category.name} hidden={!category.visible}
        selected={selection?.type === 'category' && selection.id === category.id} onSelect={() => select('category', category.id)} menu={menu('category', category.id, categories, category.visible)}>
        <span className="category-dot" style={{ background: category.color }} />
      </SortableRow>)}
    </SortableList>{!categories.length && <p className="sidebar-empty">{t('No categories yet.')}</p>}</>}
    </section>
    <section className="sidebar-section"><div className="sidebar-section-header"><button className="section-label" aria-expanded={eventOpen} onClick={() => setEventOpen(!eventOpen)}>
      {eventOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}<span>{t('Milestones')}</span><small>{numeral(events.length, language)}</small></button>
      <IconButton icon={CalendarDays} label={t('Show calendar')} onClick={() => setCalendar(true)} /><IconButton icon={Plus} label={t('Add milestone')} onClick={() => { setEventOpen(true); onAdd('event') }} />
    </div>
    {eventOpen && <><div className="sidebar-sort"><SelectField aria-label={t('Milestone display order')} value={project.settings.sort} onChange={(event) => onSort(event.target.value as TimelineProject['settings']['sort'])}>
      <option value="date">{t('Date order')}</option><option value="manual">{t('Manual order')}</option></SelectField></div>
      <SortableList ids={eventIds} onMove={(from, to) => onMove('event', from, to)}>{events.map((event) => {
        const category = event.categoryId ? groups.get(event.categoryId) : undefined
        return <SortableRow key={event.id} id={event.id} name={event.title} meta={formatEventDate(event, project.settings, language, { month: 'short' })}
          selected={selection?.type === 'event' && selection.id === event.id} onSelect={() => select('event', event.id)} menu={menu('event', event.id, eventIds)}>
          <span className="event-symbol"><StudioIcon name={event.icon ?? category?.icon} image={event.icon ? undefined : category?.image} size={14}
            {...iconPaint(event.color ?? category?.color, project.appearance.iconColor, event, category)} /></span>
        </SortableRow>
      })}</SortableList>
      {!events.length && <p className="sidebar-empty">{t('No milestones yet.')}</p>}
      <Button className="add-event" icon={Plus} onClick={() => onAdd('event')}>{t('Add milestone')}</Button>
    </>}
    </section>
    {calendar && <Calendar project={project} onClose={() => setCalendar(false)} onAdd={(date) => onAdd('event', date)} onSelect={(id) => select('event', id)} />}
  </div>
}
