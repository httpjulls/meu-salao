import { useState } from 'react'
import { AlertTriangle, Calculator, CheckCircle2, Plus, Trash2 } from 'lucide-react'
import { serviceSticker } from '../assets'
import { useStore } from '../data/store'
import type { Category, RecipeItem, Service } from '../data/types'
import { fmtAmount, priceBreakdown, recipeCost, serviceBreakdown, unitCost } from '../lib/costs'
import { money, uid } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { BackHeader, ChipGroup, Field, Sheet, Sticker } from '../ui/components'

export const CAT_LABEL: Record<Category, string> = { cabelo: 'Cabelo', unhas: 'Unhas', estetica: 'Estética', cilios: 'Cílios' }

export default function Servicos() {
  const { db, update } = useStore()
  const { toast, push } = useApp()
  const [edit, setEdit] = useState<Service | null>(null)

  return (
    <div className="screen">
      <BackHeader title="Serviços e preços" right={<button className="icon-btn ghost" aria-label="Calculadora de custo" onClick={() => push({ name: 'preco' })}><Calculator size={20} /></button>} />
      <p className="small muted">Toque num serviço para definir quanto de cada produto ele gasta. Com a ficha técnica, o estoque baixa sozinho e o lucro por hora fica certo.</p>
      {(Object.keys(CAT_LABEL) as Category[]).map((cat) => {
        const list = db.services.filter((s) => s.category === cat)
        if (!list.length) return null
        return (
          <div key={cat}>
            <div className="section-title"><h2 className="h3">{CAT_LABEL[cat]}</h2></div>
            {list.map((s) => {
              const b = serviceBreakdown(db, s)
              return (
                <button key={s.id} className="list-item" onClick={() => setEdit({ ...s, recipe: [...(s.recipe ?? [])] })}>
                  <Sticker src={serviceSticker(s.name, s.category)} size={44} />
                  <div className="grow">
                    <div style={{ fontWeight: 700 }}>{s.name}</div>
                    <div className="small muted">
                      {s.durationMin} min • lucro {money(b.perHour).replace(',00', '')}/h
                      {s.recipe?.length ? ` • ${s.recipe.length} ${s.recipe.length === 1 ? 'produto' : 'produtos'}` : ''}
                    </div>
                  </div>
                  <div className="col" style={{ alignItems: 'flex-end', gap: 4 }}>
                    <b className="num">{money(s.price)}</b>
                    {b.ok ? <span className="badge ok">Preço ok</span> : <span className="badge warn">Abaixo</span>}
                  </div>
                </button>
              )
            })}
          </div>
        )
      })}
      <button className="btn primary block" style={{ marginTop: 20 }} onClick={() => setEdit({ id: uid(), name: '', price: 0, durationMin: 60, category: 'cabelo', recipe: [] })}><Plus size={20} /> Novo serviço</button>

      {edit && (
        <ServiceSheet
          service={edit}
          isNew={!db.services.some((s) => s.id === edit.id)}
          onChange={setEdit}
          onClose={() => setEdit(null)}
          onSave={() => {
            const clean = { ...edit, name: edit.name.trim(), recipe: (edit.recipe ?? []).filter((r) => r.productId && r.amount > 0) }
            update((d) => ({ ...d, services: d.services.some((s) => s.id === clean.id) ? d.services.map((s) => (s.id === clean.id ? clean : s)) : [...d.services, clean] }))
            toast('Serviço salvo.')
            setEdit(null)
          }}
          onDelete={() => {
            update((d) => ({ ...d, services: d.services.filter((s) => s.id !== edit.id) }))
            toast('Serviço removido.')
            setEdit(null)
          }}
        />
      )}
    </div>
  )
}

function ServiceSheet({ service: s, isNew, onChange, onClose, onSave, onDelete }: { service: Service; isNew: boolean; onChange: (s: Service) => void; onClose: () => void; onSave: () => void; onDelete: () => void }) {
  const { db } = useStore()
  const recipe = s.recipe ?? []
  const setRecipe = (r: RecipeItem[]) => onChange({ ...s, recipe: r })
  const cost = recipeCost(db, s)
  const b = priceBreakdown(db.settings, { price: s.price, durationMin: s.durationMin, productCost: cost })
  const used = new Set(recipe.map((r) => r.productId))

  return (
    <Sheet open onClose={onClose} title={isNew ? 'Novo serviço' : s.name}>
      <div className="stack-lg">
        <Field label="Nome"><input className="input" value={s.name} onChange={(e) => onChange({ ...s, name: e.target.value })} placeholder="Ex.: Luzes" /></Field>
        <ChipGroup value={s.category} onChange={(c) => onChange({ ...s, category: c })} options={(Object.keys(CAT_LABEL) as Category[]).map((c) => ({ value: c, label: CAT_LABEL[c] }))} />
        <div className="grid2">
          <Field label="Preço (R$)"><input className="input" type="number" min={0} inputMode="decimal" value={s.price || ''} onChange={(e) => onChange({ ...s, price: Number(e.target.value) })} /></Field>
          <Field label="Duração (min)"><input className="input" type="number" min={5} step={5} value={s.durationMin} onChange={(e) => onChange({ ...s, durationMin: Number(e.target.value) })} /></Field>
        </div>

        <div>
          <div className="h3">Ficha técnica</div>
          <p className="small muted" style={{ margin: '4px 0 10px' }}>Quanto de cada produto este serviço gasta. Ex.: 30 g de pó descolorante.</p>
          {recipe.map((r, i) => {
            const p = db.products.find((x) => x.id === r.productId)
            return (
              <div key={i} className="recipe-row">
                <select className="input" value={r.productId} onChange={(e) => setRecipe(recipe.map((x, j) => (j === i ? { ...x, productId: e.target.value } : x)))} aria-label="Produto">
                  <option value="">Escolha o produto</option>
                  {db.products.map((p) => (
                    <option key={p.id} value={p.id} disabled={used.has(p.id) && p.id !== r.productId}>{p.name} ({p.brand})</option>
                  ))}
                </select>
                <div className="recipe-qty">
                  <input className="input" type="number" min={0} step="any" inputMode="decimal" value={r.amount || ''} onChange={(e) => setRecipe(recipe.map((x, j) => (j === i ? { ...x, amount: Number(e.target.value) } : x)))} aria-label="Quantidade" />
                  <span className="muted small">{p?.unit ?? 'un.'}</span>
                </div>
                <button className="icon-btn ghost" aria-label="Remover produto" onClick={() => setRecipe(recipe.filter((_, j) => j !== i))}><Trash2 size={18} /></button>
                {p && r.amount > 0 && (
                  <div className="tiny muted" style={{ gridColumn: '1 / -1', marginTop: -4 }}>
                    {p.content ? `${fmtAmount(r.amount, p.unit)} de ${p.size} • custa ${money(r.amount * unitCost(p))}` : 'Cadastre o conteúdo e o preço deste produto no estoque para calcular o custo.'}
                  </div>
                )}
              </div>
            )
          })}
          <button className="btn soft sm" onClick={() => setRecipe([...recipe, { productId: '', amount: 0 }])} disabled={!db.products.length}><Plus size={16} /> Adicionar produto</button>
          {!db.products.length && <p className="tiny muted" style={{ marginTop: 6 }}>Cadastre produtos no Estoque primeiro.</p>}
        </div>

        <div className="card flat" style={{ padding: 14 }}>
          <div className="row between" style={{ marginBottom: 6 }}>
            <b>Quanto custa fazer</b>
            {b.ok ? <span className="badge ok"><CheckCircle2 size={12} /> Preço ok</span> : <span className="badge warn"><AlertTriangle size={12} /> Abaixo do justo</span>}
          </div>
          <div className="kv"><span className="muted">Produtos</span><b>{money(b.product)}</b></div>
          <div className="kv"><span className="muted">Custos fixos do tempo</span><b>{money(b.fixed)}</b></div>
          <div className="kv"><span className="muted">Taxa do cartão ({db.settings.fees.credito}%)</span><b>{money(b.fee)}</b></div>
          <div className="kv"><span className="muted">Lucro por atendimento</span><b style={{ color: b.profit < 0 ? '#b4233a' : undefined }}>{money(b.profit)}</b></div>
          <div className="kv"><span className="muted">Lucro por hora</span><b>{money(b.perHour)}</b></div>
          <div className="kv"><span className="muted">Preço justo (margem {db.settings.desiredMargin}%)</span><b style={{ color: 'var(--roxo)' }}>{Number.isFinite(b.fair) ? money(b.fair) : '—'}</b></div>
          {!b.ok && Number.isFinite(b.fair) && (
            <button className="btn soft sm block" style={{ marginTop: 10 }} onClick={() => onChange({ ...s, price: Math.ceil(b.fair) })}>Usar preço justo ({money(Math.ceil(b.fair))})</button>
          )}
        </div>

        <button className="btn primary block" disabled={!s.name.trim() || !s.price} onClick={onSave}>Salvar</button>
        {!isNew && <button className="btn ghost block" onClick={onDelete}>Remover serviço</button>}
      </div>
    </Sheet>
  )
}
