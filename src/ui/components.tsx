import { useEffect, useState, type ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { glow, type GlowMood } from '../assets'
import { onBack } from '../lib/backButton'
import { initials } from '../lib/format'
import { useApp } from './AppContext'

const AVATAR_GRADS = [
  'linear-gradient(135deg,#f21885,#ff7849)',
  'linear-gradient(135deg,#7828d2,#f21885)',
  'linear-gradient(135deg,#ff7849,#f7b733)',
  'linear-gradient(135deg,#9b4dff,#7828d2)',
  'linear-gradient(135deg,#e0368f,#9b4dff)',
]

export function Avatar({ name, size }: { name: string; size?: 'lg' }) {
  const idx = [...name].reduce((s, ch) => s + ch.charCodeAt(0), 0) % AVATAR_GRADS.length
  return (
    <div className={`avatar ${size ?? ''}`} style={{ background: AVATAR_GRADS[idx] }} aria-hidden>
      {initials(name)}
    </div>
  )
}

/** A mascote Glow. A expressão muda conforme o contexto da conversa. */
export function Glow({ mood, size = 64, float = false }: { mood: GlowMood; size?: number; float?: boolean }) {
  const label = { feliz: 'Glow feliz', surpresa: 'Glow surpresa', triste: 'Glow triste' }[mood]
  return (
    <div className={float ? 'glow-float' : ''} style={{ width: size, height: size, flex: 'none' }}>
      <img key={mood} src={glow[mood]} alt={label} width={size} height={size} className="glow-img glow-anim" />
    </div>
  )
}

export function Sticker({ src, size = 96, tilt, className = '', style }: { src: string; size?: number; tilt?: 'l' | 'r'; className?: string; style?: React.CSSProperties }) {
  return (
    <img
      src={src}
      alt=""
      width={size}
      style={{ width: size, height: 'auto', ...style }}
      className={`sticker ${tilt === 'l' ? 'tilt' : tilt === 'r' ? 'tilt-r' : ''} ${className}`}
    />
  )
}

export function Progress({ value, light, tone }: { value: number; light?: boolean; tone?: 'ok' | 'warn' }) {
  const [w, setW] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setW(Math.max(0, Math.min(100, value))))
    return () => cancelAnimationFrame(id)
  }, [value])
  return (
    <div className={`bar ${light ? 'light' : ''}`} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <span className={tone ?? ''} style={{ width: `${w}%` }} />
    </div>
  )
}

export function BackHeader({ title, right }: { title?: string; right?: ReactNode }) {
  const { pop } = useApp()
  return (
    <div className="topbar">
      <button className="icon-btn ghost" onClick={pop} aria-label="Voltar">
        <ChevronLeft size={26} />
      </button>
      {title && <div className="h3 grow center">{title}</div>}
      <div style={{ width: 44, display: 'flex', justifyContent: 'flex-end' }}>{right}</div>
    </div>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    // Voltar do Android fecha a janela em vez de sair da tela.
    const offBack = onBack(() => {
      onClose()
      return true
    })
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      offBack()
      document.body.style.overflow = prev
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="grip" />
        {title && <h2 className="h2" style={{ marginBottom: 16 }}>{title}</h2>}
        {children}
      </div>
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
    </div>
  )
}

export function ChipGroup<T extends string>({ value, options, onChange, tone }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; tone?: 'rosa' }) {
  return (
    <div className="chips" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          className={`chip ${tone ?? ''} ${value === o.value ? 'on' : ''}`}
          onClick={() => onChange(o.value)}
          type="button"
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
