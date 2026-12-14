import { useState } from 'react'
import { CalendarCheck, ChevronLeft, ChevronRight, Package, Wallet } from 'lucide-react'
import { brand, stickers, type GlowMood } from '../assets'
import { useStore } from '../data/store'
import { Field, Glow } from '../ui/components'
import { useCloud } from '../cloud/CloudContext'
import { LoginForm } from './Conta'

const TOUR: { mood: GlowMood; title: string; text: string; sticker: string }[] = [
  { mood: 'feliz', title: 'Seu dia em um olhar', text: 'Agenda, faturamento e alertas logo na abertura. A confirmação vai pronta pelo WhatsApp.', sticker: stickers.agendaEmDia },
  { mood: 'surpresa', title: 'Fale com a Glow', text: '“Atendi Camila, pagou 35 no Pix e fez manicure.” A Glow mostra o que entendeu e você só confirma.', sticker: stickers.confirmacaoEnviada },
  { mood: 'feliz', title: 'Saiba o que compensa', text: 'Ficha técnica, preço justo e lucro por hora, com baixa automática no estoque.', sticker: stickers.lucroNoCaixa },
]

function Ribbon() {
  return (
    <svg className="ribbon" viewBox="0 0 400 260" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="rb1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5A1AA3" />
          <stop offset="0.55" stopColor="#7828D2" />
          <stop offset="1" stopColor="#F21885" />
        </linearGradient>
        <linearGradient id="rb2" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#F21885" stopOpacity=".55" />
          <stop offset="1" stopColor="#FF7849" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 0 H230 C190 40 150 70 110 120 C80 160 40 200 0 220 Z" fill="url(#rb1)" />
      <path d="M0 236 C60 200 110 150 150 100 C185 55 230 20 300 0 H320 C250 30 200 70 165 115 C120 175 60 225 0 252 Z" fill="url(#rb2)" />
    </svg>
  )
}

export default function Welcome() {
  const { update } = useStore()
  const cloud = useCloud()
  const [chosenStep, setStep] = useState<'intro' | 'tour' | 'form' | 'login'>('intro')
  // entrou numa conta que ainda não tem dados na nuvem: segue o cadastro normal
  const step = chosenStep === 'login' && cloud.user && cloud.sync.state === 'ok' ? 'form' : chosenStep
  const [slide, setSlide] = useState(0)
  const [name, setName] = useState('')
  const [salon, setSalon] = useState('')

  const start = () =>
    update((db) => ({
      ...db,
      settings: { ...db.settings, ownerName: name.trim(), salonName: salon.trim(), onboarded: true },
    }))

  if (step === 'login')
    return (
      <div className="welcome">
        <button className="icon-btn ghost" onClick={() => setStep('intro')} aria-label="Voltar" style={{ marginLeft: -10 }}><ChevronLeft size={26} /></button>
        <div className="row top" style={{ margin: '8px 0 24px' }}>
          <Glow mood="feliz" size={76} float />
          <div className="bubble glow" style={{ maxWidth: 'none' }}>
            Que bom te ver de novo! Entre com o mesmo e-mail que você usa no outro aparelho e eu trago tudo para cá.
          </div>
        </div>
        {cloud.user ? <p className="muted center">Buscando seus dados…</p> : <LoginForm />}
      </div>
    )

  if (step === 'intro')
    return (
      <div className="welcome welcome-pro">
        <div className="wp-bg" aria-hidden />
        <img src={brand.logo} alt="Meu Salão" className="wp-logo" />

        <div className="wp-preview" aria-hidden>
          <div className="wp-card wp-main">
            <div className="wp-label">Faturamento de dezembro</div>
            <div className="wp-value">R$ 3.255,00</div>
            <div className="wp-progress"><span style={{ width: '47%' }} /></div>
            <div className="wp-sub">47% da meta do mês</div>
          </div>
          <div className="wp-card wp-agenda">
            <div className="wp-label">Hoje</div>
            {[
              ['09:00', 'Camila', 'Manicure'],
              ['10:30', 'Mariana', 'Coloração'],
              ['15:00', 'Beatriz', 'Corte'],
            ].map(([h, n, sv]) => (
              <div className="wp-row" key={h}>
                <span className="wp-hour">{h}</span>
                <span className="wp-dot" />
                <span><b>{n}</b> · {sv}</span>
              </div>
            ))}
          </div>
          <div className="wp-chip"><Package size={14} /> Estoque atualizado</div>
        </div>

        <div className="wp-copy">
          <h1 className="wp-title">A gestão do seu salão, num só lugar.</h1>
          <p className="wp-text">Agenda, clientes, estoque e finanças organizados, com preço justo calculado para cada serviço.</p>
          <ul className="wp-feats">
            <li><CalendarCheck size={18} /> Agenda com confirmação pelo WhatsApp</li>
            <li><Wallet size={18} /> Lucro real, taxas e caixa previsto</li>
            <li><Package size={18} /> Baixa automática no estoque</li>
          </ul>
        </div>

        <div className="welcome-actions">
          <button className="btn primary block" onClick={() => setStep('form')}>Começar</button>
          {cloud.configured && (
            <button className="btn outline block" onClick={() => setStep('login')}>Já tenho conta</button>
          )}
          <button className="link wp-tour" onClick={() => setStep('tour')}>Conhecer o app</button>
        </div>
      </div>
    )

  if (step === 'tour') {
    const s = TOUR[slide]
    const last = slide === TOUR.length - 1
    return (
      <div className="welcome">
        <Ribbon />
        <div className="row between" style={{ marginTop: 8 }}>
          <img src={brand.icone} alt="Meu Salão" style={{ width: 44 }} />
          <button className="link" onClick={() => setStep('form')}>Pular</button>
        </div>
        <div className="tour-card" key={slide}>
          <img src={s.sticker} alt="" className="sticker sticker-pop" style={{ width: 170, margin: '0 auto' }} />
          <div className="row" style={{ marginTop: 22, alignItems: 'flex-start' }}>
            <Glow mood={s.mood} size={64} />
            <div>
              <h2 className="h2">{s.title}</h2>
              <p className="muted" style={{ marginTop: 6 }}>{s.text}</p>
            </div>
          </div>
        </div>
        <div className="dots" aria-hidden>
          {TOUR.map((_, i) => <span key={i} className={i === slide ? 'on' : ''} />)}
        </div>
        <div className="welcome-actions">
          <button className="btn primary block" onClick={() => (last ? setStep('form') : setSlide(slide + 1))}>
            {last ? 'Começar' : 'Próximo'} <ChevronRight size={18} />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="welcome">
      <Ribbon />
      <div className="row" style={{ marginTop: 70 }}>
        <Glow mood="feliz" size={84} float />
        <div className="bubble glow" style={{ maxWidth: 'none' }}>
          Oi! Eu sou a <b>Glow</b>, sua assistente do salão. Como posso te chamar?
        </div>
      </div>
      <div className="stack-lg" style={{ marginTop: 32 }}>
        <Field label="Seu nome">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Juliana" autoFocus autoComplete="given-name" />
        </Field>
        <Field label="Nome do salão (opcional)">
          <input className="input" value={salon} onChange={(e) => setSalon(e.target.value)} placeholder="Ex.: Studio Ju Beauty" />
        </Field>
        <p className="small muted">
          Para você conhecer o app, ele já vem com clientes e atendimentos de exemplo. Dá para apagar tudo depois em Mais › Ajustes.
        </p>
      </div>
      <div style={{ flex: 1 }} />
      <button className="btn primary block" disabled={!name.trim()} onClick={start}>Entrar no meu salão</button>
    </div>
  )
}
