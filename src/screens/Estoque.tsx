import { useState } from 'react'
import { AlertTriangle, CalendarClock, Minus, Plus, Receipt, ShoppingCart, TrendingDown } from 'lucide-react'
import { productSticker, stickers } from '../assets'
import { useStore } from '../data/store'
import { changeQty, upsertProduct } from '../data/actions'
import { lowStock, nearExpiry } from '../data/selectors'
import type { Category, Product } from '../data/types'
import { diffDays, fromISO, money, today, uid } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { BackHeader, ChipGroup, Field, Progress, Sheet, Sticker } from '../ui/components'

export const CAT_LABEL: Record<Category, string> = { cabelo: 'Cabelo', unhas: 'Unhas', estetica: 'Estética', cilios: 'Cílios' }

export const fmtQty = (q: number) => (Number.isInteger(q) ? String(q) : q.toLocaleString('pt-BR', { maximumFractionDigits: 1 }))
export const toBuy = (p: Product) => Math.max(1, Math.ceil(p.min * 2 - p.qty))

/** Menor preço já pago por um produto, com a loja. */
export const cheapest = (p: Product) => [...(p.prices ?? [])].sort((a, b) => a.price - b.price)[0]

export function shoppingList(products: Product[]) {
  const items = products.map((p) => ({ p, qty: toBuy(p), price: p.price ?? 0, best: cheapest(p) }))
  return { items, total: items.reduce((s, i) => s + i.qty * i.price, 0) }
}

export default function Estoque() {
  const { db, update } = useStore()
  const { toast, push } = useApp()
  const [cat, setCat] = useState<'todos' | Category>('todos')
  const [editing, setEditing] = useState<Product | null>(null)
  const [showList, setShowList] = useState(false)
  const low = lowStock(db)
  const exp = nearExpiry(db)
  const list = db.products.filter((p) => cat === 'todos' || p.category === cat).sort((a, b) => a.qty / Math.max(1, a.min) - b.qty / Math.max(1, b.min))
  const shop = shoppingList(low)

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
            <p className="small">Lista de compras pronta, cerca de {money(shop.total)}.</p>
          </div>
        </button>
      )}

      {exp.length > 0 && (
        <div className="card flat" style={{ marginTop: 12, padding: 12 }}>
          <div className="row" style={{ marginBottom: 6 }}><CalendarClock size={18} color="#5d7a00" /><b>Use primeiro</b></div>
          {exp.map((p) => {
            const d = diffDays(p.expiry!, today())
            return <div className="kv" key={p.id}><span>{p.name}</span><b style={{ color: d < 0 ? '#b4233a' : undefined }}>{d < 0 ? 'vencido' : d === 0 ? 'vence hoje' : `vence em ${d} dias`}</b></div>
          })}
        </div>
      )}

      <button className="list-item" style={{ marginTop: 12 }} onClick={() => push({ name: 'compras' })}>
        <div className="list-ico roxo"><Receipt size={20} /></div>
        <div className="grow"><div style={{ fontWeight: 700 }}>Registrar compra</div><div className="small muted">Leia o QR Code da nota ou digite os produtos</div></div>
      </button>

      <div style={{ margin: '18px 0 12px' }}>
        <ChipGroup value={cat} onChange={setCat} options={[{ value: 'todos', label: 'Todos' }, ...(Object.keys(CAT_LABEL) as Category[]).map((c) => ({ value: c, label: CAT_LABEL[c] }))]} />
      </div>

      {list.map((p) => {
        const ratio = p.min ? p.qty / (p.min * 2) : 1
        const isLow = p.qty <= p.min
        return (
          <div className="list-item" key={p.id} style={{ alignItems: 'stretch' }}>
            <button onClick={() => setEditing(p)} aria-label={`Editar ${p.name}`} style={{ display: 'grid', placeItems: 'center', width: 56, borderRadius: 12, background: 'var(--blush)', flex: 'none' }}>
              <Sticker src={productSticker(p.name, p.category)} size={46} />
            </button>
            <button className="grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => setEditing(p)}>
              <div className="row between">
                <b className="ellipsis">{p.name}</b>
                {isLow && <span className="badge warn">Acabando</span>}
              </div>
              <div className="small muted ellipsis">{p.brand} • {p.size}{p.price ? ` • ${money(p.price)}` : ''}</div>
              <div className="row" style={{ marginTop: 8, gap: 10 }}>
                <div className="grow"><Progress value={ratio * 100} light tone={isLow ? 'warn' : 'ok'} /></div>
                <span className="tiny muted">mín. {p.min}</span>
              </div>
            </button>
            <div className="col" style={{ alignItems: 'center', justifyContent: 'center', gap: 2 }}>
              <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label="Mais um" onClick={() => update((d) => changeQty(d, p.id, 1))}><Plus size={16} /></button>
              <b className="num" aria-label={`${fmtQty(p.qty)} unidades`}>{fmtQty(p.qty)}</b>
              <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label="Menos um" onClick={() => update((d) => changeQty(d, p.id, -1))}><Minus size={16} /></button>
            </div>
          </div>
        )
      })}

      <button className="btn primary block" style={{ marginTop: 20 }} onClick={() => setEditing({ id: uid(), name: '', brand: '', size: '', category: cat === 'todos' ? 'cabelo' : cat, qty: 1, min: 1, unit: 'g', prices: [] })}>
        <Plus size={20} /> Adicionar produto
      </button>

      <ProductSheet product={editing} onClose={() => setEditing(null)} onSave={(p) => { update((d) => upsertProduct(d, p)); toast('Produto salvo.') }} />
      <Sheet open={showList} onClose={() => setShowList(false)} title="Lista de compras">
        {low.length ? (
          <div className="stack">
            <div className="card flat">
              {shop.items.map(({ p, qty, price, best }) => (
                <div className="kv" key={p.id} style={{ alignItems: 'flex-start' }}>
                  <div className="col" style={{ gap: 0 }}>
                    <span style={{ fontWeight: 600 }}>{qty}× {p.name}</span>
                    <span className="tiny muted">{p.brand}{best ? ` • mais barato: ${money(best.price)} em ${best.store}` : ''}</span>
                  </div>
                  <b>{price ? money(qty * price) : '—'}</b>
                </div>
              ))}
              <div className="kv"><b>Total estimado</b><b className="num">{money(shop.total)}</b></div>
            </div>
            <a
              className="btn wa block"
              href={`https://wa.me/?text=${encodeURIComponent('Lista de compras do salão:\n' + shop.items.map(({ p, qty, price }) => `• ${qty}× ${p.name} (${p.brand})${price ? ` – último preço ${money(price)}` : ''}`).join('\n') + `\nTotal estimado: ${money(shop.total)}`)}`}
              target="_blank"
              rel="noopener"
            >
              Compartilhar no WhatsApp
            </a>
            <button className="btn soft block" onClick={() => { setShowList(false); push({ name: 'compras' }) }}>Já comprei: registrar compra</button>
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
  if (product?.id !== lastId) {
    setLastId(product?.id)
    setP(product)
  }
  if (!product || !p) return null
  const set = (k: keyof Product) => (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: e.target.type === 'number' ? Number(e.target.value) : e.target.value })
  const history = [...(p.prices ?? [])].sort((a, b) => (a.date < b.date ? 1 : -1))
  const best = cheapest(p)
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
          <Field label="Conteúdo da embalagem">
            <div className="recipe-qty">
              <input className="input" type="number" min={0} step="any" value={p.content ?? ''} onChange={(e) => setP({ ...p, content: e.target.value ? Number(e.target.value) : undefined })} placeholder="500" />
              <select className="input" style={{ width: 76, padding: '0 8px' }} value={p.unit ?? 'g'} onChange={(e) => setP({ ...p, unit: e.target.value as Product['unit'] })} aria-label="Unidade">
                <option value="g">g</option><option value="ml">ml</option><option value="un">un.</option>
              </select>
            </div>
          </Field>
          <Field label="Preço da embalagem (R$)"><input className="input" type="number" min={0} step="0.01" inputMode="decimal" value={p.price ?? ''} onChange={(e) => setP({ ...p, price: e.target.value ? Number(e.target.value) : undefined })} /></Field>
        </div>
        <p className="tiny muted" style={{ marginTop: -10 }}>O conteúdo e o preço servem para a ficha técnica calcular quanto cada serviço gasta.</p>
        <div className="grid2">
          <Field label="Quantidade (embalagens)"><input className="input" type="number" min={0} step="any" value={p.qty} onChange={set('qty')} /></Field>
          <Field label="Avisar quando chegar em"><input className="input" type="number" min={0} value={p.min} onChange={set('min')} /></Field>
        </div>
        <Field label="Validade (opcional)"><input className="input" type="date" value={p.expiry ?? ''} onChange={(e) => setP({ ...p, expiry: e.target.value || undefined })} /></Field>

        {history.length > 0 && (
          <div className="card flat" style={{ padding: 12 }}>
            <div className="row" style={{ marginBottom: 4 }}><TrendingDown size={18} color="var(--verde)" /><b>Comparador de preços</b></div>
            {history.map((h, i) => (
              <div className="kv" key={i}>
                <div className="col" style={{ gap: 0 }}><span>{h.store || 'Loja'}</span><span className="tiny muted">{fromISO(h.date).toLocaleDateString('pt-BR')}</span></div>
                <b style={{ color: h === best ? 'var(--verde)' : undefined }}>{money(h.price)}{h === best ? ' • mais barato' : ''}</b>
              </div>
            ))}
          </div>
        )}
        <button className="btn primary block" disabled={!p.name.trim()} onClick={() => { onSave(p); onClose() }}>Salvar</button>
      </div>
    </Sheet>
  )
}
