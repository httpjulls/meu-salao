import { useEffect, useRef, useState } from 'react'
import { Download, ImagePlus, MessageCircle, Share2 } from 'lucide-react'
import { brand, stickers } from '../assets'
import { useStore } from '../data/store'
import { clientStats, lostClients } from '../data/selectors'
import type { Client, DB } from '../data/types'
import { diffDays, fromISO, MONTHS, pad, today, whatsappLink } from '../lib/format'
import { msg } from '../lib/messages'
import { getPhoto } from '../lib/photos'
import { useApp } from '../ui/AppContext'
import { BackHeader, ChipGroup, Field, Sticker } from '../ui/components'
import { LOYAL_MIN } from './Clientes'

/* ===== Posts prontos (antes e depois) ===== */
const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image()
    i.onload = () => res(i)
    i.onerror = rej
    i.src = src
  })

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, r: number) {
  const s = Math.max(w / img.width, h / img.height)
  const sw = w / s, sh = h / s
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.clip()
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h)
  ctx.restore()
}

function tag(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, bg: string) {
  ctx.font = '700 34px Sora, sans-serif'
  const w = ctx.measureText(text).width + 44
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.roundRect(x, y, w, 60, 30)
  ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.fillText(text, x + 22, y + 42)
}

async function renderPost(canvas: HTMLCanvasElement, before: string, after: string, format: 'feed' | 'story', caption: string, salon: string) {
  const W = 1080, H = format === 'feed' ? 1350 : 1920
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  await document.fonts.ready
  const g = ctx.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, '#FFF0F7')
  g.addColorStop(1, '#F3E6FF')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // fita da marca
  const rg = ctx.createLinearGradient(0, 0, W, 300)
  rg.addColorStop(0, '#7828D2')
  rg.addColorStop(1, '#F21885')
  ctx.fillStyle = rg
  ctx.beginPath()
  ctx.moveTo(0, 0); ctx.lineTo(W * 0.62, 0); ctx.bezierCurveTo(W * 0.45, 120, W * 0.25, 160, 0, 260); ctx.closePath()
  ctx.fill()

  const [b, a, logo] = await Promise.all([loadImg(before), loadImg(after), loadImg(brand.icone)])
  const pad = 60, top = format === 'feed' ? 250 : 340, gap = 24
  if (format === 'feed') {
    const w = (W - pad * 2 - gap) / 2, h = 820
    drawCover(ctx, b, pad, top, w, h, 36)
    drawCover(ctx, a, pad + w + gap, top, w, h, 36)
    tag(ctx, 'ANTES', pad + 24, top + 24, '#24132E')
    tag(ctx, 'DEPOIS', pad + w + gap + 24, top + 24, '#F21885')
  } else {
    const w = W - pad * 2, h = 620
    drawCover(ctx, b, pad, top, w, h, 40)
    drawCover(ctx, a, pad, top + h + gap, w, h, 40)
    tag(ctx, 'ANTES', pad + 28, top + 28, '#24132E')
    tag(ctx, 'DEPOIS', pad + 28, top + h + gap + 28, '#F21885')
  }
  ctx.drawImage(logo, W - 190, 60, 130, 130 * (logo.height / logo.width))
  ctx.fillStyle = '#24132E'
  ctx.font = '700 64px Unbounded, sans-serif'
  ctx.fillText(caption || 'Transformação', pad, H - (format === 'feed' ? 150 : 260))
  ctx.font = '600 36px "Plus Jakarta Sans", sans-serif'
  ctx.fillStyle = '#6B5A78'
  ctx.fillText(salon || 'Meu Salão', pad, H - (format === 'feed' ? 90 : 190))
}

export function Posts() {
  const { db } = useStore()
  const { toast } = useApp()
  const canvas = useRef<HTMLCanvasElement>(null)
  const allowed = db.clients.filter((c) => c.imageConsent && (c.photos ?? []).length > 0)
  const [cid, setCid] = useState(allowed[0]?.id ?? '')
  const [before, setBefore] = useState('')
  const [after, setAfter] = useState('')
  const [format, setFormat] = useState<'feed' | 'story'>('feed')
  const [caption, setCaption] = useState('Antes e depois ✨')
  const [urls, setUrls] = useState<Record<string, string>>({})
  const c = db.clients.find((x) => x.id === cid)

  useEffect(() => {
    let alive = true
    const made: string[] = []
    ;(async () => {
      const out: Record<string, string> = {}
      for (const p of c?.photos ?? []) {
        const b = await getPhoto(p.id)
        if (b) { out[p.id] = URL.createObjectURL(b); made.push(out[p.id]) }
      }
      if (alive) {
        setUrls(out)
        const ph = c?.photos ?? []
        setBefore(out[ph.find((p) => p.kind === 'antes')?.id ?? ''] ?? '')
        setAfter(out[[...ph].reverse().find((p) => p.kind === 'depois')?.id ?? ''] ?? '')
      }
    })()
    return () => { alive = false; made.forEach((u) => URL.revokeObjectURL(u)) }
  }, [c])

  useEffect(() => {
    if (canvas.current && before && after) renderPost(canvas.current, before, after, format, caption, db.settings.salonName).catch(() => {})
  }, [before, after, format, caption, db.settings.salonName])

  const upload = (set: (u: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) set(URL.createObjectURL(f))
  }
  const blob = () => new Promise<Blob | null>((r) => canvas.current?.toBlob(r, 'image/png'))
  const download = async () => {
    const b = await blob()
    if (!b) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(b)
    a.download = `meu-salao-antes-depois-${format}.png`
    a.click()
  }
  const share = async () => {
    const b = await blob()
    if (!b) return
    const file = new File([b], 'antes-depois.png', { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: caption }).catch(() => {})
    else { download(); toast('Imagem baixada. É só postar!') }
  }

  return (
    <div className="screen">
      <BackHeader title="Posts prontos" />
      <p className="small muted">Monte um post de antes e depois com a cara do Meu Salão. Só aparecem clientes que autorizaram o uso de imagem.</p>
      <div className="stack-lg" style={{ marginTop: 14 }}>
        <Field label="Cliente">
          <select className="input" value={cid} onChange={(e) => setCid(e.target.value)}>
            <option value="">Usar fotos do aparelho</option>
            {allowed.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </Field>
        {c ? (
          <div>
            <div className="small muted" style={{ marginBottom: 6 }}>Toque para escolher o antes (1º toque) e o depois (2º toque)</div>
            <div className="gallery">
              {(c.photos ?? []).map((p) => urls[p.id] && (
                <button key={p.id} className={`thumb ${urls[p.id] === before ? 'sel-a' : urls[p.id] === after ? 'sel-d' : ''}`} onClick={() => (p.kind === 'antes' ? setBefore(urls[p.id]) : setAfter(urls[p.id]))}>
                  <img src={urls[p.id]} alt="" /><span className={`thumb-tag ${p.kind}`}>{p.kind}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid2">
            <label className="btn outline"><ImagePlus size={18} /> Antes<input type="file" accept="image/*" hidden onChange={upload(setBefore)} /></label>
            <label className="btn outline"><ImagePlus size={18} /> Depois<input type="file" accept="image/*" hidden onChange={upload(setAfter)} /></label>
          </div>
        )}
        <ChipGroup value={format} onChange={setFormat} options={[{ value: 'feed', label: 'Feed (4:5)' }, { value: 'story', label: 'Stories (9:16)' }]} />
        <Field label="Frase"><input className="input" value={caption} maxLength={22} onChange={(e) => setCaption(e.target.value)} /></Field>
      </div>
      {before && after ? (
        <>
          <canvas ref={canvas} style={{ width: '100%', borderRadius: 18, marginTop: 16, boxShadow: 'var(--sombra)' }} />
          <div className="grid2" style={{ marginTop: 12 }}>
            <button className="btn outline" onClick={download}><Download size={18} /> Baixar</button>
            <button className="btn primary" onClick={share}><Share2 size={18} /> Compartilhar</button>
          </div>
        </>
      ) : (
        <div className="empty"><Sticker src={stickers.secador} size={110} /><p className="muted small">Escolha uma foto de antes e uma de depois.</p></div>
      )}
    </div>
  )
}

/* ===== Campanhas por data ===== */
type Audience = 'todas' | 'fieis' | 'sumidas' | 'mes'

const nthWeekday = (y: number, m: number, weekday: number, n: number) => {
  const d = new Date(y, m, 1)
  const add = (weekday - d.getDay() + 7) % 7
  return new Date(y, m, 1 + add + (n - 1) * 7)
}
const lastWeekday = (y: number, m: number, weekday: number) => {
  const d = new Date(y, m + 1, 0)
  d.setDate(d.getDate() - ((d.getDay() - weekday + 7) % 7))
  return d
}
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function campaigns(year: number) {
  return [
    { id: 'mulher', name: 'Dia da Mulher', date: `${year}-03-08`, audience: 'todas' as Audience, text: 'No Dia da Mulher, você merece um cuidado especial: 15% de desconto em qualquer serviço nesta semana. Bora se dar esse presente?' },
    { id: 'maes', name: 'Dia das Mães', date: iso(nthWeekday(year, 4, 0, 2)), audience: 'todas' as Audience, text: 'Dia das Mães chegando! Que tal presentear sua mãe com um momento de beleza? Temos vale-presente e horários especiais para vocês duas.' },
    { id: 'namorados', name: 'Dia dos Namorados', date: `${year}-06-12`, audience: 'todas' as Audience, text: 'Dia dos Namorados está aí! Garanta seu horário para ficar ainda mais linda. As vagas da semana estão acabando.' },
    { id: 'black', name: 'Black Friday', date: iso(lastWeekday(year, 10, 5)), audience: 'sumidas' as Audience, text: 'Black Friday no salão: 20% de desconto para você voltar a se cuidar com a gente. Vale só nesta semana!' },
    { id: 'formatura', name: 'Formaturas', date: `${year}-12-05`, audience: 'todas' as Audience, text: 'Temporada de formaturas! Penteado, maquiagem e unhas para você brilhar na sua festa ou na de quem você ama. Reserve com antecedência.' },
    { id: 'natal', name: 'Natal e Ano Novo', date: `${year}-12-20`, audience: 'fieis' as Audience, text: 'Para fechar o ano linda: reservei horários especiais para as minhas clientes mais queridas antes do Natal e do Réveillon. Quer o seu?' },
  ]
}

function audienceOf(db: DB, a: Audience): Client[] {
  if (a === 'fieis') return db.clients.filter((c) => clientStats(db, c).count >= LOYAL_MIN)
  if (a === 'sumidas') return lostClients(db).map(({ c }) => c)
  if (a === 'mes') return db.clients.filter((c) => c.birthday?.slice(0, 2) === today().slice(5, 7))
  return db.clients
}

export function Campanhas() {
  const { db } = useStore()
  const t = today()
  const y = Number(t.slice(0, 4))
  const list = [...campaigns(y), ...campaigns(y + 1)]
    .map((c) => ({ ...c, inDays: diffDays(c.date, t) }))
    .filter((c) => c.inDays >= -7 && c.inDays <= 365)
    .sort((a, b) => a.inDays - b.inDays)
    .slice(0, 6)
  const custom = { id: 'custom', name: 'Promoção para horários vazios', date: t, inDays: 0, audience: 'todas' as Audience, text: 'Tenho horários livres nas terças e quartas pela manhã com 15% de desconto. Quer aproveitar?' }
  const [sel, setSel] = useState(list[0]?.id ?? 'custom')
  const camp = [...list, custom].find((c) => c.id === sel)!
  const [aud, setAud] = useState<Audience>(camp.audience)
  const [text, setText] = useState(camp.text)
  const pick = (id: string) => {
    const c = [...list, custom].find((x) => x.id === id)!
    setSel(id)
    setAud(c.audience)
    setText(c.text)
  }
  const people = audienceOf(db, aud).filter((c) => c.phone)

  return (
    <div className="screen">
      <BackHeader title="Campanhas por data" />
      <div className="card coral row" style={{ padding: 12 }}>
        <Sticker src={stickers.donaDoNegocio} size={96} tilt="l" />
        <p className="small" style={{ fontWeight: 600 }}>Datas especiais com mensagem pronta para as clientes certas.</p>
      </div>
      <div className="stack" style={{ marginTop: 14 }}>
        {[...list, custom].map((c) => (
          <button key={c.id} className={`list-item ${sel === c.id ? 'selected' : ''}`} onClick={() => pick(c.id)}>
            <div className="date-chip"><b>{fromISO(c.date).getDate()}</b><span>{MONTHS[fromISO(c.date).getMonth()].slice(0, 3)}</span></div>
            <div className="grow"><div style={{ fontWeight: 700 }}>{c.name}</div><div className="small muted">{c.id === 'custom' ? 'Quando quiser' : c.inDays < 0 ? 'Acabou de passar' : c.inDays === 0 ? 'Hoje' : `Em ${c.inDays} dias`}</div></div>
          </button>
        ))}
      </div>
      <div className="stack-lg" style={{ marginTop: 16 }}>
        <Field label="Para quem">
          <ChipGroup value={aud} onChange={setAud} options={[{ value: 'todas', label: 'Todas' }, { value: 'fieis', label: 'Fiéis' }, { value: 'sumidas', label: 'Sumidas' }, { value: 'mes', label: 'Aniversariantes do mês' }]} />
        </Field>
        <Field label="Mensagem"><textarea className="input" style={{ minHeight: 120 }} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      </div>
      <div className="section-title"><h2 className="h3">Enviar para {people.length} {people.length === 1 ? 'cliente' : 'clientes'}</h2></div>
      {people.map((c) => (
        <div className="list-item" key={c.id}>
          <div className="grow"><b>{c.name}</b></div>
          <a className="btn wa sm" href={whatsappLink(c.phone, msg.promocao(c.name, text))} target="_blank" rel="noopener"><MessageCircle size={16} /> Enviar</a>
        </div>
      ))}
      {!people.length && <p className="muted small">Nenhuma cliente nesse grupo.</p>}
      <p className="tiny muted" style={{ marginTop: 10 }}>O WhatsApp não permite envio em massa por link, então é uma mensagem por vez, já escrita.</p>
    </div>
  )
}
