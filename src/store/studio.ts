import { create } from 'zustand'
import { demoProject, prepareSavedProject } from '../features/projects/defaults'
import { projectRepository } from '../services/projects'
import type { TimelineProject } from '../types/timeline'

const HISTORY_LIMIT = 60
type History = { past: TimelineProject[]; future: TimelineProject[] }
type SaveStatus = 'loading' | 'saving' | 'saved' | 'error'
type Change = (project: TimelineProject) => TimelineProject

interface StudioState {
  projects: TimelineProject[]
  activeId: string | null
  status: SaveStatus
  history: Record<string, History>
  ready: boolean
  initialize: () => Promise<void>
  activate: (id: string) => void
  add: (project: TimelineProject) => string
  remove: (id: string) => void
  duplicate: (id: string, name: string) => void
  rename: (id: string, name: string) => void
  update: (change: Change, batch?: string) => void
  undo: () => void
  redo: () => void
  retry: () => void
}

let initialization: Promise<void> | undefined
let pendingSaves = Promise.resolve()
let saveNumber = 0
let lastChange: { id: string; batch: string; at: number } | undefined
let storageLoaded = false

function save() {
  const { projects, activeId } = useStudio.getState()
  const sequence = ++saveNumber
  if (!storageLoaded) return
  useStudio.setState({ status: 'saving' })
  pendingSaves = pendingSaves.then(() => projectRepository.save(projects, activeId)).then(() => {
    if (sequence === saveNumber) useStudio.setState({ status: 'saved' })
  }).catch(() => {
    if (sequence === saveNumber) useStudio.setState({ status: 'error' })
  })
}

function restore(direction: 'past' | 'future') {
  const { activeId, history, projects } = useStudio.getState()
  const current = projects.find((project) => project.id === activeId)
  if (!current) return
  const entry = history[current.id]
  const snapshot = entry?.[direction].at(-1)
  if (!snapshot) return
  const updated = { ...snapshot, updatedAt: new Date().toISOString() }
  const reverse = direction === 'past' ? 'future' : 'past'
  lastChange = undefined
  useStudio.setState({
    projects: projects.map((project) => project.id === current.id ? updated : project),
    history: { ...history, [current.id]: { [direction]: entry[direction].slice(0, -1), [reverse]: [...entry[reverse], current] } as History },
  })
  save()
}

export const useStudio = create<StudioState>((set, get) => ({
  projects: [], activeId: null, status: 'loading', ready: false, history: {},
  initialize() {
    initialization ??= (async () => {
      try {
        const stored = await projectRepository.load()
        storageLoaded = true
        if (stored) {
          const projects = stored.projects.map(prepareSavedProject)
          set({ ...stored, projects, ready: true, status: 'saved' })
          if (projects.some((project, index) => project !== stored.projects[index])) save()
          return
        }
        const demo = demoProject()
        set({ projects: [demo], activeId: demo.id, ready: true })
        save()
      } catch {
        const demo = demoProject()
        set({ projects: [demo], activeId: demo.id, ready: true, status: 'error' })
      }
    })()
    return initialization
  },
  activate(id) {
    if (!get().projects.some((project) => project.id === id)) return
    lastChange = undefined
    set({ activeId: id })
    save()
  },
  add(project) {
    const newEntry = { ...project, id: crypto.randomUUID(), updatedAt: new Date().toISOString() }
    set(({ projects }) => ({ projects: [newEntry, ...projects], activeId: newEntry.id }))
    save()
    return newEntry.id
  },
  remove(id) {
    const { projects, activeId, history } = get()
    const remaining = projects.filter((project) => project.id !== id)
    const nextHistory = { ...history }
    delete nextHistory[id]
    set({ projects: remaining, activeId: activeId === id ? remaining[0]?.id ?? null : activeId, history: nextHistory })
    save()
  },
  duplicate(id, name) {
    const project = get().projects.find((item) => item.id === id)
    if (project) get().add({ ...project, name })
  },
  rename(id, name) {
    if (get().activeId === id) { get().update((project) => project.name === name ? project : { ...project, name }); return }
    set(({ projects }) => ({ projects: projects.map((project) => project.id === id ? { ...project, name, updatedAt: new Date().toISOString() } : project) }))
    save()
  },
  update(change, batch) {
    const { projects, activeId, history } = get()
    const project = projects.find((item) => item.id === activeId)
    if (!project) return
    const updated = change(project)
    if (updated === project) return
    const now = Date.now()
    const grouped = batch && lastChange?.id === project.id && lastChange.batch === batch && now - lastChange.at < 1100
    const entry = history[project.id] ?? { past: [], future: [] }
    lastChange = batch ? { id: project.id, batch, at: now } : undefined
    set({
      projects: projects.map((item) => item.id === project.id ? { ...updated, updatedAt: new Date(now).toISOString() } : item),
      history: { ...history, [project.id]: { past: grouped ? entry.past : [...entry.past, project].slice(-HISTORY_LIMIT), future: [] } },
    })
    save()
  },
  undo: () => restore('past'),
  redo: () => restore('future'),
  retry: () => {
    if (storageLoaded) { save(); return }
    set({ status: 'saving' })
    void projectRepository.load().then((stored) => {
      storageLoaded = true
      if (stored) {
        const { projects, activeId } = get()
        const merged = new Map(stored.projects.map((project) => [project.id, project]))
        projects.forEach((project) => merged.set(project.id, project))
        set({ projects: [...merged.values()], activeId: activeId ?? stored.activeId })
      }
      save()
    }).catch(() => set({ status: 'error' }))
  },
}))
