import { useEffect, useRef, useState } from 'react'
import { Camera, Copy, ExternalLink, ImagePlus, AtSign, Link2, Loader2, MapPin, MessageCircle, Plus, Share2, Trash2, X } from 'lucide-react'
import '../cloud/cloud.css'
import { serviceSticker, stickers } from '../assets'
import { defaultCatalog, slugify, slugProblem, type CatalogConfig, type DayHours } from '../cloud/catalog'
import { catalogUrl, publicHost } from '../cloud/client'
import { useCloud } from '../cloud/CloudContext'
import { compressImage } from '../cloud/images'
import { useStore } from '../data/store'
import { minToTime, money, timeToMin, WEEKDAYS_SHORT } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { BackHeader, Field, Glow, Sticker } from '../ui/components'
import { PedidosLista } from './PedidosCatalogo'
import { LoginForm, SyncPill } from './Conta'

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className="switch" onClick={() => onChange(!on)} />
}

/** Botão invisível de escolher foto. */
function PhotoPicker({ onPick, children, className, style, label }: { onPick: (f: File) => void; children: React.ReactNode; className?: string; style?: React.CSSProperties; label: string }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className={className} style={style} onClick={() => ref.current?.click()} aria-label={label}>{children}</button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onPick(f)
          e.target.value = ''
        }}
      />
    </>
  )
}

const ORDER = [1, 2, 3, 4, 5, 6, 0] // segunda a domingo

export default function MeuCatalogo() {
  const { db, update } = useStore()
  const cloud = useCloud()
  const { toast } = useApp()
  const [uploading, setUploading] = useState<string | null>(null)
  const c = db.catalogo
  const [slugDraft, setSlugDraft] = useState(c?.slug ?? '')
  const [slugSeen, setSlugSeen] = useState(c?.slug)
  if (c?.slug !== slugSeen) {
    setSlugSeen(c?.slug)
    setSlugDraft(c?.slug ?? '')
  }

  // cria a configuração padrão na primeira visita (depois do login)
  useEffect(() => {
    if (cloud.user && !db.catalogo) update((d) => (d.catalogo ? d : { ...d, catalogo: defaultCatalog(d) }))
  }, [cloud.user, db.catalogo, update])

  if (!cloud.configured || !cloud.user)
    return (
      <div className="screen">
        <BackHeader title="Meu catálogo" />
        <div className="card rosa" style={{ padding: 18 }}>
          <div className="row top">
            <div className="grow">
              <h2 className="h2">Seu salão com link próprio</h2>
              <p className="small" style={{ marginTop: 8 }}>
                Um catálogo online com seus serviços, preços, fotos e horários livres. A cliente escolhe e pede o horário, e o pedido cai direto na sua Agenda.
              </p>
            </div>
            <Sticker src={stickers.agendaCalendario} size={96} tilt="r" />
          </div>
          <div className="link-box" style={{ marginTop: 14 }}><Link2 size={16} /><span>{publicHost}/{slugify(db.settings.salonName) || 'seu-salao'}</span></div>
        </div>
        <div style={{ marginTop: 20 }}>
          {cloud.configured ? (
            <>
              <p className="small muted" style={{ marginBottom: 14 }}>Para publicar, entre na sua conta (ou crie uma, é rapidinho):</p>
              <LoginForm startWith="criar" />
            </>
          ) : (
            <div className="card row top">
              <Glow mood="surpresa" size={56} />
              <p className="small muted grow">O catálogo precisa da nuvem, que ainda não foi ligada neste app. Assim que estiver configurada, é só voltar aqui.</p>
            </div>
          )}
        </div>
      </div>
    )

  if (!c)
    return (
      <div className="screen">
        <BackHeader title="Meu catálogo" />
        <div className="empty"><Loader2 className="spin" /></div>
      </div>
    )

  const set = (patch: Partial<CatalogConfig>) => update((d) => (d.catalogo ? { ...d, catalogo: { ...d.catalogo, ...patch } } : d))
  const url = catalogUrl(c.slug)
  const problem = slugProblem(slugDraft)

  const pick = async (kind: 'logo' | 'capa' | 'galeria', f: File) => {
    setUploading(kind)
    try {
      const blob = await compressImage(f, kind === 'logo' ? 480 : 1600)
      const link = await cloud.uploadPhoto(blob)
      if (kind === 'galeria') update((d) => (d.catalogo ? { ...d, catalogo: { ...d.catalogo, galeria: [...d.catalogo.galeria, link] } } : d))
      else {
        const old = c[kind]
        set({ [kind]: link })
        if (old) cloud.removePhoto(old)
      }
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setUploading(null)
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      toast('Link copiado! Cole na bio do Instagram ou no WhatsApp.')
    } catch {
      toast(url)
    }
  }
  const share = () => {
    if (navigator.share) navigator.share({ title: db.settings.salonName || 'Meu Salão', text: 'Veja meus serviços e peça seu horário:', url }).catch(() => {})
    else copy()
  }
  const setDay = (dow: number, patch: Partial<DayHours>) =>
    set({ horarios: c.horarios.map((h, i) => (i === dow ? { ...h, ...patch } : h)) })

  return (
    <div className="screen">
      <BackHeader title="Meu catálogo" />

      {/* Status e link */}
      <div className={`card ${c.publicado ? 'lima-claro' : 'rosa'}`} style={{ padding: 16 }}>
        <div className="switch-row" style={{ paddingTop: 0 }}>
          <div className="grow">
            <b>{c.publicado ? 'Catálogo no ar' : 'Catálogo fora do ar'}</b>
            <div className="small muted">{c.publicado ? 'Qualquer pessoa com o link pode ver.' : 'Só você vê. Publique quando estiver pronto.'}</div>
          </div>
          <Switch on={c.publicado} label="Catálogo publicado" onChange={(v) => { set({ publicado: v }); if (v) toast('Seu catálogo está no ar!', stickers.metaAlcancada) }} />
        </div>
        <div className="link-box">
          <Link2 size={16} style={{ flex: 'none' }} />
          <span>{url.replace(/^https?:\/\//, '')}</span>
          <button className="icon-btn" style={{ width: 38, height: 38 }} onClick={copy} aria-label="Copiar link"><Copy size={17} /></button>
        </div>
        <div className="grid2" style={{ marginTop: 10 }}>
          <button className="btn soft sm" onClick={share}><Share2 size={16} /> Compartilhar</button>
          <a className="btn outline sm" href={url} target="_blank" rel="noopener"><ExternalLink size={16} /> Ver página</a>
        </div>
        <div className="row between" style={{ marginTop: 12 }}>
          {cloud.publish.state === 'erro' ? (
            <span className="small" style={{ color: '#b04414', fontWeight: 600 }}>{cloud.publish.error}</span>
          ) : cloud.publish.state === 'saving' ? (
            <span className="sync-pill wait"><Loader2 size={14} className="spin" /> Salvando no catálogo</span>
          ) : (
            <SyncPill state={cloud.sync.state === 'off' ? 'off' : cloud.publish.state === 'ok' ? 'ok' : cloud.sync.state} lastAt={cloud.sync.lastAt} />
          )}
        </div>
      </div>

      {/* Pedidos */}
      <div className="section-title"><h2 className="h3">Pedidos de horário</h2>{cloud.pedidos.length > 0 && <span className="badge rosa">{cloud.pedidos.length} novos</span>}</div>
      <PedidosLista />

      {/* Fotos */}
      <div className="section-title"><h2 className="h3">Capa e logo</h2></div>
      <div className="cover-edit">
        {c.capa ? <img className="cover" src={c.capa} alt="" /> : <span className="small" style={{ opacity: 0.9 }}>Foto de capa (ex.: seu espaço)</span>}
        <PhotoPicker className="photo-btn" label="Trocar capa" onPick={(f) => pick('capa', f)}>
          {uploading === 'capa' ? <Loader2 size={16} className="spin" /> : <Camera size={16} />} Capa
        </PhotoPicker>
        <div className="logo-edit">
          <div className="logo-circle">{c.logo ? <img src={c.logo} alt="Logo" /> : <Glow mood="feliz" size={56} />}</div>
          <PhotoPicker className="mini-btn" label="Trocar logo" onPick={(f) => pick('logo', f)}>
            {uploading === 'logo' ? <Loader2 size={14} className="spin" /> : <Camera size={14} />}
          </PhotoPicker>
        </div>
      </div>

      {/* Link */}
      <div className="section-title"><h2 className="h3">Seu link</h2></div>
      <div className="slug-input">
        <span>{publicHost}/</span>
        <input
          value={slugDraft}
          onChange={(e) => setSlugDraft(slugify(e.target.value.replace(/\s/g, '-')) + (e.target.value.endsWith('-') ? '-' : ''))}
          onBlur={() => {
            const s = slugDraft.replace(/-+$/, '')
            setSlugDraft(s)
            if (!slugProblem(s) && s !== c.slug) set({ slug: s })
          }}
          aria-label="Endereço do catálogo"
        />
      </div>
      <p className="tiny muted" style={{ marginTop: 6, color: problem ? '#b04414' : undefined }}>{problem ?? 'Ao trocar o link, o antigo para de funcionar.'}</p>

      {/* Sobre */}
      <div className="section-title"><h2 className="h3">Sobre o salão</h2></div>
      <div className="stack-lg">
        <Field label="Apresentação">
          <textarea className="input" maxLength={400} value={c.bio} placeholder="Ex.: Especialista em loiros e unhas em gel. Atendo com hora marcada, com café e carinho. 💖" onChange={(e) => set({ bio: e.target.value })} />
        </Field>
        <Field label="Endereço">
          <div className="search"><MapPin size={18} /><input className="input" value={c.endereco} placeholder="Rua, número, bairro, cidade" onChange={(e) => set({ endereco: e.target.value })} /></div>
        </Field>
        <div className="grid2">
          <Field label="WhatsApp">
            <div className="search"><MessageCircle size={18} /><input className="input" inputMode="tel" value={c.whatsapp} placeholder="(21) 99999-9999" onChange={(e) => set({ whatsapp: e.target.value })} /></div>
          </Field>
          <Field label="Instagram">
            <div className="search"><AtSign size={18} /><input className="input" value={c.instagram} placeholder="@seusalao" onChange={(e) => set({ instagram: e.target.value.trim() })} /></div>
          </Field>
        </div>
      </div>

      {/* Galeria */}
      <div className="section-title"><h2 className="h3">Galeria de trabalhos</h2><span className="small muted">{c.galeria.length}/12</span></div>
      <div className="gallery">
        {c.galeria.map((src) => (
          <div className="ph" key={src}>
            <img src={src} alt="" loading="lazy" />
            <button
              className="rm"
              aria-label="Tirar foto da galeria"
              onClick={() => {
                update((d) => (d.catalogo ? { ...d, catalogo: { ...d.catalogo, galeria: d.catalogo.galeria.filter((x) => x !== src) } } : d))
                cloud.removePhoto(src)
              }}
            >
              <X size={16} />
            </button>
          </div>
        ))}
        {c.galeria.length < 12 && (
          <PhotoPicker className="add" label="Adicionar foto" onPick={(f) => pick('galeria', f)}>
            {uploading === 'galeria' ? <Loader2 className="spin" /> : <ImagePlus size={26} />}
          </PhotoPicker>
        )}
      </div>

      {/* Serviços */}
      <div className="section-title"><h2 className="h3">Serviços no catálogo</h2><span className="small muted">{c.servicos.length} de {db.services.length}</span></div>
      <div className="card flat" style={{ padding: '4px 14px' }}>
        <div className="switch-row">
          <div className="grow"><b>Mostrar preços</b><div className="small muted">Se desligar, aparece "consulte".</div></div>
          <Switch on={c.mostrarPrecos} label="Mostrar preços" onChange={(v) => set({ mostrarPrecos: v })} />
        </div>
        {db.services.map((s) => (
          <div className="switch-row" key={s.id}>
            <Sticker src={serviceSticker(s.name, s.category)} size={36} />
            <div className="grow"><div style={{ fontWeight: 700 }}>{s.name}</div><div className="small muted">{money(s.price)} • {s.durationMin} min</div></div>
            <Switch
              on={c.servicos.includes(s.id)}
              label={`Mostrar ${s.name}`}
              onChange={(v) => set({ servicos: v ? [...c.servicos, s.id] : c.servicos.filter((x) => x !== s.id) })}
            />
          </div>
        ))}
      </div>
      <p className="tiny muted" style={{ marginTop: 6 }}>Nomes, preços e durações vêm de Mais › Serviços e preços.</p>

      {/* Horários */}
      <div className="section-title"><h2 className="h3">Horários de atendimento</h2></div>
      <div className="card flat" style={{ padding: '4px 14px' }}>
        {ORDER.map((dow) => {
          const h = c.horarios[dow]
          return (
            <div className="hours-row" key={dow}>
              <b>{WEEKDAYS_SHORT[dow]}</b>
              {h.aberto ? (
                <div className="times">
                  <input type="time" step={900} value={minToTime(h.inicio)} aria-label={`Abre ${WEEKDAYS_SHORT[dow]}`} onChange={(e) => e.target.value && setDay(dow, { inicio: timeToMin(e.target.value) })} />
                  <span className="small muted">às</span>
                  <input type="time" step={900} value={minToTime(h.fim)} aria-label={`Fecha ${WEEKDAYS_SHORT[dow]}`} onChange={(e) => e.target.value && setDay(dow, { fim: timeToMin(e.target.value) })} />
                </div>
              ) : (
                <span className="small muted">Fechado</span>
              )}
              <Switch on={h.aberto} label={`Aberto ${WEEKDAYS_SHORT[dow]}`} onChange={(v) => setDay(dow, { aberto: v })} />
            </div>
          )
        })}
      </div>

      {/* Regras dos pedidos */}
      <div className="section-title"><h2 className="h3">Pedidos pelo catálogo</h2></div>
      <div className="card flat" style={{ padding: '4px 14px' }}>
        <div className="switch-row">
          <div className="grow"><b>Receber pedidos de horário</b><div className="small muted">Se desligar, o catálogo mostra só o botão do WhatsApp.</div></div>
          <Switch on={c.aceitaPedidos} label="Receber pedidos" onChange={(v) => set({ aceitaPedidos: v })} />
        </div>
        {c.aceitaPedidos && (
          <>
            <div className="switch-row">
              <div className="grow"><b>Antecedência mínima</b><div className="small muted">Horas antes do atendimento</div></div>
              <select className="input" style={{ width: 110, height: 42 }} value={c.antecedenciaHoras} onChange={(e) => set({ antecedenciaHoras: Number(e.target.value) })}>
                {[1, 2, 4, 12, 24, 48].map((n) => <option key={n} value={n}>{n} h</option>)}
              </select>
            </div>
            <div className="switch-row">
              <div className="grow"><b>Agenda aberta para</b><div className="small muted">Até quantos dias à frente</div></div>
              <select className="input" style={{ width: 110, height: 42 }} value={c.diasAbertos} onChange={(e) => set({ diasAbertos: Number(e.target.value) })}>
                {[7, 14, 30, 60].map((n) => <option key={n} value={n}>{n} dias</option>)}
              </select>
            </div>
          </>
        )}
      </div>
      <p className="tiny muted" style={{ marginTop: 6 }}>Os horários que você já tem na Agenda aparecem como ocupados para a cliente, sem nomes.</p>

      {c.galeria.length === 0 && !c.capa && (
        <div className="card row" style={{ marginTop: 20 }}>
          <Glow mood="surpresa" size={52} />
          <p className="small grow">Dica da Glow: catálogo com foto de capa e uns 6 trabalhos na galeria passa muito mais confiança!</p>
        </div>
      )}
      <button
        className="btn ghost block sm"
        style={{ marginTop: 24 }}
        onClick={() => {
          set({ servicos: db.services.map((s) => s.id) })
          toast('Todos os serviços aparecem no catálogo.')
        }}
      >
        <Plus size={16} /> Mostrar todos os serviços
      </button>
      {c.publicado && (
        <button className="btn danger block sm" style={{ marginTop: 8 }} onClick={() => set({ publicado: false })}>
          <Trash2 size={16} /> Tirar o catálogo do ar
        </button>
      )}
    </div>
  )
}
