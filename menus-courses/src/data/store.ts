import { useSyncExternalStore } from 'react'
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js'
import { COLS, emptyDB, type Col, type DB } from '../lib/types'

/**
 * Données : une table Supabase « docs » (col, id, data jsonb) partagée par le foyer.
 * Chaque modification est appliquée tout de suite à l'écran, mise en file d'attente
 * (conservée sur l'appareil, donc rien n'est perdu sans réseau au marché),
 * puis envoyée dès que possible. Les modifications de l'autre téléphone arrivent en temps réel.
 * Sans configuration Supabase : mode démo, données sur l'appareil.
 */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null

export type Status = 'demo' | 'loading' | 'ok' | 'pending' | 'offline'
type Entry = { col: Col; id: string; data: unknown }

const CACHE = 'mc-cache-v1'
const OUTBOX = 'mc-outbox-v1'
const DEMO = 'mc-demo-v1'

const readLS = <T,>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(k)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
const writeLS = (k: string, v: unknown) => {
  try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* stockage plein ou privé */ }
}
const sanitize = (o: Partial<DB> | null | undefined): DB => {
  const db = emptyDB()
  for (const c of COLS) if (o?.[c] && typeof o[c] === 'object') (db[c] as unknown) = o[c]
  return db
}

let db: DB = sanitize(readLS(supabase ? CACHE : DEMO, null))
let status: Status = supabase ? 'loading' : 'demo'
const outbox = new Map<string, Entry>(Object.entries(readLS<Record<string, Entry>>(OUTBOX, {})))
let snap: { db: DB; status: Status } = { db, status }
const listeners = new Set<() => void>()
const emit = () => { snap = { db, status }; listeners.forEach((f) => f()) }

// Écriture regroupée en fin de tâche : rien n'est perdu si l'on quitte l'application aussitôt.
let cacheQueued = false
const saveCache = () => {
  if (cacheQueued) return
  cacheQueued = true
  queueMicrotask(() => { cacheQueued = false; writeLS(supabase ? CACHE : DEMO, db) })
}
const saveOutbox = () => writeLS(OUTBOX, Object.fromEntries(outbox))

const apply = (col: Col, id: string, data: unknown) => {
  const c = { ...(db[col] as Record<string, unknown>) }
  if (data == null) delete c[id]
  else c[id] = data
  db = { ...db, [col]: c }
}

const bc = !supabase && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('menus-courses') : null
bc?.addEventListener('message', (e: MessageEvent<Entry>) => { apply(e.data.col, e.data.id, e.data.data); emit() })

/** Enregistre (ou supprime avec null) un document. */
export function put<C extends Col>(col: C, id: string, data: DB[C][string] | null) {
  const clean = data == null ? null : JSON.parse(JSON.stringify(data))
  apply(col, id, clean)
  saveCache()
  if (!supabase) {
    bc?.postMessage({ col, id, data: clean })
    emit()
    return
  }
  outbox.set(col + '/' + id, { col, id, data: clean })
  saveOutbox()
  if (status !== 'offline') status = 'pending'
  emit()
  void flush()
}

let flushing = false
let retry: ReturnType<typeof setTimeout> | undefined
async function flush() {
  if (!supabase || flushing || !outbox.size) return
  flushing = true
  let failed = false
  try {
    for (const [k, e] of [...outbox]) {
      const r = e.data == null
        ? await supabase.from('docs').delete().match({ col: e.col, id: e.id })
        : await supabase.from('docs').upsert({ col: e.col, id: e.id, data: e.data })
      if (r.error) throw r.error
      if (outbox.get(k) === e) outbox.delete(k)
    }
  } catch {
    failed = true
    clearTimeout(retry)
    retry = setTimeout(() => void flush(), 8000)
  } finally {
    flushing = false
    saveOutbox()
    status = failed ? 'offline' : outbox.size ? 'pending' : 'ok'
    emit()
    if (!failed && outbox.size) void flush()
  }
}

async function loadAll() {
  if (!supabase) return
  try {
    const all = emptyDB()
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from('docs').select('col,id,data').range(from, from + 999)
      if (error) throw error
      for (const r of data as { col: Col; id: string; data: never }[]) if (r.col in all) all[r.col][r.id] = r.data
      if (data.length < 1000) break
    }
    // Les modifications pas encore envoyées gardent la priorité.
    for (const e of outbox.values()) {
      if (e.data == null) delete all[e.col][e.id]
      else (all[e.col] as Record<string, unknown>)[e.id] = e.data
    }
    db = all
    saveCache()
    status = outbox.size ? 'pending' : 'ok'
  } catch {
    status = 'offline'
  }
  emit()
}

let channel: RealtimeChannel | null = null
const onVisible = () => { if (document.visibilityState === 'visible') { void loadAll(); void flush() } }
const onOnline = () => { void flush(); void loadAll() }

/** Démarre la synchronisation (après connexion). */
export async function startSync() {
  if (!supabase || channel) return
  channel = supabase
    .channel('docs-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, (p) => {
      const row = (p.eventType === 'DELETE' ? p.old : p.new) as { col?: Col; id?: string; data?: unknown }
      if (!row?.col || !row.id || !COLS.includes(row.col)) return
      if (outbox.has(row.col + '/' + row.id)) return
      apply(row.col, row.id, p.eventType === 'DELETE' ? null : row.data)
      saveCache()
      emit()
    })
    .subscribe()
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('online', onOnline)
  await loadAll()
  void flush()
}

export async function signOut() {
  if (!supabase) return
  if (channel) { await supabase.removeChannel(channel); channel = null }
  document.removeEventListener('visibilitychange', onVisible)
  window.removeEventListener('online', onOnline)
  outbox.clear()
  saveOutbox()
  db = emptyDB()
  writeLS(CACHE, db)
  status = 'loading'
  emit()
  await supabase.auth.signOut()
}

export const pendingCount = () => outbox.size

export const useStore = () =>
  useSyncExternalStore(
    (f) => { listeners.add(f); return () => { listeners.delete(f) } },
    () => snap,
  )

/** Pour les tests. */
export const __getDB = () => db
