import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { DB } from './types'
import { emptyDB, makeSeed, migrate } from './seed'

const KEY = 'meu-salao:db:v1'

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return migrate(JSON.parse(raw) as Partial<DB>)
  } catch {
    /* dados corrompidos: começa de novo */
  }
  return makeSeed()
}

interface StoreValue {
  db: DB
  update: (fn: (db: DB) => DB) => void
  reset: () => void
  /** Troca todos os dados de uma vez (usado pela sincronização com a nuvem). */
  replace: (db: DB) => void
}

const Ctx = createContext<StoreValue | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(load)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(db))
    } catch {
      /* armazenamento cheio ou indisponível */
    }
  }, [db])

  const update = useCallback((fn: (db: DB) => DB) => setDb((prev) => fn(prev)), [])
  // Apaga clientes, agenda, pagamentos, saídas e estoque (inclusive os exemplos).
  const reset = useCallback(() => setDb((prev) => emptyDB(prev)), [])

  const replace = useCallback((next: DB) => setDb(next), [])

  const value = useMemo(() => ({ db, update, reset, replace }), [db, update, reset, replace])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore fora do StoreProvider')
  return v
}
