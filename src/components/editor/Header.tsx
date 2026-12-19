import { ChevronDown, CircleAlert, CloudCheck, Download, Eye, FolderOpen, Moon, Redo2, Sun, Undo2, X } from 'lucide-react'
import { useLanguage } from '../../locales/studio'
import { useStudio } from '../../store/studio'
import type { TimelineProject } from '../../types/timeline'
import { Button, CommitInput, IconButton } from '../ui/controls'

interface Props {
  project?: TimelineProject
  preview: boolean
  dark: boolean
  onHome: () => void
  onOpenProject: (id: string) => void
  onPreview: () => void
  onTheme: () => void
  onExport: () => void
}

export function Header({ project, preview, dark, onHome, onOpenProject, onPreview, onTheme, onExport }: Props) {
  const { t } = useLanguage()
  const status = useStudio((state) => state.status)
  const projects = useStudio((state) => state.projects)
  const history = useStudio((state) => project ? state.history[project.id] : undefined)
  const shared = useStudio.getState()
  return <header className="app-header">
    <button className="brand" onClick={onHome} aria-label={`${t('Timeline Studio')} · ${t('All projects')}`}><img src="/studio.svg" width="34" height="34" alt="" /><span>{t('Timeline Studio')}</span></button>
    {project && <><span className="header-divider" />
      <IconButton icon={FolderOpen} label={t('All projects')} onClick={onHome} className="project-home" />
      <div className="project-switcher"><CommitInput className="project-name-input" aria-label={t('Project name')} value={project.name} maxLength={100}
        onCommit={(value) => { if (value.trim()) shared.rename(project.id, value.trim()) }} />
        <label className="project-select"><ChevronDown size={15} aria-hidden="true" /><select aria-label={t('Open project')} value={project.id}
          onChange={(event) => onOpenProject(event.target.value)}>{projects.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}</select></label>
      </div>
      <button className={`save-status save-${status}`} onClick={status === 'error' ? shared.retry : undefined}
        aria-label={t(status === 'error' ? 'Retry save' : status === 'saving' ? 'Saving…' : 'Saved locally')}
        type="button" disabled={status !== 'error'}>
        {status === 'error' ? <CircleAlert size={16} /> : <CloudCheck size={16} />}
        <span role="status">{t(status === 'saving' ? 'Saving…' : status === 'error' ? 'Save failed' : 'Saved locally')}</span>
      </button></>}
    <div className="header-actions">
      {project && <><div className="history-actions"><IconButton icon={Undo2} label={t('Undo')} onClick={shared.undo} disabled={!history?.past.length} />
        <IconButton icon={Redo2} label={t('Redo')} onClick={shared.redo} disabled={!history?.future.length} /></div><span className="header-divider action-divider" /></>}
      <IconButton icon={dark ? Sun : Moon} label={t(dark ? 'Light mode' : 'Dark mode')} onClick={onTheme} />
      {project && <><Button icon={preview ? X : Eye} onClick={onPreview} className="preview-button" aria-pressed={preview} aria-label={t(preview ? 'Exit preview' : 'Preview')}>
        <span>{t(preview ? 'Exit preview' : 'Preview')}</span></Button>
      <Button icon={Download} variant="primary" onClick={onExport} className="header-export">{t('Export')}</Button></>}
    </div>
  </header>
}
