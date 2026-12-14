import { createContext, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { stickers } from '../assets'
import { useApp } from './AppContext'

export interface ChemTimer { id: string; label: string; total: number; endAt: number; done?: boolean }

const KEY = 'meu-salao:timers'
const loadTimers = (): ChemTimer[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { return [] }
}

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    ;[0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = 880
      g.gain.setValueAtTime(0.25, ctx.currentTime + t)
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3)
      o.connect(g).connect(ctx.destination)
      o.start(ctx.currentTime + t)
      o.stop(ctx.currentTime + t + 0.3)
    })
  } catch { /* sem áudio */ }
  navigator.vibrate?.([300, 150, 300])
}

interface TimerCtx { timers: ChemTimer[]; setTimers: Dispatch<SetStateAction<ChemTimer[]>>; now: number }
const Ctx = createContext<TimerCtx | null>(null)

/** Fica montado o app todo: o alarme toca mesmo fora da tela de Tempo de química. */
export function TimerProvider({ children }: { children: ReactNode }) {
  const { toast } = useApp()
  const [timers, setTimers] = useState<ChemTimer[]>(loadTimers)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(timers)) }, [timers])
  const running = timers.some((t) => !t.done)
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [running])
  useEffect(() => {
    const finished = timers.filter((t) => !t.done && t.endAt <= now)
    if (finished.length) {
      beep()
      toast(`Tempo de ${finished[0].label.toLowerCase()} acabou!`, stickers.tempoDeQuimica)
      setTimers((ts) => ts.map((t) => (finished.some((f) => f.id === t.id) ? { ...t, done: true } : t)))
    }
  }, [now, timers, toast])

  return <Ctx.Provider value={{ timers, setTimers, now }}>{children}</Ctx.Provider>
}

export function useTimers() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useTimers fora do TimerProvider')
  return v
}
