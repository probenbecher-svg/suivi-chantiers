import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { backend } from './backend'
import type { DB, Settings, TableName } from '../lib/types'
import { DEFAULT_SETTINGS } from '../lib/types'

type Row = { id: string } & Record<string, unknown>

interface DataApi {
  db: DB
  loading: boolean
  error: string | null
  insert: (table: TableName, row: Row) => Promise<void>
  update: (table: TableName, id: string, patch: Record<string, unknown>) => Promise<void>
  remove: (table: TableName, id: string) => Promise<void>
  saveSettings: (s: Settings) => Promise<void>
  reload: () => Promise<void>
  toast: (msg: string) => void
  toastMsg: string | null
}

const EMPTY: DB = { projects: [], quote_lots: [], payment_steps: [], expenses: [], subcontracts: [], documents: [], settings: DEFAULT_SETTINGS }
const Ctx = createContext<DataApi | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const toast = useCallback((msg: string) => {
    setToastMsg(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToastMsg(null), 3500)
  }, [])

  const reload = useCallback(async () => {
    try {
      setDb(await backend.loadAll())
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    reload()
    const unsub = backend.subscribe(reload)
    const onFocus = () => document.visibilityState === 'visible' && reload()
    document.addEventListener('visibilitychange', onFocus)
    return () => { unsub(); document.removeEventListener('visibilitychange', onFocus) }
  }, [reload])

  // Mises à jour optimistes : l'écran change tout de suite, on resynchronise en cas d'erreur.
  const guard = useCallback(async (fn: () => Promise<void>) => {
    try { await fn() } catch (e) { toast('Erreur : ' + (e as Error).message); await reload(); throw e }
  }, [reload, toast])

  const api = useMemo<DataApi>(() => ({
    db, loading, error, toast, toastMsg, reload,
    insert: (table, row) => {
      setDb((d) => ({ ...d, [table]: [row, ...(d[table] as unknown as Row[])] }))
      return guard(() => backend.insert(table, row))
    },
    update: (table, id, patch) => {
      setDb((d) => ({ ...d, [table]: (d[table] as unknown as Row[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
      return guard(() => backend.update(table, id, patch))
    },
    remove: (table, id) => {
      setDb((d) => {
        const next = { ...d, [table]: (d[table] as unknown as Row[]).filter((r) => r.id !== id) }
        if (table === 'projects') {
          for (const t of ['quote_lots', 'payment_steps', 'expenses', 'subcontracts', 'documents'] as const)
            (next as Record<string, unknown>)[t] = (d[t] as { project_id: string }[]).filter((r) => r.project_id !== id)
        }
        if (table === 'subcontracts')
          (next as DB).expenses = d.expenses.map((e) => (e.subcontract_id === id ? { ...e, subcontract_id: null } : e))
        return next as DB
      })
      return guard(() => backend.remove(table, id))
    },
    saveSettings: (s) => {
      setDb((d) => ({ ...d, settings: s }))
      return guard(() => backend.saveSettings(s))
    },
  }), [db, loading, error, toast, toastMsg, reload, guard])

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useData() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useData hors DataProvider')
  return v
}
