import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Bell, Beaker, CalendarPlus, Camera, Cake, Gift, Heart, ImageOff, MessageCircle, Package, Palette, Pencil, Plus, StickyNote, Trash2, Users } from 'lucide-react'
import { serviceSticker, stickers } from '../assets'
import { useStore } from '../data/store'
import { updateClient } from '../data/actions'
import { clientById, clientStats, loyalty, referralsOf, serviceNames } from '../data/selectors'
import type { Client, ClientPackage, Photo } from '../data/types'
import { addDays, diffDays, firstName, fromISO, METHOD_LABEL, MONTHS, money, today, uid, whatsappLink } from '../lib/format'
import { msg } from '../lib/messages'
import { compress, deletePhoto, getPhoto, savePhoto } from '../lib/photos'
import { useApp } from '../ui/AppContext'
import { Avatar, BackHeader, ChipGroup, Field, Sheet, Sticker } from '../ui/components'
import { NewApptSheet } from './Agenda'
import { ClientForm, LOYAL_MIN } from './Clientes'

export default function ClienteDetalhe({ id }: { id: string }) {
  const { db } = useStore()
  const [tab, setTab] = useState<'perfil' | 'historico' | 'galeria'>('perfil')
  const [editing, setEditing] = useState(false)
  const [scheduling, setScheduling] = useState(false)
  const c = db.clients.find((x) => x.id === id)
  if (!c) return <div className="screen"><BackHeader /><p>Cliente não encontrada.</p></div>
  const st = clientStats(db, c)
  const loyal = st.count >= LOYAL_MIN
  const isBday = c.birthday === today().slice(5)

  return (
    <div className="screen">
      <BackHeader right={<button className="icon-btn ghost" aria-label="Editar ficha" onClick={() => setEditing(true)}><Pencil size={20} /></button>} />
      <div className="row" style={{ gap: 16 }}>
        <Avatar name={c.name} size="lg" />
        <div className="col grow">
          <h1 className="h1" style={{ fontSize: 26 }}>{c.name}</h1>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {loyal && <span className="badge rosa"><Heart size={12} /> Cliente fiel</span>}
            {isBday && <span className="badge lima"><Cake size={12} /> Aniversário hoje</span>}
            {c.phone && <span className="small muted">{c.phone}</span>}
          </div>
        </div>
        {loyal && <Sticker src={stickers.clienteFiel} size={70} tilt="r" />}
      </div>

      <div className="tabs" role="tablist">
        {(['perfil', 'historico', 'galeria'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{{ perfil: 'Perfil', historico: 'Histórico', galeria: 'Galeria' }[t]}</button>
        ))}
      </div>

      {tab === 'perfil' && <Perfil c={c} onSchedule={() => setScheduling(true)} />}
      {tab === 'historico' && <Historico c={c} />}
      {tab === 'galeria' && <Galeria c={c} />}

      <ClientForm open={editing} onClose={() => setEditing(false)} editId={c.id} />
      <NewApptSheet open={scheduling} onClose={() => setScheduling(false)} clientId={c.id} date={st.nextReturn && st.nextReturn > today() ? st.nextReturn : addDays(today(), 1)} />
    </div>
  )
}

function Perfil({ c, onSchedule }: { c: Client; onSchedule: () => void }) {
  const { db, update } = useStore()
  const { toast, push } = useApp()
  const [pkgOpen, setPkgOpen] = useState(false)
  const [formulaTxt, setFormulaTxt] = useState('')
  const st = clientStats(db, c)
  const lastSvc = st.last ? serviceNames(db, st.last.serviceIds) : ''
  const returnIn = st.nextReturn ? diffDays(st.nextReturn, today()) : undefined
  const isBday = c.birthday === today().slice(5)
  const loy = loyalty(db, c)
  const referrer = clientById(db, c.referredBy)
  const referred = referralsOf(db, c.id)
  const discount = db.settings.referralDiscount
  const health = [c.allergies, c.pregnant ? 'Gestante' : '', c.healthNotes].filter(Boolean)
  const strandDays = c.strandTest ? diffDays(today(), c.strandTest) : undefined

  return (
    <div className="stack">
      <div className="grid2">
        <div className="card roxo"><div className="small muted">Atendimentos</div><div className="num" style={{ fontSize: 26 }}>{st.count}</div></div>
        <div className="card lima-claro"><div className="small muted">Total gasto</div><div className="num" style={{ fontSize: 22 }}>{money(st.spent)}</div></div>
      </div>

      {(health.length > 0 || c.strandTest) && (
        <div className="list-item" style={{ borderColor: '#f3c6cf', background: '#fff5f6' }}>
          <div className="list-ico" style={{ background: '#ffe3e7', color: '#b4233a' }}><AlertTriangle size={20} /></div>
          <div className="grow">
            <div style={{ fontWeight: 700 }}>Ficha de saúde</div>
            {health.length > 0 && <div className="small" style={{ color: '#8a1d2f' }}>{health.join(' • ')}</div>}
            {c.strandTest && <div className="small muted">Teste de mecha em {fromISO(c.strandTest).toLocaleDateString('pt-BR')}{strandDays !== undefined && strandDays > 180 ? ' • refazer antes de química' : ''}</div>}
          </div>
        </div>
      )}

      {/* Cartão fidelidade */}
      <div className="card rosa">
        <div className="row between">
          <div className="row" style={{ gap: 8 }}><Gift size={18} color="var(--rosa)" /><b>Cartão fidelidade</b></div>
          <span className="small muted">{loy.progress}/{loy.every}</span>
        </div>
        <div className="stamps" aria-label={`${loy.progress} de ${loy.every} atendimentos`}>
          {Array.from({ length: loy.every }, (_, i) => <span key={i} className={i < loy.progress ? 'on' : ''}>{i < loy.progress ? '★' : ''}</span>)}
        </div>
        <p className="small" style={{ fontWeight: 600 }}>
          {loy.available > 0 ? `${firstName(c.name)} tem ${loy.available} ${loy.available === 1 ? 'mimo' : 'mimos'} para usar: ${db.settings.loyaltyReward}.` : `Faltam ${loy.every - loy.progress} para ganhar ${db.settings.loyaltyReward}.`}
        </p>
        <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          {c.phone && <a className="btn wa sm" href={whatsappLink(c.phone, msg.fidelidade(c.name, loy.available > 0 ? loy.every : loy.progress, loy.every, db.settings.loyaltyReward))} target="_blank" rel="noopener"><MessageCircle size={16} /> Enviar cartão</a>}
          {loy.available > 0 && <button className="btn outline sm" onClick={() => { update((d) => updateClient(d, c.id, (x) => ({ ...x, loyaltyRedeemed: (x.loyaltyRedeemed ?? 0) + 1 }))); toast('Mimo usado!', stickers.clienteFiel) }}>Usou o mimo</button>}
        </div>
      </div>

      {/* Pacotes e assinaturas */}
      <div className="card">
        <div className="row between" style={{ marginBottom: 6 }}>
          <div className="row" style={{ gap: 8 }}><Package size={18} color="var(--roxo)" /><b>Pacotes e assinaturas</b></div>
          <button className="icon-btn" style={{ width: 34, height: 34 }} aria-label="Novo pacote" onClick={() => setPkgOpen(true)}><Plus size={16} /></button>
        </div>
        {(c.packages ?? []).length === 0 && <p className="small muted">Nenhum pacote. Ex.: 4 escovas pagas antecipado.</p>}
        {(c.packages ?? []).map((p) => {
          const left = p.total - p.used
          return (
            <div key={p.id} className="kv" style={{ alignItems: 'center' }}>
              <div className="col" style={{ gap: 2 }}>
                <b>{p.name}</b>
                <span className="tiny muted">{p.kind === 'assinatura' ? 'Assinatura mensal' : 'Pacote'} • {money(p.price)} • {left > 0 ? `restam ${left} de ${p.total}` : 'concluído'}</span>
              </div>
              <div className="row" style={{ gap: 6 }}>
                {left > 0 && c.phone && <a className="badge ok" href={whatsappLink(c.phone, msg.pacote(c.name, p.name, left))} target="_blank" rel="noopener"><MessageCircle size={12} /></a>}
                {p.kind === 'assinatura' && left === 0 && (
                  <button className="badge wait" onClick={() => update((d) => updateClient(d, c.id, (x) => ({ ...x, packages: x.packages!.map((y) => (y.id === p.id ? { ...y, used: 0 } : y)) })))}>Renovar</button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Fórmulas */}
      <div className="card">
        <div className="row" style={{ gap: 8, marginBottom: 6 }}><Beaker size={18} color="var(--coral)" /><b>Fórmulas de coloração</b></div>
        {(c.formulas ?? []).length === 0 && <p className="small muted">Guarde a mistura para repetir igual na próxima vez.</p>}
        {[...(c.formulas ?? [])].reverse().map((f) => (
          <div key={f.id} className="kv">
            <div className="col" style={{ gap: 0 }}><span className="small" style={{ fontWeight: 600 }}>{f.text}</span><span className="tiny muted">{fromISO(f.date).toLocaleDateString('pt-BR')}</span></div>
            <button className="icon-btn ghost" style={{ width: 32, height: 32 }} aria-label="Apagar fórmula" onClick={() => update((d) => updateClient(d, c.id, (x) => ({ ...x, formulas: (x.formulas ?? []).filter((y) => y.id !== f.id) })))}><Trash2 size={16} /></button>
          </div>
        ))}
        <form className="row" style={{ marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); if (!formulaTxt.trim()) return; update((d) => updateClient(d, c.id, (x) => ({ ...x, formulas: [...(x.formulas ?? []), { id: uid(), date: today(), text: formulaTxt.trim() }] }))); setFormulaTxt(''); toast('Fórmula salva na ficha.') }}>
          <input className="input grow" style={{ height: 44 }} value={formulaTxt} onChange={(e) => setFormulaTxt(e.target.value)} placeholder="Ex.: 7.1 (30 g) + OX 20 vol. (45 ml)" />
          <button className="icon-btn" aria-label="Salvar fórmula"><Plus size={18} /></button>
        </form>
        <button className="link" style={{ marginTop: 8 }} onClick={() => push({ name: 'mistura' })}>Abrir calculadora de mistura</button>
      </div>

      <div>
        <div className="list-item">
          <div className="list-ico rosa"><Palette size={20} /></div>
          <div className="grow"><div style={{ fontWeight: 700 }}>Preferências</div><div className="small muted">{c.preferences || 'Nada anotado ainda'}</div></div>
        </div>
        <div className="list-item">
          <div className="list-ico roxo"><Bell size={20} /></div>
          <div className="grow">
            <div style={{ fontWeight: 700 }}>Lembrete de retorno</div>
            <div className="small muted">
              {!c.returnDays ? 'Defina a cada quantos dias ela volta' : returnIn === undefined ? `A cada ${c.returnDays} dias` : returnIn <= 0 ? `Já pode voltar${lastSvc ? ` (${lastSvc.toLowerCase()})` : ''}` : `${lastSvc || 'Retorno'} em ${returnIn} dias`}
            </div>
          </div>
        </div>
        <div className="list-item">
          <div className="list-ico lima"><Users size={20} /></div>
          <div className="grow">
            <div style={{ fontWeight: 700 }}>Indicações</div>
            <div className="small muted">
              {referrer ? `Veio por indicação de ${referrer.name}. ` : ''}
              {referred.length ? `Indicou ${referred.map((r) => firstName(r.name)).join(', ')}.` : 'Ainda não indicou ninguém.'}
            </div>
            <div className="row" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              {c.phone && <a className="badge ok" href={whatsappLink(c.phone, msg.indicacao(c.name, discount))} target="_blank" rel="noopener"><MessageCircle size={12} /> Convidar a indicar</a>}
              {referrer?.phone && !c.referralRewarded && (
                <a className="badge rosa" href={whatsappLink(referrer.phone, msg.indicacaoGanhou(referrer.name, c.name, discount))} target="_blank" rel="noopener" onClick={() => update((d) => updateClient(d, c.id, (x) => ({ ...x, referralRewarded: true })))}>
                  Avisar {firstName(referrer.name)} do desconto
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="list-item">
          <div className="list-ico coral"><StickyNote size={20} /></div>
          <div className="grow"><div style={{ fontWeight: 700 }}>Observações</div><div className="small muted">{c.notes || 'Nenhuma observação'}</div></div>
        </div>
        {c.birthday && (
          <div className="list-item">
            <div className="list-ico lima"><Cake size={20} /></div>
            <div className="grow"><div style={{ fontWeight: 700 }}>Aniversário</div><div className="small muted">{Number(c.birthday.slice(3))} de {MONTHS[Number(c.birthday.slice(0, 2)) - 1]}</div></div>
          </div>
        )}
      </div>

      {returnIn !== undefined && returnIn <= 3 && (
        <div className="card roxo row" style={{ padding: 12 }}>
          <Sticker src={stickers.horaDoRetorno} size={92} tilt="l" />
          <div className="grow">
            <p className="small" style={{ fontWeight: 600, marginBottom: 8 }}>Está na hora de chamar {firstName(c.name)} de volta.</p>
            {c.phone && <a className="btn wa sm" href={whatsappLink(c.phone, msg.retorno(c.name, lastSvc))} target="_blank" rel="noopener"><MessageCircle size={16} /> Chamar no WhatsApp</a>}
          </div>
        </div>
      )}

      <button className="btn primary block" style={{ marginTop: 8 }} onClick={onSchedule}><CalendarPlus size={20} /> {st.count ? 'Agendar retorno' : 'Agendar horário'}</button>
      {c.phone && (
        <a className="btn outline block" href={whatsappLink(c.phone, isBday ? msg.aniversario(c.name) : `Oi, ${firstName(c.name)}! `)} target="_blank" rel="noopener">
          <MessageCircle size={20} /> {isBday ? 'Mandar parabéns' : 'Abrir conversa no WhatsApp'}
        </a>
      )}

      <PackageSheet open={pkgOpen} onClose={() => setPkgOpen(false)} onSave={(p) => { update((d) => updateClient(d, c.id, (x) => ({ ...x, packages: [...(x.packages ?? []), p] }))); toast('Pacote cadastrado.') }} />
    </div>
  )
}

function PackageSheet({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (p: ClientPackage) => void }) {
  const { db } = useStore()
  const [kind, setKind] = useState<'pacote' | 'assinatura'>('pacote')
  const [serviceId, setServiceId] = useState('')
  const [total, setTotal] = useState(4)
  const [price, setPrice] = useState(0)
  const svc = db.services.find((s) => s.id === serviceId)
  const name = svc ? `${total} ${svc.name.toLowerCase()}${total > 1 && !svc.name.endsWith('s') ? 's' : ''}` : `${total} sessões`
  return (
    <Sheet open={open} onClose={onClose} title="Novo pacote">
      <div className="stack-lg">
        <ChipGroup value={kind} onChange={setKind} options={[{ value: 'pacote', label: 'Pacote pago' }, { value: 'assinatura', label: 'Assinatura mensal' }]} />
        <Field label="Serviço">
          <select className="input" value={serviceId} onChange={(e) => { setServiceId(e.target.value); const s = db.services.find((x) => x.id === e.target.value); if (s) setPrice(Math.round(s.price * total * 0.9)) }}>
            <option value="">Qualquer serviço</option>
            {db.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <div className="grid2">
          <Field label={kind === 'assinatura' ? 'Sessões por mês' : 'Sessões'}><input className="input" type="number" min={1} value={total} onChange={(e) => setTotal(Math.max(1, Number(e.target.value)))} /></Field>
          <Field label="Valor (R$)"><input className="input" type="number" min={0} value={price || ''} onChange={(e) => setPrice(Number(e.target.value))} /></Field>
        </div>
        {svc && <p className="small muted">Avulso sairia {money(svc.price * total)}. Desconto de {money(svc.price * total - price)}.</p>}
        <p className="tiny muted">Registre o pagamento do pacote pela Glow ou em Finanças. Ao concluir um atendimento, escolha "usar pacote" para descontar a sessão.</p>
        <button className="btn primary block" disabled={!price} onClick={() => { onSave({ id: uid(), name, serviceId: serviceId || undefined, total, used: 0, price, kind, createdAt: today() }); onClose() }}>Salvar</button>
      </div>
    </Sheet>
  )
}

function Historico({ c }: { c: Client }) {
  const { db } = useStore()
  const st = clientStats(db, c)
  const pays = db.payments.filter((p) => p.clientId === c.id)
  const missed = db.appointments.filter((a) => a.clientId === c.id && a.status === 'faltou')
  return (
    <div>
      {missed.length > 0 && <p className="small" style={{ color: '#b04414', fontWeight: 600, marginBottom: 10 }}>Faltou sem avisar {missed.length}× (última em {fromISO(missed[missed.length - 1].date).toLocaleDateString('pt-BR')}).</p>}
      {st.appts.length === 0 && <p className="muted center" style={{ padding: 24 }}>Ainda sem atendimentos registrados.</p>}
      {st.appts.map((a) => {
        const p = pays.find((x) => x.appointmentId === a.id)
        const first = db.services.find((s) => s.id === a.serviceIds[0])
        const d = fromISO(a.date)
        return (
          <div className="list-item" key={a.id}>
            {first ? <Sticker src={serviceSticker(first.name, first.category)} size={44} /> : null}
            <div className="grow">
              <div style={{ fontWeight: 700 }}>{serviceNames(db, a.serviceIds)}</div>
              <div className="small muted">{d.getDate()} de {MONTHS[d.getMonth()]}{p ? ` • ${METHOD_LABEL[p.method]}${p.method === 'fiado' && !p.paidAt ? ' (em aberto)' : ''}` : ' • pacote'}</div>
            </div>
            {p && <span className="num" style={{ fontSize: 15 }}>{money(p.amount)}</span>}
          </div>
        )
      })}
    </div>
  )
}

function PhotoThumb({ photo, onOpen }: { photo: Photo; onOpen: (url: string) => void }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let u: string | undefined
    getPhoto(photo.id).then((b) => { if (b) { u = URL.createObjectURL(b); setUrl(u) } })
    return () => { if (u) URL.revokeObjectURL(u) }
  }, [photo.id])
  return (
    <button className="thumb" onClick={() => url && onOpen(url)} aria-label={`Foto de ${photo.kind}`}>
      {url ? <img src={url} alt="" /> : <ImageOff size={20} />}
      <span className={`thumb-tag ${photo.kind}`}>{photo.kind}</span>
    </button>
  )
}

function Galeria({ c }: { c: Client }) {
  const { update } = useStore()
  const { toast, push } = useApp()
  const input = useRef<HTMLInputElement>(null)
  const [kind, setKind] = useState<Photo['kind']>('antes')
  const [view, setView] = useState<{ url: string; photo: Photo } | null>(null)
  const photos = [...(c.photos ?? [])].sort((a, b) => (a.date < b.date ? 1 : -1))

  const add = async (files: FileList | null) => {
    if (!files?.length) return
    const added: Photo[] = []
    for (const f of Array.from(files)) {
      const id = uid()
      await savePhoto(id, await compress(f))
      added.push({ id, date: today(), kind })
    }
    update((d) => updateClient(d, c.id, (x) => ({ ...x, photos: [...(x.photos ?? []), ...added] })))
    toast(added.length === 1 ? 'Foto salva.' : `${added.length} fotos salvas.`)
  }

  return (
    <div>
      <div className={`card ${c.imageConsent ? 'lima-claro' : 'coral'}`} style={{ padding: 12, marginBottom: 12 }}>
        <p className="small" style={{ fontWeight: 600 }}>
          {c.imageConsent ? '✓ Autorizou o uso de imagem nas redes.' : 'Sem autorização de uso de imagem. As fotos ficam só na ficha; não use nas redes.'}
        </p>
        <button className="link" style={{ fontSize: 13, marginTop: 4 }} onClick={() => update((d) => updateClient(d, c.id, (x) => ({ ...x, imageConsent: !x.imageConsent })))}>
          {c.imageConsent ? 'Remover autorização' : 'Registrar autorização'}
        </button>
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <ChipGroup value={kind} onChange={setKind} options={[{ value: 'antes', label: 'Antes' }, { value: 'depois', label: 'Depois' }]} />
        <div className="grow" />
        <button className="btn primary sm" onClick={() => input.current?.click()}><Camera size={16} /> Foto</button>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = '' }} />
      </div>
      {photos.length === 0 ? (
        <p className="muted center" style={{ padding: 24 }}>Nenhuma foto ainda. Registre o antes e o depois de cada atendimento.</p>
      ) : (
        <div className="gallery">
          {photos.map((p) => <PhotoThumb key={p.id} photo={p} onOpen={(url) => setView({ url, photo: p })} />)}
        </div>
      )}
      {c.imageConsent && photos.length > 0 && <button className="btn soft block" style={{ marginTop: 14 }} onClick={() => push({ name: 'posts' })}>Criar post de antes e depois</button>}

      <Sheet open={!!view} onClose={() => setView(null)} title={view ? `${view.photo.kind === 'antes' ? 'Antes' : 'Depois'} • ${fromISO(view.photo.date).toLocaleDateString('pt-BR')}` : ''}>
        {view && (
          <div className="stack">
            <img src={view.url} alt="" style={{ width: '100%', borderRadius: 16 }} />
            <button className="btn danger block" onClick={async () => { await deletePhoto(view.photo.id); update((d) => updateClient(d, c.id, (x) => ({ ...x, photos: (x.photos ?? []).filter((y) => y.id !== view.photo.id) }))); setView(null); toast('Foto apagada.') }}><Trash2 size={18} /> Apagar foto</button>
          </div>
        )}
      </Sheet>
    </div>
  )
}
