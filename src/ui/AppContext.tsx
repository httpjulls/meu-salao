import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { onBack, setupNativeBackButton } from '../lib/backButton'

export type Tab = 'inicio' | 'agenda' | 'glow' | 'clientes' | 'mais'
export type Route =
  | { name: 'cliente'; id: string }
  | { name: 'financas' }
  | { name: 'estoque' }
  | { name: 'timer' }
  | { name: 'servicos' }
  | { name: 'ajustes' }
  | { name: 'preco' }
  | { name: 'conta' }
  | { name: 'mistura' }
  | { name: 'checklist' }
  | { name: 'esterilizacao' }
  | { name: 'espera' }
  | { name: 'horarios' }
  | { name: 'mensagens' }
  | { name: 'crescimento' }
  | { name: 'mei' }
  | { name: 'compras' }
  | { name: 'posts' }
  | { name: 'campanhas' }
  | { name: 'catalogo' }
  | { name: 'nuvem' }

interface Toast { id: number; text: string; sticker?: string }

interface AppCtx {
  tab: Tab
  setTab: (t: Tab) => void
  stack: Route[]
  push: (r: Route) => void
  pop: () => void
  toast: (text: string, sticker?: string) => void
  glowPrompt: string | null
  askGlow: (text: string) => void
  consumeGlowPrompt: () => void
}

const Ctx = createContext<AppCtx | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [tab, setTabState] = useState<Tab>('inicio')
  const [stack, setStack] = useState<Route[]>([])
  const [t, setT] = useState<Toast | null>(null)
  const [glowPrompt, setGlowPrompt] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const setTab = useCallback((x: Tab) => {
    setStack([])
    setTabState(x)
    window.scrollTo({ top: 0 })
  }, [])
  const push = useCallback((r: Route) => {
    setStack((s) => [...s, r])
    window.scrollTo({ top: 0 })
  }, [])
  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), [])
  const toast = useCallback((text: string, sticker?: string) => {
    window.clearTimeout(timer.current)
    setT({ id: Date.now(), text, sticker })
    timer.current = window.setTimeout(() => setT(null), sticker ? 3200 : 2400)
  }, [])
  const askGlow = useCallback((text: string) => {
    setGlowPrompt(text)
    setStack([])
    setTabState('glow')
  }, [])
  const consumeGlowPrompt = useCallback(() => setGlowPrompt(null), [])

  // Voltar do Android: sai da tela aberta; sem tela aberta, volta para o Início; no Início, sai do app.
  const nav = useRef({ tab, depth: stack.length })
  useEffect(() => {
    nav.current = { tab, depth: stack.length }
  }, [tab, stack.length])
  useEffect(() => {
    void setupNativeBackButton()
    return onBack(() => {
      if (nav.current.depth > 0) {
        pop()
        return true
      }
      if (nav.current.tab !== 'inicio') {
        setTab('inicio')
        return true
      }
      return false
    })
  }, [pop, setTab])

  const value = useMemo(
    () => ({ tab, setTab, stack, push, pop, toast, glowPrompt, askGlow, consumeGlowPrompt }),
    [tab, setTab, stack, push, pop, toast, glowPrompt, askGlow, consumeGlowPrompt],
  )
  return (
    <Ctx.Provider value={value}>
      {children}
      {t && (
        <div className="toast" role="status" key={t.id}>
          {t.sticker && <img src={t.sticker} alt="" className="sticker sticker-pop" />}
          <span style={{ fontWeight: 600 }}>{t.text}</span>
        </div>
      )}
    </Ctx.Provider>
  )
}

export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp fora do AppProvider')
  return v
}
