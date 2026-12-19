import { useRef, useState } from 'react'
import { ArrowUpRight, Copy, FolderOpen, Pencil, Plus, Search, Trash2, TrendingUp, Upload } from 'lucide-react'
import { Button, IconButton } from '../components/ui/controls'
import { TimelineSvg } from '../engine/renderers/TimelineSvg'
import { useLanguage } from '../locales/studio'
import type { TimelineProject } from '../types/timeline'

interface Props {
  projects: TimelineProject[]
  onOpen: (id: string) => void
  onCreate: () => void
  onGrowthDemo: () => void
  onImport: (file: File) => void
  onRename: (id: string) => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
}

export function ProjectsPage({ projects, onOpen, onCreate, onGrowthDemo, onImport, onRename, onDuplicate, onDelete }: Props) {
  const { t, language } = useLanguage()
  const upload = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const matching = projects.filter((project) => project.name.toLocaleLowerCase(language).includes(query.trim().toLocaleLowerCase(language)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const formatDate = new Intl.DateTimeFormat(language, { dateStyle: 'medium' })
  return <main className="projects-page" id="canvas" tabIndex={-1}>
    <div className="projects-wrap"><header className="projects-heading"><h1>{t('Projects')}</h1><div className="inline-actions">
      <Button icon={TrendingUp} onClick={onGrowthDemo}>{t('Growth example')}</Button>
      <Button icon={Upload} onClick={() => upload.current?.click()}>{t('Import JSON')}</Button>
      <Button icon={Plus} variant="primary" onClick={onCreate}>{t('New project')}</Button>
      <input type="file" ref={upload} hidden accept=".json,application/json" onChange={(event) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) onImport(file)
      }} />
    </div></header>
    <div className="search-field project-search"><Search size={16} /><input className="input" type="search" aria-label={t('Search projects')} placeholder={t('Search projects')} value={query} onChange={(event) => setQuery(event.target.value)} /></div>
    {matching.length > 0 ? <div className="project-grid">{matching.map((project) => <article className="project-card" key={project.id}>
      <button className="project-thumb" onClick={() => onOpen(project.id)} aria-label={`${t('Open project')} ${project.name}`}><TimelineSvg project={project} language={language} thumbnail /></button>
      <div className="project-card-meta"><button className="project-name-link" onClick={() => onOpen(project.id)}>{project.name}<ArrowUpRight size={14} /></button>
        <time dateTime={project.updatedAt}>{formatDate.format(new Date(project.updatedAt))}</time></div>
      <div className="project-card-actions"><IconButton icon={Pencil} label={`${t('Rename')} ${project.name}`} onClick={() => onRename(project.id)} />
        <IconButton icon={Copy} label={`${t('Duplicate')} ${project.name}`} onClick={() => onDuplicate(project.id)} /><IconButton icon={Trash2} label={`${t('Delete')} ${project.name}`} onClick={() => onDelete(project.id)} /></div>
    </article>)}</div> : <div className="project-empty"><FolderOpen size={30} /><p>{t('No projects found.')}</p>
      {!query && <Button icon={Plus} variant="primary" onClick={onCreate}>{t('New project')}</Button>}</div>}
    </div>
  </main>
}
