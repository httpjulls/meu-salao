import { useEffect, useState } from 'react'
import { Play, RotateCcw, X } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { pad } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { BackHeader, Field, Sticker } from '../ui/components'

interface ChemTimer { id: string; label: string; total: number; endAt: number; done?: boolean }

const KEY = 'meu-salao:timers'
const loadTimers = (): ChemTimer[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { return [] }
}

const PRESETS = [
  { label: 'Coloração', min: 35 },
  { label: 'Descoloração', min: 45 },
  { label: 'Progressiva', min: 40 },
  { label: 'Hidratação', min: 20 },
]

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

export default function TimerQuimica() {
  const { db } = useStore()
  const { toast } = useApp()
  const [timers, setTimers] = useState<ChemTimer[]>(loadTimers)
  const [now, setNow] = useState(Date.now())
  const [who, setWho] = useState('')
  const [preset, setPreset] = useState(PRESETS[0])
  const [mins, setMins] = useState(PRESETS[0].min)

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(timers)) }, [timers])
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [])
  useEffect(() => {
    const finished = timers.filter((t) => !t.done && t.endAt <= now)
    if (finished.length) {
      beep()
      toast(`Tempo de ${finished[0].label.toLowerCase()} acabou!`, stickers.tempoDeQuimica)
      setTimers((ts) => ts.map((t) => (finished.some((f) => f.id === t.id) ? { ...t, done: true } : t)))
    }
  }, [now, timers, toast])

  const start = () => {
    const label = who.trim() ? `${preset.label} • ${who.trim()}` : preset.label
    setTimers((ts) => [...ts, { id: String(Date.now()), label, total: mins * 60, endAt: Date.now() + mins * 60000 }])
    setWho('')
  }

  return (
    <div className="screen">
      <BackHeader title="Tempo de química" />
      <div className="center"><Sticker src={stickers.tempoDeQuimica} size={170} className="sticker-pop" style={{ margin: '0 auto' }} /></div>

      <div className="card stack-lg" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {PRESETS.map((p) => (
            <button key={p.label} className={`chip ${preset.label === p.label ? 'on' : ''}`} onClick={() => { setPreset(p); setMins(p.min) }}>{p.label}</button>
          ))}
        </div>
        <div className="grid2">
          <Field label="Cliente">
            <input className="input" list="clientes-timer" value={who} onChange={(e) => setWho(e.target.value)} placeholder="Opcional" />
            <datalist id="clientes-timer">{db.clients.map((c) => <option key={c.id} value={c.name.split(' ')[0]} />)}</datalist>
          </Field>
          <Field label="Minutos"><input className="input" type="number" min={1} value={mins} onChange={(e) => setMins(Math.max(1, Number(e.target.value)))} /></Field>
        </div>
        <button className="btn primary block" onClick={start}><Play size={18} /> Iniciar cronômetro</button>
      </div>

      <div style={{ marginTop: 16 }}>
        {timers.map((t) => {
          const left = Math.max(0, Math.round((t.endAt - now) / 1000))
          const frac = 1 - left / t.total
          const r = 26, circ = 2 * Math.PI * r
          return (
            <div className="list-item" key={t.id} style={t.done ? { background: 'var(--lima-claro)' } : undefined}>
              <svg className="timer-ring" viewBox="0 0 64 64" aria-hidden>
                <circle cx="32" cy="32" r={r} fill="none" stroke="#f1e6ef" strokeWidth="6" />
                <circle cx="32" cy="32" r={r} fill="none" stroke="url(#tg)" strokeWidth="6" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - frac)} transform="rotate(-90 32 32)" />
                <defs><linearGradient id="tg"><stop offset="0" stopColor="#F21885" /><stop offset="1" stopColor="#7828D2" /></linearGradient></defs>
              </svg>
              <div className="grow">
                <div style={{ fontWeight: 700 }}>{t.label}</div>
                <div className="num" style={{ fontSize: 22 }}>{t.done ? 'Pronto!' : `${pad(Math.floor(left / 60))}:${pad(left % 60)}`}</div>
              </div>
              {t.done && <button className="icon-btn" aria-label="Reiniciar" onClick={() => setTimers((ts) => ts.map((x) => (x.id === t.id ? { ...x, done: false, endAt: Date.now() + x.total * 1000 } : x)))}><RotateCcw size={18} /></button>}
              <button className="icon-btn ghost" aria-label="Remover" onClick={() => setTimers((ts) => ts.filter((x) => x.id !== t.id))}><X size={18} /></button>
            </div>
          )
        })}
        {!timers.length && <p className="small muted center">Um cronômetro para cada cliente. Ele avisa com som e vibração.</p>}
      </div>
    </div>
  )
}
