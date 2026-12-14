import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { useStore } from '../data/store'
import type { Settings } from '../data/types'
import { useApp } from '../ui/AppContext'
import { BackHeader, Field } from '../ui/components'

function NumField({ label, value, onChange, step = 1, suffix }: { label: string; value: number; onChange: (v: number) => void; step?: number; suffix?: string }) {
  return (
    <Field label={suffix ? `${label} (${suffix})` : label}>
      <input className="input" type="number" inputMode="decimal" min={0} step={step} value={Number.isFinite(value) ? value : ''} onChange={(e) => onChange(Number(e.target.value))} />
    </Field>
  )
}

function ListEditor({ items, onChange }: { items: string[]; onChange: (v: string[]) => void }) {
  const [txt, setTxt] = useState('')
  return (
    <div>
      {items.map((it, i) => (
        <div className="row" key={i} style={{ padding: '6px 0', borderBottom: '1px solid var(--linha)' }}>
          <span className="grow small">{it}</span>
          <button className="icon-btn ghost" style={{ width: 32, height: 32 }} aria-label="Remover" onClick={() => onChange(items.filter((_, j) => j !== i))}><X size={16} /></button>
        </div>
      ))}
      <form className="row" style={{ marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); if (txt.trim()) { onChange([...items, txt.trim()]); setTxt('') } }}>
        <input className="input grow" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Novo item" style={{ height: 44 }} />
        <button className="icon-btn" aria-label="Adicionar"><Plus size={18} /></button>
      </form>
    </div>
  )
}

export default function Ajustes() {
  const { db, update, reset } = useStore()
  const { toast } = useApp()
  const [s, setS] = useState<Settings>(db.settings)
  const [confirmReset, setConfirmReset] = useState(false)
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v })
  const fee = (k: keyof Settings['fees'], v: number) => setS({ ...s, fees: { ...s.fees, [k]: v } })

  return (
    <div className="screen">
      <BackHeader title="Ajustes" />
      <div className="stack-lg">
        <section className="card stack">
          <div className="h3">Você e o salão</div>
          <Field label="Seu nome"><input className="input" value={s.ownerName} onChange={(e) => set('ownerName', e.target.value)} /></Field>
          <Field label="Nome do salão"><input className="input" value={s.salonName} onChange={(e) => set('salonName', e.target.value)} /></Field>
          <NumField label="Meta de faturamento do mês" suffix="R$" step={100} value={s.monthlyGoal} onChange={(v) => set('monthlyGoal', v)} />
        </section>

        <section className="card stack">
          <div className="h3">Taxas da maquininha</div>
          <p className="small muted">Usadas para mostrar quanto realmente cai na conta e no preço justo.</p>
          <div className="grid2">
            <NumField label="Débito" suffix="%" step={0.01} value={s.fees.debito} onChange={(v) => fee('debito', v)} />
            <NumField label="Crédito à vista" suffix="%" step={0.01} value={s.fees.credito} onChange={(v) => fee('credito', v)} />
            <NumField label="Parcelado" suffix="%" step={0.01} value={s.fees.parcelado} onChange={(v) => fee('parcelado', v)} />
            <NumField label="Pix" suffix="%" step={0.01} value={s.fees.pix} onChange={(v) => fee('pix', v)} />
          </div>
        </section>

        <section className="card stack">
          <div className="h3">Custos e preço justo</div>
          <div className="grid2">
            <NumField label="Custos fixos do mês" suffix="R$" step={50} value={s.fixedCosts} onChange={(v) => set('fixedCosts', v)} />
            <NumField label="Horas trabalhadas no mês" step={1} value={s.workHoursMonth} onChange={(v) => set('workHoursMonth', v)} />
          </div>
          <NumField label="Margem de lucro desejada" suffix="%" value={s.desiredMargin} onChange={(v) => set('desiredMargin', v)} />
          <p className="tiny muted">Custos fixos: aluguel, luz, água, internet, contador, sistema… Tudo que você paga mesmo sem atender.</p>
        </section>

        <section className="card stack">
          <div className="h3">Agenda</div>
          <NumField label="Limpeza entre clientes" suffix="min" step={5} value={s.bufferMin} onChange={(v) => set('bufferMin', v)} />
          <Field label="Sua chave Pix (para sinal e cobranças)"><input className="input" value={s.pixKey} onChange={(e) => set('pixKey', e.target.value)} placeholder="CPF, e-mail, telefone ou chave aleatória" /></Field>
          <NumField label="Sinal para quem já faltou" suffix="% do valor" value={s.depositPercent} onChange={(v) => set('depositPercent', v)} />
        </section>

        <section className="card stack">
          <div className="h3">Clientes</div>
          <div className="grid2">
            <NumField label="Fidelidade: a cada" suffix="atendimentos" value={s.loyaltyEvery} onChange={(v) => set('loyaltyEvery', Math.max(1, v))} />
            <NumField label="Desconto por indicação" suffix="%" value={s.referralDiscount} onChange={(v) => set('referralDiscount', v)} />
          </div>
          <Field label="Mimo do cartão fidelidade"><input className="input" value={s.loyaltyReward} onChange={(e) => set('loyaltyReward', e.target.value)} /></Field>
          <Field label="Link de avaliação no Google"><input className="input" value={s.reviewLink} onChange={(e) => set('reviewLink', e.target.value)} placeholder="https://g.page/r/…" /></Field>
        </section>

        <section className="card stack">
          <div className="h3">MEI</div>
          <div className="grid2">
            <NumField label="Vencimento do DAS (dia)" value={s.meiDasDay} onChange={(v) => set('meiDasDay', Math.min(28, Math.max(1, v)))} />
            <NumField label="Valor do DAS" suffix="R$" step={0.01} value={s.meiDasValue} onChange={(v) => set('meiDasValue', v)} />
          </div>
          <NumField label="Limite de faturamento anual" suffix="R$" step={1000} value={s.meiLimit} onChange={(v) => set('meiLimit', v)} />
        </section>

        <section className="card stack">
          <div className="h3">Checklist de abertura</div>
          <ListEditor items={s.checklistOpen} onChange={(v) => set('checklistOpen', v)} />
          <div className="h3" style={{ marginTop: 8 }}>Checklist de fechamento</div>
          <ListEditor items={s.checklistClose} onChange={(v) => set('checklistClose', v)} />
        </section>

        <button className="btn primary block" onClick={() => { update((d) => ({ ...d, settings: s })); toast('Ajustes salvos.') }}>Salvar ajustes</button>

        <div className="card flat">
          <b>Seus dados</b>
          <p className="small muted" style={{ margin: '6px 0 12px' }}>
            Nesta versão tudo fica guardado só neste aparelho e funciona sem internet. Apagar remove clientes, agenda, pagamentos, saídas, estoque e listas (inclusive os exemplos). Seu nome, os ajustes e a tabela de serviços ficam.
          </p>
          {confirmReset ? (
            <div className="grid2">
              <button className="btn outline sm" onClick={() => setConfirmReset(false)}>Manter</button>
              <button className="btn danger sm" onClick={() => { reset(); setConfirmReset(false); toast('Pronto! Seu salão está zerado.') }}>Apagar tudo</button>
            </div>
          ) : (
            <button className="btn danger block sm" onClick={() => setConfirmReset(true)}>Apagar dados e recomeçar</button>
          )}
        </div>
      </div>
    </div>
  )
}
