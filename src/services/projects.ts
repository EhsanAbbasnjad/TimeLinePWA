import { openDB } from 'idb'
import type { DBSchema } from 'idb'
import { projectSchema } from '../types/timeline'
import type { TimelineProject } from '../types/timeline'

interface StudioDatabase extends DBSchema {
  workspace: { key: string; value: { projects: TimelineProject[]; activeId: string | null } }
}

let database: ReturnType<typeof openDB<StudioDatabase>> | undefined

function connection() {
  database ??= openDB<StudioDatabase>('timeline-studio', 1, {
    upgrade(db) { db.createObjectStore('workspace') },
  }).catch((error: unknown) => { database = undefined; throw error })
  return database
}

export const projectRepository = {
  async load() {
    return (await connection()).get('workspace', 'current')
  },
  async save(projects: TimelineProject[], activeId: string | null) {
    await (await connection()).put('workspace', { projects, activeId }, 'current')
  },
  async import(file: File) {
    return projectSchema.parse(JSON.parse(await file.text()))
  },
}
