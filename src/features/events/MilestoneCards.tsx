import { useEffect, useRef } from 'react'
import { CalendarDays, Pencil, Plus } from 'lucide-react'
import { iconPaint, StudioIcon } from '../../components/icons/StudioIcon'
import { Button } from '../../components/ui/controls'
import { useLanguage } from '../../locales/studio'
import type { TimelineEvent, TimelineProject } from '../../types/timeline'
import { eventEnd, formatEventDate } from '../../utils/dates'

const statusNames: Record<TimelineEvent['status'], string> = {
  planned: 'Planned', 'in-progress': 'In progress', completed: 'Completed', delayed: 'Delayed', cancelled: 'Cancelled',
}

export function MilestoneCards({ project, selected, onEdit, onAdd }: { project: TimelineProject; selected?: string; onEdit: (event: TimelineEvent) => void; onAdd: () => void }) {
  const { t, language } = useLanguage()
  const activeCard = useRef<HTMLElement>(null)
  useEffect(() => { activeCard.current?.scrollIntoView({ block: 'nearest' }) }, [selected])
  const events = project.settings.sort === 'date' ? [...project.events].sort((a, b) => a.start.localeCompare(b.start)) : project.events
  const categories = new Map(project.categories.map((category) => [category.id, category]))
  if (!events.length) return <div className="milestone-empty"><CalendarDays size={32} aria-hidden="true" /><h2>{t('No milestones yet.')}</h2>
    <Button icon={Plus} variant="primary" onClick={onAdd}>{t('Add card')}</Button></div>
  return <div className="milestone-gallery"><div className="milestone-gallery-grid">{events.map((event) => {
    const category = event.categoryId ? categories.get(event.categoryId) : undefined
    const color = event.color || category?.color || project.appearance.pathColor
    const outside = event.start > project.settings.end || eventEnd(event) < project.settings.start
    const displayDate = formatEventDate(event, project.settings, language, { dateStyle: 'medium' })
    return <article ref={selected === event.id ? activeCard : undefined} className={`milestone-card${selected === event.id ? ' milestone-card-selected' : ''}`} key={event.id} style={{ '--milestone-color': color } as React.CSSProperties}>
      <header className="milestone-card-top"><span className="milestone-card-icon"><StudioIcon name={event.icon ?? category?.icon} fallback="Flag"
        image={event.icon ? undefined : category?.image} size={20} {...iconPaint(undefined, project.appearance.iconColor, event, category)} /></span>
        <span className={`milestone-status status-${event.status}`}>{t(statusNames[event.status])}</span></header>
      <div className="milestone-card-body">
        <h2>{event.title}</h2>
        {event.description && <p>{event.description}</p>}
      </div>
      {(outside || category?.visible === false) && <span className="milestone-card-note">{t(outside ? 'This date is outside the visible timeline.' : 'This category is hidden on the timeline.')}</span>}
      <div className="milestone-card-meta"><span className="milestone-card-category">{category?.name ?? t('Uncategorized')}</span>
        {event.annual ? <span>{displayDate}</span> : <time dateTime={event.start}>{displayDate}</time>}</div>
      <footer className="milestone-card-footer"><Button variant="quiet" icon={Pencil} aria-label={`${t('Edit card')} ${event.title}`} onClick={() => onEdit(event)}>{t('Edit card')}</Button></footer>
    </article>
  })}</div></div>
}
