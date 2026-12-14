import { useEffect, useRef, useState } from 'react'
import { Camera, ExternalLink, Plus, Trash2, X } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { registerPurchase, upsertProduct } from '../data/actions'
import type { Product } from '../data/types'
import { money, normalize, today, uid } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { BackHeader, Field, Sheet, Sticker } from '../ui/components'

interface Row { key: string; name: string; productId: string; qty: number; price: number }

/**
 * Lê o texto da página da NFC-e (a que abre pelo QR Code da nota) e extrai os itens.
 * Formato comum da SEFAZ: "NOME (Código: 123) Qtde.:2 UN: UN Vl. Unit.: 24,90 Vl. Total 49,80"
 */
export function parseNfceText(text: string): { name: string; qty: number; price: number }[] {
  const flat = text.replace(/\s+/g, ' ')
  const re = /([^()]+?)\s*\(\s*C[óo]digo:\s*[\w.-]+\s*\)\s*Qtde\.?:\s*([\d.,]+)\s*UN:\s*\S+\s*Vl\.?\s*Unit\.?:\s*([\d.,]+)/gi
  const num = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'))
  const out: { name: string; qty: number; price: number }[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(flat))) {
    const name = m[1].replace(/^.*Vl\.?\s*Total\s*[\d.,]+\s*/i, '').trim()
    out.push({ name, qty: num(m[2]), price: num(m[3]) })
  }
  return out
}

/** Acha o produto do estoque mais parecido com o nome da nota. */
function matchProduct(name: string, products: Product[]) {
  const words = normalize(name).split(/[^a-z0-9]+/).filter((w) => w.length > 2)
  let best: Product | undefined
  let score = 0
  for (const p of products) {
    const pw = normalize(`${p.name} ${p.brand}`)
    const s = words.filter((w) => pw.includes(w)).length
    if (s > score) { score = s; best = p }
  }
  return score >= 1 ? best : undefined
}

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
const BarcodeDetectorCtor = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector

function QrScanner({ onResult, onClose }: { onResult: (v: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const cb = useRef(onResult)
  const [err, setErr] = useState('')
  useEffect(() => {
    cb.current = onResult
  }, [onResult])
  useEffect(() => {
    let stream: MediaStream | undefined
    let raf = 0
    let alive = true
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (!video.current) return
        video.current.srcObject = stream
        await video.current.play()
        const det = new BarcodeDetectorCtor!({ formats: ['qr_code'] })
        const tick = async () => {
          if (!alive || !video.current) return
          try {
            const codes = await det.detect(video.current)
            if (codes[0]) { cb.current(codes[0].rawValue); return }
          } catch { /* continua tentando */ }
          raf = requestAnimationFrame(tick)
        }
        tick()
      } catch {
        setErr('Não consegui abrir a câmera. Libere a câmera para este site e tente de novo.')
      }
    })()
    return () => { alive = false; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()) }
  }, [])
  return (
    <Sheet open onClose={onClose} title="Aponte para o QR Code da nota">
      {err ? <p className="muted">{err}</p> : <video ref={video} playsInline muted style={{ width: '100%', borderRadius: 16, background: '#000' }} />}
      <button className="btn ghost block" style={{ marginTop: 12 }} onClick={onClose}><X size={18} /> Fechar</button>
    </Sheet>
  )
}

export default function Compras() {
  const { db, update } = useStore()
  const { toast, pop } = useApp()
  const [rows, setRows] = useState<Row[]>([])
  const [store, setStore] = useState('')
  const [date, setDate] = useState(today())
  const [scan, setScan] = useState(false)
  const [nfceUrl, setNfceUrl] = useState('')
  const [paste, setPaste] = useState('')
  const total = rows.reduce((s, r) => s + r.qty * r.price, 0)

  const importText = () => {
    const items = parseNfceText(paste)
    if (!items.length) { toast('Não achei produtos nesse texto. Copie a página inteira da nota.'); return }
    setRows((r) => [...r, ...items.map((it) => ({ key: uid(), name: it.name, productId: matchProduct(it.name, db.products)?.id ?? '', qty: it.qty, price: it.price }))])
    setPaste('')
    toast(`${items.length} ${items.length === 1 ? 'produto encontrado' : 'produtos encontrados'}. Confira abaixo.`)
  }

  const save = () => {
    let next = db
    const items = rows.filter((r) => r.qty > 0).map((r) => {
      if (r.productId) return { productId: r.productId, qty: r.qty, price: r.price }
      const p: Product = { id: uid(), name: r.name || 'Produto', brand: '', size: '', category: 'cabelo', qty: 0, min: 1, price: r.price, prices: [] }
      next = upsertProduct(next, p)
      return { productId: p.id, qty: r.qty, price: r.price }
    })
    next = registerPurchase(next, items, store.trim(), date)
    update(() => next)
    toast('Compra registrada! Estoque e preços atualizados.', stickers.estoqueEmDia)
    pop()
  }

  return (
    <div className="screen">
      <BackHeader title="Registrar compra" />
      <div className="card roxo row" style={{ padding: 12 }}>
        <Sticker src={stickers.horaDeRepor} size={80} tilt="l" />
        <p className="small" style={{ fontWeight: 600 }}>A compra soma no estoque, atualiza o último preço de cada produto e entra nas saídas do mês.</p>
      </div>

      <div className="section-title"><h2 className="h3">Pela nota fiscal (NFC-e)</h2></div>
      <div className="stack">
        {BarcodeDetectorCtor && <button className="btn roxo block" onClick={() => setScan(true)}><Camera size={20} /> Ler QR Code da nota</button>}
        {nfceUrl && (
          <a className="btn outline block" href={nfceUrl} target="_blank" rel="noopener"><ExternalLink size={18} /> Abrir a nota</a>
        )}
        <p className="small muted">
          {BarcodeDetectorCtor ? 'Depois de abrir a nota, ' : 'Abra a nota pelo QR Code com a câmera do celular, '}
          selecione todo o texto da página, copie e cole aqui. O app encontra os produtos, quantidades e preços.
        </p>
        <textarea className="input" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Cole aqui o texto da nota" />
        <button className="btn soft block" disabled={!paste.trim()} onClick={importText}>Ler produtos da nota</button>
      </div>

      <div className="section-title"><h2 className="h3">Produtos comprados</h2></div>
      {rows.map((r, i) => (
        <div className="card flat" key={r.key} style={{ padding: 12, marginBottom: 10 }}>
          {r.name && <div className="tiny muted" style={{ marginBottom: 6 }}>Na nota: {r.name}</div>}
          <select className="input" value={r.productId} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, productId: e.target.value } : x)))} aria-label="Produto">
            <option value="">{r.name ? 'Cadastrar como produto novo' : 'Escolha o produto'}</option>
            {db.products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.brand})</option>)}
          </select>
          <div className="row" style={{ marginTop: 8 }}>
            <Field label="Qtd."><input className="input" type="number" min={0} step="any" value={r.qty || ''} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, qty: Number(e.target.value) } : x)))} /></Field>
            <Field label="Preço un. (R$)"><input className="input" type="number" min={0} step="0.01" value={r.price || ''} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)))} /></Field>
            <button className="icon-btn ghost" style={{ alignSelf: 'flex-end' }} aria-label="Remover" onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 size={18} /></button>
          </div>
        </div>
      ))}
      <button className="btn soft sm" onClick={() => setRows([...rows, { key: uid(), name: '', productId: '', qty: 1, price: 0 }])}><Plus size={16} /> Adicionar produto</button>

      <div className="stack-lg" style={{ marginTop: 20 }}>
        <div className="grid2">
          <Field label="Loja"><input className="input" value={store} onChange={(e) => setStore(e.target.value)} placeholder="Onde comprou" /></Field>
          <Field label="Data"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        <div className="row between"><b>Total</b><b className="num" style={{ fontSize: 20 }}>{money(total)}</b></div>
        <button className="btn primary block" disabled={!rows.some((r) => r.qty > 0 && (r.productId || r.name))} onClick={save}>Registrar compra</button>
      </div>

      {scan && (
        <QrScanner
          onClose={() => setScan(false)}
          onResult={(v) => {
            setScan(false)
            if (/^https?:\/\//i.test(v)) { setNfceUrl(v); window.open(v, '_blank', 'noopener') }
            else toast('Esse QR Code não parece ser de uma nota fiscal.')
          }}
        />
      )}
    </div>
  )
}
