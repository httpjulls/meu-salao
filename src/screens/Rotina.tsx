import { useState } from 'react'
import { Check, Minus, Plus, ShieldCheck, Sun, Moon, Trash2 } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { addSterilization, toggleChecklist } from '../data/actions'
import { money, today, uid } from '../lib/format'
import { feeValue } from '../lib/costs'
import type { PayMethod } from '../data/types'
import { useApp } from '../ui/AppContext'
import { BackHeader, ChipGroup, Field, Sticker } from '../ui/components'

/* ===== Conta rápida ===== */
export function ContaRapida() {
  const { db } = useStore()
  const { askGlow } = useApp()
  const [svc, setSvc] = useState<Record<string, number>>({})
  const [extras, setExtras] = useState<{ id: string; name: string; price: number }[]>([])
  const [discount, setDiscount] = useState(0)
  const [method, setMethod] = useState<PayMethod>('pix')
  const [cid, setCid] = useState('')
  const clientName = db.clients.find((c) => c.id === cid)?.name
  const subtotal = Object.entries(svc).reduce((s, [id, n]) => s + n * (db.services.find((x) => x.id === id)?.price ?? 0), 0) + extras.reduce((s, e) => s + e.price, 0)
  const total = Math.max(0, subtotal - (subtotal * discount) / 100)
  const fee = feeValue(db.settings, total, method)
  const bump = (id: string, d: number) => setSvc((x) => ({ ...x, [id]: Math.max(0, (x[id] ?? 0) + d) }))
  const names = Object.entries(svc).filter(([, n]) => n > 0).map(([id]) => db.services.find((x) => x.id === id)!.name.toLowerCase())

  return (
    <div className="screen">
      <BackHeader title="Conta rápida" />
      <div className="card flat" style={{ padding: 8 }}>
        {db.services.map((s) => (
          <div className="kv" key={s.id} style={{ alignItems: 'center', padding: '8px 6px' }}>
            <div className="col" style={{ gap: 0 }}><b className="small">{s.name}</b><span className="tiny muted">{money(s.price)}</span></div>
            <div className="row" style={{ gap: 8 }}>
              <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label={`Menos ${s.name}`} onClick={() => bump(s.id, -1)}><Minus size={16} /></button>
              <b className="num" style={{ width: 18, textAlign: 'center' }}>{svc[s.id] ?? 0}</b>
              <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label={`Mais ${s.name}`} onClick={() => bump(s.id, 1)}><Plus size={16} /></button>
            </div>
          </div>
        ))}
      </div>
      <div className="section-title"><h2 className="h3">Produtos e extras</h2></div>
      {extras.map((e, i) => (
        <div className="row" key={e.id} style={{ marginBottom: 8 }}>
          <input className="input grow" style={{ height: 44 }} value={e.name} placeholder="Ex.: ampola, esmalte" onChange={(ev) => setExtras(extras.map((x, j) => (j === i ? { ...x, name: ev.target.value } : x)))} />
          <input className="input" style={{ height: 44, width: 96 }} type="number" min={0} value={e.price || ''} placeholder="R$" onChange={(ev) => setExtras(extras.map((x, j) => (j === i ? { ...x, price: Number(ev.target.value) } : x)))} />
          <button className="icon-btn ghost" aria-label="Remover" onClick={() => setExtras(extras.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
        </div>
      ))}
      <button className="btn soft sm" onClick={() => setExtras([...extras, { id: uid(), name: '', price: 0 }])}><Plus size={16} /> Extra</button>

      <div className="stack-lg" style={{ marginTop: 16 }}>
        <Field label="Cliente">
          <select className="input" value={cid} onChange={(e) => setCid(e.target.value)}>
            <option value="">Escolha a cliente</option>
            {[...db.clients].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Desconto (%)"><input className="input" type="number" min={0} max={100} value={discount || ''} onChange={(e) => setDiscount(Number(e.target.value))} /></Field>
        <ChipGroup value={method} onChange={setMethod} options={[{ value: 'pix', label: 'Pix' }, { value: 'debito', label: 'Débito' }, { value: 'credito', label: 'Crédito' }, { value: 'dinheiro', label: 'Dinheiro' }]} />
      </div>
      <div className="hero" style={{ marginTop: 16 }}>
        <div className="small" style={{ opacity: 0.9 }}>Total a cobrar</div>
        <div className="big">{money(total)}</div>
        {discount > 0 && <div className="small">Subtotal {money(subtotal)} • desconto {money(subtotal - total)}</div>}
        {fee > 0 && <div className="small">Taxa {money(fee)} • cai na conta {money(total - fee)}</div>}
      </div>
      <button className="btn primary block" style={{ marginTop: 14 }} disabled={!total || !names.length || !clientName} onClick={() => askGlow(`Atendi ${clientName}, pagou ${total.toFixed(2)} no ${method === 'credito' ? 'crédito' : method === 'debito' ? 'débito' : method} e fez ${names.join(' e ')}`)}>
        Registrar com a Glow
      </button>
      <p className="tiny muted center" style={{ marginTop: 8 }}>A Glow mostra o cartão de revisão antes de registrar.</p>
    </div>
  )
}

/* ===== Calculadora de mistura ===== */
const RATIOS = [
  { label: '1 : 1', v: 1 },
  { label: '1 : 1,5', v: 1.5 },
  { label: '1 : 2', v: 2 },
  { label: '1 : 3', v: 3 },
]
export function Mistura() {
  const { db, update } = useStore()
  const { toast } = useApp()
  const [tint, setTint] = useState(60)
  const [ratio, setRatio] = useState(1.5)
  const [vol, setVol] = useState('20')
  const [shade, setShade] = useState('')
  const [shade2, setShade2] = useState('')
  const [split, setSplit] = useState(100)
  const [cid, setCid] = useState('')
  const ox = tint * ratio
  const a = (tint * split) / 100
  const b = tint - a
  const text = `${shade || 'Tinta'}${shade2 && split < 100 ? ` (${Math.round(a)} g) + ${shade2} (${Math.round(b)} g)` : ` (${tint} g)`} + OX ${vol} vol. (${Math.round(ox)} ml)`

  return (
    <div className="screen">
      <BackHeader title="Calculadora de mistura" />
      <div className="center"><Sticker src={stickers.tigelaColoracao} size={140} className="sticker-pop" style={{ margin: '0 auto' }} /></div>
      <div className="stack-lg" style={{ marginTop: 10 }}>
        <div className="grid2">
          <Field label="Cor principal"><input className="input" value={shade} onChange={(e) => setShade(e.target.value)} placeholder="Ex.: 7.1" /></Field>
          <Field label="Segunda cor (opcional)"><input className="input" value={shade2} onChange={(e) => setShade2(e.target.value)} placeholder="Ex.: 0.11" /></Field>
        </div>
        {shade2 && (
          <Field label={`Proporção entre as cores: ${split}% / ${100 - split}%`}>
            <input type="range" min={10} max={100} step={5} value={split} onChange={(e) => setSplit(Number(e.target.value))} />
          </Field>
        )}
        <Field label="Quantidade de tinta (g)"><input className="input" type="number" min={0} value={tint} onChange={(e) => setTint(Number(e.target.value))} /></Field>
        <Field label="Proporção tinta : oxidante">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {RATIOS.map((r) => <button key={r.v} className={`chip ${ratio === r.v ? 'on' : ''}`} onClick={() => setRatio(r.v)}>{r.label}</button>)}
          </div>
        </Field>
        <Field label="Volume do oxidante">
          <ChipGroup value={vol} onChange={setVol} options={['10', '20', '30', '40'].map((v) => ({ value: v, label: `${v} vol.` }))} />
        </Field>
      </div>
      <div className="hero" style={{ marginTop: 16 }}>
        <div className="small" style={{ opacity: 0.9 }}>Misture</div>
        <div className="big" style={{ fontSize: 24 }}>{tint} g + {Math.round(ox)} ml</div>
        <div className="small">{text}</div>
      </div>
      <div className="card flat stack" style={{ marginTop: 14 }}>
        <b>Salvar na ficha da cliente</b>
        <select className="input" value={cid} onChange={(e) => setCid(e.target.value)}>
          <option value="">Escolha a cliente</option>
          {[...db.clients].sort((x, y) => x.name.localeCompare(y.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button className="btn primary block" disabled={!cid} onClick={() => { update((d) => ({ ...d, clients: d.clients.map((c) => (c.id === cid ? { ...c, formulas: [...(c.formulas ?? []), { id: uid(), date: today(), text }] } : c)) })); toast('Fórmula salva na ficha.') }}>Salvar fórmula</button>
      </div>
      <p className="tiny muted" style={{ marginTop: 10 }}>Siga sempre a proporção indicada pelo fabricante da coloração.</p>
    </div>
  )
}

/* ===== Checklist ===== */
export function Checklist() {
  const { db, update } = useStore()
  const { push } = useApp()
  const t = today()
  const done = db.checklistDone[t] ?? []
  const block = (title: string, Icon: typeof Sun, items: string[]) => {
    const n = items.filter((i) => done.includes(i)).length
    return (
      <div className="card" style={{ marginTop: 12 }}>
        <div className="row between" style={{ marginBottom: 6 }}><div className="row" style={{ gap: 8 }}><Icon size={18} color="var(--roxo)" /><b>{title}</b></div><span className="small muted">{n}/{items.length}</span></div>
        {items.map((i) => {
          const on = done.includes(i)
          return (
            <button key={i} className="check-row" aria-pressed={on} onClick={() => update((d) => toggleChecklist(d, t, i))}>
              <span className={`checkbox ${on ? 'on' : ''}`}>{on && <Check size={14} />}</span>
              <span style={{ textDecoration: on ? 'line-through' : undefined, color: on ? 'var(--texto-3)' : undefined }}>{i}</span>
            </button>
          )
        })}
      </div>
    )
  }
  const all = [...db.settings.checklistOpen, ...db.settings.checklistClose]
  const complete = all.length > 0 && all.every((i) => done.includes(i))
  return (
    <div className="screen">
      <BackHeader title="Abertura e fechamento" />
      {complete && (
        <div className="card lima-claro row" style={{ padding: 12 }}>
          <Sticker src={stickers.agendaEmDia} size={86} tilt="l" className="sticker-pop" />
          <p className="small" style={{ fontWeight: 600 }}>Tudo feito hoje. Bom descanso!</p>
        </div>
      )}
      {block('Abertura', Sun, db.settings.checklistOpen)}
      {block('Fechamento', Moon, db.settings.checklistClose)}
      <button className="link" style={{ marginTop: 14 }} onClick={() => push({ name: 'ajustes' })}>Editar os itens em Ajustes</button>
    </div>
  )
}

/* ===== Esterilização ===== */
export function Esterilizacao() {
  const { db, update } = useStore()
  const { toast } = useApp()
  const now = new Date()
  const [items, setItems] = useState('Alicates, espátulas')
  const [method, setMethod] = useState('Autoclave 134 °C')
  const log = db.sterilization
  return (
    <div className="screen">
      <BackHeader title="Esterilização" />
      <div className="card roxo row" style={{ padding: 12 }}>
        <ShieldCheck size={36} color="var(--roxo)" />
        <p className="small" style={{ fontWeight: 600 }}>Registre cada ciclo de esterilização. O histórico serve de comprovante para a vigilância sanitária.</p>
      </div>
      <div className="card stack" style={{ marginTop: 12 }}>
        <Field label="Materiais"><input className="input" value={items} onChange={(e) => setItems(e.target.value)} /></Field>
        <Field label="Método">
          <ChipGroup value={method} onChange={setMethod} options={['Autoclave 134 °C', 'Estufa 170 °C', 'Ultrassom + autoclave'].map((m) => ({ value: m, label: m }))} />
        </Field>
        <button className="btn primary block" disabled={!items.trim()} onClick={() => { update((d) => addSterilization(d, { date: today(), time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, items: items.trim(), method })); toast('Ciclo registrado.') }}>Registrar ciclo agora</button>
      </div>
      <div className="section-title"><h2 className="h3">Histórico</h2><span className="small muted">{log.length} registros</span></div>
      <div className="card flat" style={{ padding: 12 }}>
        {log.map((l) => (
          <div className="kv" key={l.id}>
            <div className="col" style={{ gap: 0 }}><b className="small">{l.items}</b><span className="tiny muted">{l.method}</span></div>
            <span className="small muted" style={{ textAlign: 'right' }}>{l.date.split('-').reverse().join('/')}<br />{l.time}</span>
          </div>
        ))}
        {!log.length && <p className="small muted">Nenhum ciclo registrado.</p>}
      </div>
      {log.length > 0 && (
        <button
          className="btn outline block"
          style={{ marginTop: 12 }}
          onClick={() => {
            const csv = 'Data;Hora;Materiais;Método\n' + log.map((l) => `${l.date.split('-').reverse().join('/')};${l.time};${l.items};${l.method}`).join('\n')
            const a = document.createElement('a')
            a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }))
            a.download = `esterilizacao-${today()}.csv`
            a.click()
          }}
        >
          Baixar planilha do histórico
        </button>
      )}
    </div>
  )
}
