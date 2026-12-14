import { useState } from 'react'
import { AlertTriangle, CalendarClock, Minus, Plus, ShoppingCart } from 'lucide-react'
import { productSticker, stickers } from '../assets'
import { useStore } from '../data/store'
import { changeQty, upsertProduct } from '../data/actions'
import { lowStock, nearExpiry } from '../data/selectors'
import type { Category, Product } from '../data/types'
import { diffDays, today, uid } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { BackHeader, ChipGroup, Field, Progress, Sheet, Sticker } from '../ui/components'

const CAT_LABEL: Record<Category, string> = { cabelo: 'Cabelo', unhas: 'Unhas', estetica: 'Estética', cilios: 'Cílios' }

export default function Estoque() {
  const { db, update } = useStore()
  const { toast } = useApp()
  const [cat, setCat] = useState<'todos' | Category>('todos')
  const [editing, setEditing] = useState<Product | null>(null)
  const [showList, setShowList] = useState(false)
  const low = lowStock(db)
  const exp = nearExpiry(db)
  const list = db.products.filter((p) => cat === 'todos' || p.category === cat).sort((a, b) => a.qty / Math.max(1, a.min) - b.qty / Math.max(1, b.min))

  return (
    <div className="screen">
      <BackHeader title="Estoque" right={<button className="icon-btn ghost" aria-label="Lista de compras" onClick={() => setShowList(true)}><ShoppingCart size={20} /></button>} />

      <div className="grid2">
        <button className="card coral tap" onClick={() => setShowList(true)}>
          <div className="row"><AlertTriangle size={22} color="var(--coral)" /><span className="num" style={{ fontSize: 26 }}>{low.length}</span></div>
          <div className="small" style={{ marginTop: 4 }}>{low.length === 1 ? 'Produto no mínimo' : 'Produtos no mínimo'}</div>
        </button>
        <div className="card lima-claro">
          <div className="row"><CalendarClock size={22} color="#5d7a00" /><span className="num" style={{ fontSize: 26 }}>{exp.length}</span></div>
          <div className="small" style={{ marginTop: 4 }}>Perto da validade</div>
        </div>
      </div>

      {low.length === 0 ? (
        <div className="card lima-claro row" style={{ marginTop: 12, padding: 12 }}>
          <Sticker src={stickers.estoqueEmDia} size={96} tilt="l" />
          <p className="small" style={{ fontWeight: 600 }}>Nada acabando. Seu estoque está em dia!</p>
        </div>
      ) : (
        <button className="card coral tap row" style={{ marginTop: 12, padding: 12 }} onClick={() => setShowList(true)}>
          <Sticker src={stickers.horaDeRepor} size={84} tilt="l" />
          <div className="grow">
            <p className="small" style={{ fontWeight: 700 }}>{low.length} {low.length === 1 ? 'produto está acabando' : 'produtos estão acabando'}.</p>
            <p className="small">Toque para ver a lista de compras.</p>
          </div>
        </button>
      )}

      <div style={{ margin: '18px 0 12px' }}>
        <ChipGroup value={cat} onChange={setCat} options={[{ value: 'todos', label: 'Todos' }, ...(Object.keys(CAT_LABEL) as Category[]).map((c) => ({ value: c, label: CAT_LABEL[c] }))]} />
      </div>

      {list.map((p) => {
        const ratio = p.min ? p.qty / (p.min * 2) : 1
        const isLow = p.qty <= p.min
        const days = p.expiry ? diffDays(p.expiry, today()) : undefined
        return (
          <div className="list-item" key={p.id} style={{ alignItems: 'stretch' }}>
            <button onClick={() => setEditing(p)} aria-label={`Editar ${p.name}`} style={{ display: 'grid', placeItems: 'center', width: 56, borderRadius: 12, background: 'var(--blush)', flex: 'none' }}>
              <Sticker src={productSticker(p.name, p.category)} size={46} />
            </button>
            <div className="grow">
              <div className="row between">
                <b className="ellipsis">{p.name}</b>
                {isLow && <span className="badge warn">Acabando</span>}
              </div>
              <div className="small muted">{p.brand} • {p.size}{days !== undefined && days <= 30 ? ` • vence em ${days} dias` : ''}</div>
              <div className="row" style={{ marginTop: 8, gap: 10 }}>
                <div className="grow"><Progress value={ratio * 100} light tone={isLow ? 'warn' : 'ok'} /></div>
                <span className="tiny muted">mín. {p.min}</span>
              </div>
            </div>
            <div className="col" style={{ alignItems: 'center', justifyContent: 'center', gap: 2 }}>
              <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label="Mais um" onClick={() => update((d) => changeQty(d, p.id, 1))}><Plus size={16} /></button>
              <b className="num" aria-label={`${p.qty} unidades`}>{p.qty}</b>
              <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label="Menos um" onClick={() => update((d) => changeQty(d, p.id, -1))}><Minus size={16} /></button>
            </div>
          </div>
        )
      })}

      <button className="btn primary block" style={{ marginTop: 20 }} onClick={() => setEditing({ id: uid(), name: '', brand: '', size: '', category: cat === 'todos' ? 'cabelo' : cat, qty: 1, min: 1 })}>
        <Plus size={20} /> Adicionar produto
      </button>

      <ProductSheet product={editing} onClose={() => setEditing(null)} onSave={(p) => { update((d) => upsertProduct(d, p)); toast('Produto salvo.') }} />
      <Sheet open={showList} onClose={() => setShowList(false)} title="Lista de compras">
        {low.length ? (
          <div className="stack">
            <div className="card flat">
              {low.map((p) => (
                <div className="kv" key={p.id}><span>{p.name} <span className="muted small">({p.brand})</span></span><b>comprar {Math.max(1, p.min * 2 - p.qty)}</b></div>
              ))}
            </div>
            <a
              className="btn wa block"
              href={`https://wa.me/?text=${encodeURIComponent('Lista de compras do salão:\n' + low.map((p) => `• ${p.name} (${p.brand}) – ${Math.max(1, p.min * 2 - p.qty)} un.`).join('\n'))}`}
              target="_blank"
              rel="noopener"
            >
              Compartilhar no WhatsApp
            </a>
          </div>
        ) : (
          <div className="empty"><Sticker src={stickers.estoqueEmDia} size={130} className="sticker-pop" /><p className="muted">Nada para comprar agora.</p></div>
        )}
      </Sheet>
    </div>
  )
}

function ProductSheet({ product, onClose, onSave }: { product: Product | null; onClose: () => void; onSave: (p: Product) => void }) {
  const [p, setP] = useState<Product | null>(product)
  const [lastId, setLastId] = useState<string | undefined>(product?.id)
  if ((product?.id) !== lastId) {
    setLastId(product?.id)
    setP(product)
  }
  if (!product || !p) return null
  const set = (k: keyof Product) => (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: e.target.type === 'number' ? Number(e.target.value) : e.target.value })
  return (
    <Sheet open onClose={onClose} title={p.name ? 'Editar produto' : 'Novo produto'}>
      <div className="stack-lg">
        <Field label="Produto"><input className="input" value={p.name} onChange={set('name')} placeholder="Ex.: Oxidante 30 vol." /></Field>
        <div className="grid2">
          <Field label="Marca"><input className="input" value={p.brand} onChange={set('brand')} /></Field>
          <Field label="Tamanho"><input className="input" value={p.size} onChange={set('size')} placeholder="500 g" /></Field>
        </div>
        <ChipGroup value={p.category} onChange={(c) => setP({ ...p, category: c })} options={(Object.keys(CAT_LABEL) as Category[]).map((c) => ({ value: c, label: CAT_LABEL[c] }))} />
        <div className="grid2">
          <Field label="Quantidade"><input className="input" type="number" min={0} value={p.qty} onChange={set('qty')} /></Field>
          <Field label="Avisar quando chegar em"><input className="input" type="number" min={0} value={p.min} onChange={set('min')} /></Field>
        </div>
        <Field label="Validade (opcional)"><input className="input" type="date" value={p.expiry ?? ''} onChange={(e) => setP({ ...p, expiry: e.target.value || undefined })} /></Field>
        <button className="btn primary block" disabled={!p.name.trim()} onClick={() => { onSave(p); onClose() }}>Salvar</button>
      </div>
    </Sheet>
  )
}
