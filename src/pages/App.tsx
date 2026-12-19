import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { CircleCheck, LoaderCircle } from 'lucide-react'
import { Header } from '../components/editor/Header'
import { Confirm } from '../components/ui/controls'
import { growthDemoProject, newProject } from '../features/projects/defaults'
import { useLanguage } from '../locales/studio'
import { projectRepository } from '../services/projects'
import { useStudio } from '../store/studio'
import { EditorPage } from './EditorPage'
import { ProjectsPage } from './ProjectsPage'

const ExportDialog = lazy(() => import('../components/export/ExportDialog'))
const ProjectNameDialog = lazy(() => import('../features/projects/ProjectDialogs').then(({ ProjectNameDialog }) => ({ default: ProjectNameDialog })))

function preference(key: string) {
  try { return localStorage.getItem(`timeline-studio:${key}`) }
  catch { return null }
}

function storePreference(key: string, value: string) {
  try { localStorage.setItem(`timeline-studio:${key}`, value) }
  catch { /* Preferences still work until the current tab closes. */ }
}

export function App() {
  const [dark, setDark] = useState(() => preference('theme') === 'dark')
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    storePreference('theme', dark ? 'dark' : 'light')
  }, [dark])
  return <Studio dark={dark} toggleDark={() => setDark(!dark)} />
}

function Studio({ dark, toggleDark }: { dark: boolean; toggleDark: () => void }) {
  const { t } = useLanguage()
  const { projects, activeId, ready, initialize, activate, add, remove, duplicate, rename, undo, redo } = useStudio()
  const [dashboard, setDashboard] = useState(() => location.hash === '#projects')
  const [preview, setPreview] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [create, setCreate] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const noticeTimer = useRef(0)
  const project = projects.find(({ id }) => id === activeId)
  const renameTarget = projects.find(({ id }) => id === renaming)
  const isDashboard = dashboard || !project

  const notify = (text: string) => {
    setNotice(text)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(''), 3500)
  }
  const open = (id: string) => {
    activate(id)
    setDashboard(false)
    setPreview(false)
    history.replaceState(null, '', location.pathname + location.search)
  }
  const home = () => {
    setDashboard(true)
    setPreview(false)
    history.replaceState(null, '', '#projects')
  }
  useEffect(() => { void initialize(); return () => window.clearTimeout(noticeTimer.current) }, [initialize])
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (target.closest('input,textarea,select,[contenteditable=true],dialog') || isDashboard) return
      if (event.key === 'Escape' && preview) setPreview(false)
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo() }
      else if (key === 'y') { event.preventDefault(); redo() }
      else if (key === 'e' && event.shiftKey) { event.preventDefault(); setExporting(true) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [isDashboard, preview, redo, undo])

  const importProject = async (file: File) => {
    try { open(add(await projectRepository.import(file))); notify(t('Project imported')) }
    catch { notify(t('Could not import this project. Check the JSON file.')) }
  }
  const duplicateProject = (id: string) => {
    const original = projects.find((item) => item.id === id)
    if (original) duplicate(id, `${original.name.slice(0, 85)} (${t('Copy')})`)
  }

  return <div className="app-shell"><a className="skip-link" href="#canvas">{t('Skip to canvas')}</a>
    <Header project={isDashboard ? undefined : project} dark={dark} preview={preview} onHome={home} onOpenProject={open}
      onPreview={() => setPreview(!preview)} onTheme={toggleDark} onExport={() => setExporting(true)} />
    {!ready ? <main id="canvas" className="loading-workspace" tabIndex={-1}><LoaderCircle size={22} />{t('Loading workspace…')}</main>
      : isDashboard ? <ProjectsPage projects={projects} onOpen={open} onCreate={() => setCreate(true)} onImport={importProject} onGrowthDemo={() => open(add(growthDemoProject()))}
        onRename={setRenaming} onDuplicate={duplicateProject} onDelete={setDeleting} />
      : <EditorPage key={project.id} project={project} preview={preview} onNotice={notify} />}
    {(create || renameTarget) && <Suspense fallback={<div className="toast" role="status">{t('Preparing…')}</div>}>
      {create && <ProjectNameDialog onClose={() => setCreate(false)} onSave={(name) => { open(add(newProject(name))); setCreate(false); notify(t('Project created')) }} />}
      {renameTarget && <ProjectNameDialog initialName={renameTarget.name} onClose={() => setRenaming(null)} onSave={(name) => { rename(renameTarget.id, name); setRenaming(null) }} />}
    </Suspense>}
    {deleting && <Confirm title={t('Delete project')} detail={t('Delete this project and its milestones?')} onClose={() => setDeleting(null)} onConfirm={() => { remove(deleting); setDeleting(null) }} />}
    {exporting && project && <Suspense fallback={<div className="toast" role="status">{t('Preparing…')}</div>}>
      <ExportDialog project={project} onClose={() => setExporting(false)} onDownload={(message) => { setExporting(false); notify(message) }} />
    </Suspense>}
    {notice && <div className="toast" role="status"><CircleCheck size={17} />{notice}</div>}
  </div>
}
