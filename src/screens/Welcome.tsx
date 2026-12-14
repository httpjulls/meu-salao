import { useState } from 'react'
import { brand, stickers } from '../assets'
import { useStore } from '../data/store'
import { Field, Glow } from '../ui/components'

export default function Welcome() {
  const { update } = useStore()
  const [step, setStep] = useState<'intro' | 'form'>('intro')
  const [name, setName] = useState('')
  const [salon, setSalon] = useState('')

  const start = () =>
    update((db) => ({
      ...db,
      settings: { ...db.settings, ownerName: name.trim(), salonName: salon.trim(), onboarded: true },
    }))

  if (step === 'intro')
    return (
      <div className="welcome">
        <img src={brand.logo} alt="Meu Salão — Beleza que organiza e cresce" style={{ width: '92%', margin: '24px auto 0' }} />
        <div className="sticker-cloud" aria-hidden>
          <img src={stickers.secador} className="sticker tilt" style={{ width: 120, left: '2%', top: 20 }} alt="" />
          <img src={stickers.tesoura} className="sticker tilt-r" style={{ width: 118, right: '4%', top: 0 }} alt="" />
          <img src={stickers.esmalte} className="sticker tilt-r" style={{ width: 78, left: '28%', top: 128 }} alt="" />
          <img src={stickers.tigelaColoracao} className="sticker tilt" style={{ width: 112, right: '10%', top: 118 }} alt="" />
          <div style={{ position: 'absolute', left: '40%', top: 40 }}>
            <Glow mood="feliz" size={104} float />
          </div>
        </div>
        <div style={{ flex: 1 }} />
        <h1 className="h1 center" style={{ fontSize: 26 }}>Seu talento tem poder.</h1>
        <p className="muted center" style={{ margin: '8px 0 24px' }}>
          Agenda, clientes, estoque e finanças num lugar só, com a Glow te ajudando no dia a dia.
        </p>
        <button className="btn primary block" onClick={() => setStep('form')}>Começar</button>
      </div>
    )

  return (
    <div className="welcome">
      <div className="row" style={{ marginTop: 20 }}>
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
