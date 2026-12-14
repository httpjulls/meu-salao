import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { fixedPerHour, priceBreakdown, unitCost } from '../lib/costs'
import { money } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { BackHeader, Field, Sticker } from '../ui/components'

type Line = { productId: string; amount: number }

/** Calculadora de custo e preço justo de um serviço. */
export default function Preco() {
  const { db } = useStore()
  const { push } = useApp()
  const st = db.settings
  const [serviceId, setServiceId] = useState('')
  const [price, setPrice] = useState(0)
  const [dur, setDur] = useState(60)
  const [lines, setLines] = useState<Line[]>([])
  const [extra, setExtra] = useState(0) // descartáveis e outros custos
  const [fee, setFee] = useState<'pix' | 'debito' | 'credito' | 'parcelado'>('credito')
  const [margin, setMargin] = useState(st.desiredMargin)

  const pick = (id: string) => {
    setServiceId(id)
    const s = db.services.find((x) => x.id === id)
    if (!s) return
    setPrice(s.price)
    setDur(s.durationMin)
    setLines((s.recipe ?? []).map((r) => ({ ...r })))
  }
  const productCost = lines.reduce((sum, l) => sum + l.amount * unitCost(db.products.find((p) => p.id === l.productId)), 0) + extra
  const feeP = st.fees[fee]
  const b = priceBreakdown(st, { price, durationMin: dur, productCost, feePct: feeP, margin })

  return (
    <div className="screen">
      <BackHeader title="Calculadora de custo" />
      <div className="card lima-claro row" style={{ padding: 12 }}>
        <Sticker src={stickers.lucroNoCaixa} size={84} tilt="l" />
        <p className="small" style={{ fontWeight: 600 }}>Descubra quanto custa fazer cada serviço e qual o preço mínimo para ele valer a pena.</p>
      </div>

      <div className="stack-lg" style={{ marginTop: 16 }}>
        <Field label="Partir de um serviço (opcional)">
          <select className="input" value={serviceId} onChange={(e) => pick(e.target.value)}>
            <option value="">Calcular do zero</option>
            {db.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <div className="grid2">
          <Field label="Preço cobrado (R$)"><input className="input" type="number" inputMode="decimal" min={0} value={price || ''} onChange={(e) => setPrice(Number(e.target.value))} /></Field>
          <Field label="Tempo (min)"><input className="input" type="number" min={5} step={5} value={dur} onChange={(e) => setDur(Number(e.target.value))} /></Field>
        </div>

        <div>
          <div className="field"><label>Produtos usados</label></div>
          {lines.map((l, i) => {
            const p = db.products.find((x) => x.id === l.productId)
            return (
              <div className="recipe-row" key={i}>
                <select className="input" value={l.productId} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, productId: e.target.value } : x)))}>
                  <option value="">Produto</option>
                  {db.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <div className="recipe-qty">
                  <input className="input" type="number" step="any" min={0} value={l.amount || ''} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, amount: Number(e.target.value) } : x)))} />
                  <span className="small muted">{p?.unit ?? 'un.'}</span>
                </div>
                <button className="icon-btn ghost" aria-label="Remover" onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 size={18} /></button>
              </div>
            )
          })}
          <button className="btn soft sm" onClick={() => setLines([...lines, { productId: '', amount: 0 }])}><Plus size={16} /> Produto</button>
        </div>
        <Field label="Descartáveis e outros (R$)"><input className="input" type="number" inputMode="decimal" min={0} value={extra || ''} onChange={(e) => setExtra(Number(e.target.value))} placeholder="Luvas, papel alumínio, lixa…" /></Field>

        <div className="grid2">
          <Field label="Forma de pagamento">
            <select className="input" value={fee} onChange={(e) => setFee(e.target.value as typeof fee)}>
              <option value="pix">Pix ({st.fees.pix}%)</option>
              <option value="debito">Débito ({st.fees.debito}%)</option>
              <option value="credito">Crédito ({st.fees.credito}%)</option>
              <option value="parcelado">Parcelado ({st.fees.parcelado}%)</option>
            </select>
          </Field>
          <Field label="Margem de lucro (%)"><input className="input" type="number" min={0} max={90} value={margin} onChange={(e) => setMargin(Number(e.target.value))} /></Field>
        </div>
      </div>

      <div className={`card ${b.ok ? 'lima-claro' : 'coral'}`} style={{ marginTop: 18 }}>
        <div className="small muted" style={{ fontWeight: 600 }}>Preço justo</div>
        <div className="num" style={{ fontSize: 32 }}>{Number.isFinite(b.fair) ? money(b.fair) : '—'}</div>
        <div className="small" style={{ fontWeight: 600, marginTop: 4 }}>
          {!price ? 'Coloque o preço que você cobra para comparar.' : b.ok ? `Seu preço de ${money(price)} está bom.` : `Seu preço está ${money(b.fair - price)} abaixo do que deveria.`}
        </div>
      </div>
      <div className="card flat" style={{ marginTop: 12 }}>
        <div className="kv"><span className="muted">Produtos e descartáveis</span><b>{money(b.product)}</b></div>
        <div className="kv"><span className="muted">Custos fixos ({money(fixedPerHour(st))}/h × {(dur / 60).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} h)</span><b>{money(b.fixed)}</b></div>
        <div className="kv"><span className="muted">Taxa da maquininha ({feeP}%)</span><b>{money(b.fee)}</b></div>
        <div className="kv"><span className="muted">Custo total</span><b>{money(b.cost)}</b></div>
        <div className="kv"><span className="muted">Lucro no atendimento</span><b style={{ color: b.profit < 0 ? '#b4233a' : 'var(--verde)' }}>{money(b.profit)}</b></div>
        <div className="kv"><span className="muted">Lucro por hora</span><b>{money(b.perHour)}</b></div>
      </div>

      {price > 0 && (
        <>
          <div className="section-title"><h2 className="h3">Quanto cai na conta</h2></div>
          <div className="card flat">
            {(['pix', 'debito', 'credito', 'parcelado'] as const).map((k) => (
              <div className="kv" key={k}>
                <span className="muted">{{ pix: 'Pix', debito: 'Débito', credito: 'Crédito à vista', parcelado: 'Crédito parcelado' }[k]} ({st.fees[k]}%)</span>
                <b>{money(price * (1 - st.fees[k] / 100))}</b>
              </div>
            ))}
          </div>
        </>
      )}
      <p className="tiny muted" style={{ marginTop: 14 }}>
        Custos fixos do mês ({money(st.fixedCosts)}), horas trabalhadas ({st.workHoursMonth} h) e taxas ficam em{' '}
        <button className="link" style={{ fontSize: 12 }} onClick={() => push({ name: 'ajustes' })}>Ajustes</button>.
      </p>
    </div>
  )
}
