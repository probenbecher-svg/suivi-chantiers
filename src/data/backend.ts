import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval'
import type { DB, Settings, TableName } from '../lib/types'
import { DEFAULT_SETTINGS } from '../lib/types'

export interface Backend {
  mode: 'supabase' | 'demo'
  loadAll(): Promise<DB>
  insert(table: TableName, row: Record<string, unknown>): Promise<void>
  update(table: TableName, id: string, patch: Record<string, unknown>): Promise<void>
  remove(table: TableName, id: string): Promise<void>
  saveSettings(s: Settings): Promise<void>
  uploadFile(projectId: string, file: Blob, name: string): Promise<string>
  fileUrl(path: string): Promise<string>
  removeFile(path: string): Promise<void>
  /** Appelé à chaque modification distante (autre appareil). Renvoie une fonction de désabonnement. */
  subscribe(onChange: () => void): () => void
}

const TABLES: TableName[] = ['projects', 'quote_lots', 'payment_steps', 'expenses', 'subcontracts', 'documents']
const safeName = (n: string) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '_').slice(-80)

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null

// ---------------------------------------------------------------- Supabase
function supabaseBackend(sb: SupabaseClient): Backend {
  const check = <T,>(r: { data: T; error: { message: string } | null }) => {
    if (r.error) throw new Error(r.error.message)
    return r.data
  }
  return {
    mode: 'supabase',
    async loadAll() {
      const [projects, quote_lots, payment_steps, expenses, documents, settings, subcontracts] = await Promise.all([
        sb.from('projects').select('*').order('created_at', { ascending: false }),
        sb.from('quote_lots').select('*').order('position'),
        sb.from('payment_steps').select('*').order('position'),
        sb.from('expenses').select('*').order('date', { ascending: false }),
        sb.from('documents').select('*').order('created_at', { ascending: false }),
        sb.from('settings').select('*').maybeSingle(),
        sb.from('subcontracts').select('*').order('created_at'),
      ])
      const s = check(settings) as Settings | null
      return {
        projects: check(projects) ?? [],
        quote_lots: check(quote_lots) ?? [],
        payment_steps: check(payment_steps) ?? [],
        expenses: check(expenses) ?? [],
        // Table absente tant que la migration n’est pas passée : on continue sans contrats.
        subcontracts: subcontracts.error ? [] : subcontracts.data ?? [],
        documents: check(documents) ?? [],
        settings: s ? { margin_threshold: Number(s.margin_threshold), default_schedule: s.default_schedule } : DEFAULT_SETTINGS,
      } as DB
    },
    async insert(table, row) { check(await sb.from(table).insert(row)) },
    async update(table, id, patch) { check(await sb.from(table).update(patch).eq('id', id)) },
    async remove(table, id) { check(await sb.from(table).delete().eq('id', id)) },
    async saveSettings(s) { check(await sb.from('settings').upsert(s)) },
    async uploadFile(projectId, file, name) {
      const { data: u } = await sb.auth.getUser()
      if (!u.user) throw new Error('Non connecté')
      const path = `${u.user.id}/${projectId}/${Date.now()}_${safeName(name)}`
      check(await sb.storage.from('chantiers').upload(path, file, { contentType: file.type || undefined }))
      return path
    },
    async fileUrl(path) {
      const { data, error } = await sb.storage.from('chantiers').createSignedUrl(path, 3600)
      if (error || !data) throw new Error(error?.message ?? 'Lien indisponible')
      return data.signedUrl
    },
    async removeFile(path) { check(await sb.storage.from('chantiers').remove([path])) },
    subscribe(onChange) {
      let t: ReturnType<typeof setTimeout> | undefined
      const ch = sb.channel('db-changes')
      for (const table of TABLES) {
        ch.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
          clearTimeout(t)
          t = setTimeout(onChange, 300)
        })
      }
      ch.subscribe()
      return () => { clearTimeout(t); sb.removeChannel(ch) }
    },
  }
}

// ---------------------------------------------------------------- Démo (local)
const LS_KEY = 'chantiers-demo-db-v1'
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('chantiers-demo') : null

function demoBackend(): Backend {
  const read = (): DB => {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) return { subcontracts: [], ...JSON.parse(raw) }
    return { projects: [], quote_lots: [], payment_steps: [], expenses: [], subcontracts: [], documents: [], settings: DEFAULT_SETTINGS }
  }
  const write = (db: DB) => { localStorage.setItem(LS_KEY, JSON.stringify(db)); bc?.postMessage('changed') }
  const now = () => new Date().toISOString()
  return {
    mode: 'demo',
    async loadAll() { return read() },
    async insert(table, row) {
      const db = read()
      ;(db[table] as unknown[]).unshift({ created_at: now(), ...row })
      write(db)
    },
    async update(table, id, patch) {
      const db = read()
      db[table] = (db[table] as { id: string }[]).map((r) => (r.id === id ? { ...r, ...patch, updated_at: now() } : r)) as never
      write(db)
    },
    async remove(table, id) {
      const db = read()
      db[table] = (db[table] as { id: string; project_id?: string }[]).filter((r) => r.id !== id) as never
      if (table === 'projects') {
        for (const t of ['quote_lots', 'payment_steps', 'expenses', 'subcontracts', 'documents'] as const)
          db[t] = (db[t] as { project_id: string }[]).filter((r) => r.project_id !== id) as never
      }
      if (table === 'subcontracts')
        db.expenses = db.expenses.map((e) => (e.subcontract_id === id ? { ...e, subcontract_id: null } : e))
      write(db)
    },
    async saveSettings(s) { const db = read(); db.settings = s; write(db) },
    async uploadFile(projectId, file, name) {
      const path = `demo/${projectId}/${Date.now()}_${safeName(name)}`
      await idbSet(path, file)
      return path
    },
    async fileUrl(path) {
      const blob = (await idbGet(path)) as Blob | undefined
      if (!blob) throw new Error('Fichier introuvable')
      return URL.createObjectURL(blob)
    },
    async removeFile(path) { await idbDel(path) },
    subscribe(onChange) {
      const h = () => onChange()
      bc?.addEventListener('message', h)
      return () => bc?.removeEventListener('message', h)
    },
  }
}

export const backend: Backend = supabase ? supabaseBackend(supabase) : demoBackend()
