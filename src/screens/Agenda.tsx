import { useMemo, useState } from 'react'
import { AlertTriangle, BarChart3, CalendarCheck, CalendarPlus, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock, Coffee, ListPlus, MessageCircle, Package, PlusCircle, Sparkles, Star, UserX, X } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { addAppointment, completeAppointment, crossedMin, markConfirmationSent, setApptStatus } from '../data/actions'
import { apptsOn, clientById, noShows, serviceNames, servicesTotal, suggestionsForSlot } from '../data/selectors'
import type { Appointment, DB, PayMethod } from '../data/types'
import { addDays, cap, firstName, fromISO, longDate, METHOD_LABEL, minToTime, money, monthLabel, timeToMin, today, toISO, WEEKDAYS_SHORT, whatsappLink } from '../lib/format'
import { feeValue } from '../lib/costs'
import { msg } from '../lib/messages'
import { useApp } from '../ui/AppContext'
import { ChipGroup, Field, Sheet, Sticker } from '../ui/components'
import { PedidosBanner } from './PedidosCatalogo'

const OPEN = 9 * 60
const CLOSE = 19 * 60

export function StatusBadge({ a }: { a: Appointment }) {
  if (a.status === 'confirmado') return <span className="badge ok"><Check size={12} /> Confirmado</span>
  if (a.status === 'concluido') return <span className="badge cinza"><CheckCircle2 size={12} /> Concluído</span>
  if (a.status === 'faltou') return <span className="badge warn"><UserX size={12} /> Faltou</span>
  if (a.confirmationSent) return <span className="badge wait"><MessageCircle size={12} /> Aguardando</span>
  return <span className="badge wait"><Clock size={12} /> Agendado</span>
}

const startOfWeek = (iso: string) => {
  const d = fromISO(iso)
  const dow = (d.getDay() + 6) % 7 // segunda = 0
  d.setDate(d.getDate() - dow)
  return toISO(d)
}

/** Linha do tempo do dia com horários livres (considera a limpeza entre clientes). */
export function dayRows(db: DB, date: string) {
  const list = apptsOn(db, date)
  const buffer = db.settings.bufferMin
  const rows: ({ type: 'appt'; a: Appointment } | { type: 'free'; time: string; minutes: number })[] = []
  let cursor = OPEN
  list.forEach((a) => {
    const st = timeToMin(a.time)
    if (st - cursor >= 45) rows.push({ type: 'free', time: minToTime(cursor), minutes: st - cursor })
    rows.push({ type: 'appt', a })
    cursor = Math.max(cursor, st + a.durationMin + (a.kind === 'atendimento' ? buffer : 0))
  })
  if (CLOSE - cursor >= 45) rows.push({ type: 'free', time: minToTime(cursor), minutes: CLOSE - cursor })
  return { list, rows }
}

export default function Agenda() {
  const { db } = useStore()
  const { push } = useApp()
  const [sel, setSel] = useState(today())
  const [open, setOpen] = useState<Appointment | null>(null)
  const [creating, setCreating] = useState<{ time?: string; clientId?: string; serviceIds?: string[] } | null>(null)
  const [slot, setSlot] = useState<{ time: string; minutes: number } | null>(null)
  const [freed, setFreed] = useState<Appointment | null>(null)
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(sel), i)), [sel])
  const { list, rows } = dayRows(db, sel)
  const clientsCount = list.filter((a) => a.kind === 'atendimento').length
  const allConfirmed = clientsCount > 0 && list.every((a) => a.kind === 'intervalo' || a.status !== 'agendado')
  const isPast = sel < today()

  return (
    <div className="screen">
      <div className="topbar">
        <h1 className="h1">Agenda</h1>
        <div className="row" style={{ gap: 8 }}>
          <button className="icon-btn" aria-label="Lista de espera" onClick={() => push({ name: 'espera' })}>
            <ListPlus size={20} />
            {db.waitlist.length > 0 && <span className="dot" />}
          </button>
          <button className="icon-btn" aria-label="Horários vazios" onClick={() => push({ name: 'horarios' })}><BarChart3 size={20} /></button>
          <button className="icon-btn" aria-label="Ir para hoje" onClick={() => setSel(today())}><CalendarCheck size={20} /></button>
        </div>
      </div>

      <div className="month-nav">
        <button className="icon-btn ghost" aria-label="Semana anterior" onClick={() => setSel(addDays(sel, -7))}><ChevronLeft size={22} /></button>
        <span className="h3">{monthLabel(sel.slice(0, 7))}</span>
        <button className="icon-btn ghost" aria-label="Próxima semana" onClick={() => setSel(addDays(sel, 7))}><ChevronRight size={22} /></button>
      </div>
      <div className="week">
        {week.map((d) => {
          const has = db.appointments.some((a) => a.date === d && a.kind === 'atendimento' && a.status !== 'cancelado')
          return (
            <button key={d} className={`day ${d === sel ? 'on' : ''}`} onClick={() => setSel(d)} aria-pressed={d === sel}>
              {WEEKDAYS_SHORT[fromISO(d).getDay()]}
              <b>{fromISO(d).getDate()}</b>
              {has && <span className="pip" />}
            </button>
          )
        })}
      </div>

      <div className="section-title">
        <h2 className="h3">{sel === today() ? `Hoje, ${longDate(sel).split(', ')[1]}` : cap(longDate(sel))}</h2>
        <span className="small muted">{clientsCount} {clientsCount === 1 ? 'atendimento' : 'atendimentos'}</span>
      </div>

      <PedidosBanner />

      {allConfirmed && !isPast && (
        <div className="card lima-claro row" style={{ marginBottom: 14, padding: 12 }}>
          <Sticker src={stickers.agendaEmDia} size={92} tilt="l" />
          <p className="small" style={{ fontWeight: 600 }}>Todas as clientes do dia já estão confirmadas.</p>
        </div>
      )}

      {rows.length === 0 && (
        <div className="empty">
          <Sticker src={stickers.agendaCalendario} size={110} className="sticker-pop" />
          <p className="muted">Nenhum horário neste dia.</p>
        </div>
      )}

      {rows.map((r, i) =>
        r.type === 'free' ? (
          isPast ? null : (
            <div className="slot" key={'f' + i}>
              <div className="slot-time">{r.time}</div>
              <button className="slot-card livre" onClick={() => setSlot({ time: r.time, minutes: r.minutes })}>
                <div className="grow">
                  <div style={{ fontWeight: 700 }}>Horário livre</div>
                  <div className="small muted">{r.minutes >= 120 ? `${Math.floor(r.minutes / 60)}h${r.minutes % 60 ? String(r.minutes % 60).padStart(2, '0') : ''} disponíveis` : `${r.minutes} min`} • toque para encaixar</div>
                </div>
                <PlusCircle size={22} color="var(--roxo)" />
              </button>
            </div>
          )
        ) : r.a.kind === 'intervalo' ? (
          <div className="slot" key={r.a.id}>
            <div className="slot-time">{r.a.time}</div>
            <button className="slot-card intervalo" onClick={() => setOpen(r.a)}>
              <Coffee size={20} color="var(--coral)" />
              <div className="grow">
                <div style={{ fontWeight: 700 }}>Intervalo</div>
                <div className="small muted">{r.a.label ?? 'Pausa'} • {r.a.durationMin} min</div>
              </div>
            </button>
          </div>
        ) : (
          <div className="slot" key={r.a.id}>
            <div className="slot-time">{r.a.time}</div>
            <button className={`slot-card ${r.a.status === 'concluido' ? 'feito' : ''}`} onClick={() => setOpen(r.a)}>
              <div className="grow">
                <div style={{ fontWeight: 700 }} className="ellipsis">{clientById(db, r.a.clientId)?.name}</div>
                <div className="small muted ellipsis">{serviceNames(db, r.a.serviceIds)}</div>
              </div>
              <StatusBadge a={r.a} />
            </button>
          </div>
        ),
      )}

      <div className="center" style={{ marginTop: 24 }}>
        <button className="btn primary" onClick={() => setCreating({})}>
          <CalendarPlus size={20} /> Novo agendamento
        </button>
      </div>

      <ApptSheet appt={open} onClose={() => setOpen(null)} onCancelled={(a) => db.waitlist.length && setFreed(a)} />
      <NewApptSheet open={!!creating} date={sel} time={creating?.time} clientId={creating?.clientId} serviceIds={creating?.serviceIds} onClose={() => setCreating(null)} />
      <SlotSheet slot={slot} date={sel} onClose={() => setSlot(null)} onPick={(c) => { setCreating({ time: slot!.time, ...c }); setSlot(null) }} />
      <FreedSheet appt={freed} onClose={() => setFreed(null)} />
    </div>
  )
}

/** Agenda inteligente: sugere quem já precisa voltar e cabe no horário livre, e quem está na lista de espera. */
function SlotSheet({ slot, date, onClose, onPick }: { slot: { time: string; minutes: number } | null; date: string; onClose: () => void; onPick: (c: { clientId?: string; serviceIds?: string[] }) => void }) {
  const { db } = useStore()
  if (!slot) return null
  const sug = suggestionsForSlot(db, slot.minutes).slice(0, 4)
  const waiting = db.waitlist.filter((w) => !w.preferredDate || w.preferredDate === date)
  return (
    <Sheet open onClose={onClose} title={`Horário livre • ${slot.time}`}>
      <div className="stack">
        {sug.length > 0 && (
          <>
            <div className="row"><Sparkles size={18} color="var(--rosa)" /><b>Quem já precisa voltar</b></div>
            {sug.map(({ c, serviceIds, dur }) => (
              <div className="list-item" key={c.id}>
                <div className="grow">
                  <div style={{ fontWeight: 700 }}>{c.name}</div>
                  <div className="small muted">{serviceNames(db, serviceIds)} • {dur} min</div>
                </div>
                <div className="col" style={{ gap: 6, alignItems: 'flex-end' }}>
                  {c.phone && <a className="badge ok" href={whatsappLink(c.phone, msg.encaixe(c.name, date, slot.time))} target="_blank" rel="noopener"><MessageCircle size={12} /> Convidar</a>}
                  <button className="badge wait" onClick={() => onPick({ clientId: c.id, serviceIds })}>Agendar</button>
                </div>
              </div>
            ))}
          </>
        )}
        {waiting.length > 0 && (
          <>
            <div className="row" style={{ marginTop: 6 }}><ListPlus size={18} color="var(--roxo)" /><b>Lista de espera</b></div>
            {waiting.map((w) => {
              const c = clientById(db, w.clientId)
              if (!c) return null
              return (
                <div className="list-item" key={w.id}>
                  <div className="grow"><div style={{ fontWeight: 700 }}>{c.name}</div><div className="small muted">{serviceNames(db, w.serviceIds)}{w.notes ? ` • ${w.notes}` : ''}</div></div>
                  <div className="col" style={{ gap: 6, alignItems: 'flex-end' }}>
                    {c.phone && <a className="badge ok" href={whatsappLink(c.phone, msg.encaixe(c.name, date, slot.time))} target="_blank" rel="noopener"><MessageCircle size={12} /> Avisar</a>}
                    <button className="badge wait" onClick={() => onPick({ clientId: c.id, serviceIds: w.serviceIds })}>Agendar</button>
                  </div>
                </div>
              )
            })}
          </>
        )}
        {!sug.length && !waiting.length && <p className="muted small">Ninguém na lista de espera nem atrasada para voltar. Que tal uma promoção para esse horário?</p>}
        <button className="btn primary block" onClick={() => onPick({})}><CalendarPlus size={20} /> Agendar outra cliente</button>
      </div>
    </Sheet>
  )
}

/** Encaixe automático: quando alguém desmarca, avisa a primeira da lista de espera. */
function FreedSheet({ appt, onClose }: { appt: Appointment | null; onClose: () => void }) {
  const { db } = useStore()
  if (!appt) return null
  const ordered = [...db.waitlist].sort((a, b) => {
    const pa = a.preferredDate === appt.date ? 0 : 1
    const pb = b.preferredDate === appt.date ? 0 : 1
    return pa - pb || (a.createdAt < b.createdAt ? -1 : 1)
  })
  return (
    <Sheet open onClose={onClose} title="Abriu um horário!">
      <p className="muted small" style={{ marginBottom: 12 }}>{cap(longDate(appt.date))}, {appt.time}. Avise quem está na lista de espera, começando pela primeira.</p>
      {ordered.map((w, i) => {
        const c = clientById(db, w.clientId)
        if (!c) return null
        return (
          <div className="list-item" key={w.id}>
            <span className="num" style={{ width: 22, color: 'var(--rosa)' }}>{i + 1}º</span>
            <div className="grow"><div style={{ fontWeight: 700 }}>{c.name}</div><div className="small muted">{serviceNames(db, w.serviceIds)}</div></div>
            {c.phone && <a className="btn wa sm" href={whatsappLink(c.phone, msg.encaixe(c.name, appt.date, appt.time))} target="_blank" rel="noopener"><MessageCircle size={16} /> Avisar</a>}
          </div>
        )
      })}
      <button className="btn ghost block" style={{ marginTop: 12 }} onClick={onClose}>Agora não</button>
    </Sheet>
  )
}

function ApptSheet({ appt, onClose, onCancelled }: { appt: Appointment | null; onClose: () => void; onCancelled: (a: Appointment) => void }) {
  const { db, update } = useStore()
  const { toast, push } = useApp()
  const [paying, setPaying] = useState(false)
  const [method, setMethod] = useState<PayMethod>('pix')
  const [installments, setInstallments] = useState(1)
  const [amount, setAmount] = useState('')
  const [usePkg, setUsePkg] = useState('')
  if (!appt) return null
  const a = db.appointments.find((x) => x.id === appt.id) ?? appt
  const c = clientById(db, a.clientId)
  const total = servicesTotal(db, a.serviceIds)
  const faltas = noShows(db, c?.id)
  const pkgs = (c?.packages ?? []).filter((p) => p.used < p.total && (!p.serviceId || a.serviceIds.includes(p.serviceId)))
  const deposit = Math.round(total * db.settings.depositPercent) / 100
  const close = () => {
    setPaying(false)
    setAmount('')
    setUsePkg('')
    setInstallments(1)
    onClose()
  }

  if (a.kind === 'intervalo')
    return (
      <Sheet open onClose={close} title={`Intervalo • ${a.time}`}>
        <p className="muted" style={{ marginBottom: 16 }}>{a.label} • {a.durationMin} min</p>
        <button className="btn danger block" onClick={() => { update((d) => setApptStatus(d, a.id, 'cancelado')); close() }}>
          <X size={18} /> Remover intervalo
        </button>
      </Sheet>
    )

  const sendConfirmation = () => {
    if (!c) return
    const text = msg.confirmacao(c.name, a.date, a.time, serviceNames(db, a.serviceIds).toLowerCase(), db.settings.salonName)
    window.open(whatsappLink(c.phone, text), '_blank', 'noopener')
    update((d) => markConfirmationSent(d, a.id))
    toast('Confirmação enviada!', stickers.confirmacaoEnviada)
  }

  const finish = () => {
    const v = Number(amount.replace(',', '.')) || total
    let low: string[] = []
    update((d) => {
      const next = completeAppointment(d, a.id, usePkg ? 0 : v, method, installments, usePkg || undefined)
      low = crossedMin(d, next).map((p) => p.name)
      return next
    })
    if (usePkg) toast('Sessão do pacote registrada.')
    else toast(method === 'fiado' ? 'Atendimento registrado como fiado.' : 'Atendimento registrado com sucesso.', method === 'fiado' ? undefined : stickers.lucroNoCaixa)
    window.setTimeout(() => low.length && toast(`${low.join(', ')} chegou no mínimo. Hora de repor!`, stickers.horaDeRepor), 3300)
    close()
  }

  const v = Number(amount.replace(',', '.')) || total
  const fee = feeValue(db.settings, v, method, installments)

  return (
    <Sheet open onClose={close} title={c?.name}>
      <div className="card flat" style={{ marginBottom: 16 }}>
        <div className="kv"><span className="muted">Serviço</span><b>{serviceNames(db, a.serviceIds)}</b></div>
        <div className="kv"><span className="muted">Quando</span><b>{longDate(a.date)} • {a.time}</b></div>
        <div className="kv"><span className="muted">Valor</span><b>{money(total)}</b></div>
        <div className="kv"><span className="muted">Status</span><StatusBadge a={a} /></div>
        {(c?.allergies || c?.pregnant || c?.healthNotes) && (
          <div className="kv"><span className="muted">Atenção</span><b style={{ color: '#b4233a', textAlign: 'right' }}>{[c.allergies, c.pregnant ? 'Gestante' : '', c.healthNotes].filter(Boolean).join(' • ')}</b></div>
        )}
        {faltas > 0 && a.status !== 'concluido' && (
          <div className="kv"><span className="muted">Faltas</span><b style={{ color: '#b04414' }}>{faltas} sem avisar {a.depositPaid ? '• sinal pago' : ''}</b></div>
        )}
      </div>

      {paying ? (
        <div className="stack">
          {pkgs.length > 0 && (
            <Field label="Pacote">
              <ChipGroup value={usePkg} onChange={setUsePkg} options={[{ value: '', label: 'Cobrar normal' }, ...pkgs.map((p) => ({ value: p.id, label: `${p.name} (${p.total - p.used} restam)` }))]} />
            </Field>
          )}
          {!usePkg && (
            <>
              <Field label="Valor recebido">
                <input className="input" inputMode="decimal" placeholder={String(total)} value={amount} onChange={(e) => setAmount(e.target.value)} />
              </Field>
              <Field label="Forma de pagamento">
                <ChipGroup value={method} onChange={setMethod} options={(Object.keys(METHOD_LABEL) as PayMethod[]).map((m) => ({ value: m, label: METHOD_LABEL[m] }))} />
              </Field>
              {method === 'credito' && (
                <Field label="Parcelas">
                  <ChipGroup value={String(installments)} onChange={(x) => setInstallments(Number(x))} options={['1', '2', '3', '4', '6'].map((n) => ({ value: n, label: n === '1' ? 'À vista' : `${n}x` }))} />
                </Field>
              )}
              {fee > 0 && <p className="small muted">Taxa da maquininha: {money(fee)}. Cai na conta: <b>{money(v - fee)}</b></p>}
            </>
          )}
          <button className="btn primary block" onClick={finish}><Check size={20} /> Registrar atendimento</button>
          <button className="btn ghost block" onClick={() => setPaying(false)}>Voltar</button>
        </div>
      ) : (
        <div className="stack">
          {a.status !== 'concluido' && a.status !== 'faltou' && (
            <>
              <button className="btn primary block" onClick={() => setPaying(true)}><CheckCircle2 size={20} /> Concluir e receber</button>
              {faltas > 0 && !a.depositPaid && c && (
                <div className="card coral" style={{ padding: 12 }}>
                  <div className="row" style={{ marginBottom: 8 }}><AlertTriangle size={18} color="#b04414" /><b className="small">Já faltou sem avisar. Peça um sinal de {money(deposit)}.</b></div>
                  <div className="row" style={{ gap: 8 }}>
                    {c.phone && <a className="btn wa sm" href={whatsappLink(c.phone, msg.sinal(c.name, deposit, db.settings.pixKey, a.date, a.time))} target="_blank" rel="noopener"><MessageCircle size={16} /> Pedir sinal</a>}
                    <button className="btn outline sm" onClick={() => { update((d) => ({ ...d, appointments: d.appointments.map((x) => (x.id === a.id ? { ...x, depositPaid: true } : x)) })); toast('Sinal registrado.') }}>Sinal recebido</button>
                  </div>
                </div>
              )}
              {a.status === 'agendado' && (
                <>
                  <button className="btn wa block" onClick={sendConfirmation} disabled={!c?.phone}><MessageCircle size={20} /> Enviar confirmação no WhatsApp</button>
                  <button className="btn soft block" onClick={() => { update((d) => setApptStatus(d, a.id, 'confirmado')); toast('Horário confirmado!') }}><Check size={20} /> Cliente confirmou</button>
                </>
              )}
              <div className="grid2">
                <button className="btn outline" onClick={() => { update((d) => setApptStatus(d, a.id, 'faltou')); close() }}><UserX size={18} /> Faltou</button>
                <button className="btn danger" onClick={() => { update((d) => setApptStatus(d, a.id, 'cancelado')); toast('Horário cancelado.'); close(); if (a.date >= today()) onCancelled(a) }}><X size={18} /> Cancelar</button>
              </div>
            </>
          )}
          {a.status === 'concluido' && c?.phone && (
            <a
              className="btn outline block"
              href={whatsappLink(c.phone, msg.avaliacao(c.name, db.settings.reviewLink))}
              target="_blank"
              rel="noopener"
              onClick={() => update((d) => ({ ...d, appointments: d.appointments.map((x) => (x.id === a.id ? { ...x, reviewAsked: true } : x)) }))}
            >
              <Star size={18} /> {a.reviewAsked ? 'Pedir avaliação de novo' : 'Pedir avaliação'}
            </a>
          )}
          {c && pkgs.length > 0 && a.status !== 'concluido' && <p className="small muted center"><Package size={14} style={{ verticalAlign: -2 }} /> {firstName(c.name)} tem pacote: {pkgs.map((p) => `${p.name} (${p.total - p.used} restam)`).join(', ')}</p>}
          {c && <button className="btn ghost block" onClick={() => { close(); push({ name: 'cliente', id: c.id }) }}>Ver ficha da cliente</button>}
        </div>
      )}
    </Sheet>
  )
}

export function NewApptSheet({ open, date, time, clientId, serviceIds, onClose }: { open: boolean; date: string; time?: string; clientId?: string; serviceIds?: string[]; onClose: () => void }) {
  const { db, update } = useStore()
  const { toast } = useApp()
  const [kind, setKind] = useState<'atendimento' | 'intervalo'>('atendimento')
  const [cid, setCid] = useState(clientId ?? '')
  const [svc, setSvc] = useState<string[]>(serviceIds ?? [])
  const [d, setD] = useState(date)
  const [tm, setTm] = useState(time ?? '09:00')
  const [label, setLabel] = useState('Almoço')
  const [dur, setDur] = useState(60)
  const [lastOpen, setLastOpen] = useState(false)

  // reinicia o formulário sempre que a folha abre
  if (open !== lastOpen) {
    setLastOpen(open)
    if (open) {
      setD(date)
      setTm(time ?? '09:00')
      setCid(clientId ?? '')
      setSvc(serviceIds ?? [])
      setKind('atendimento')
    }
  }

  const duration = svc.reduce((s, id) => s + (db.services.find((x) => x.id === id)?.durationMin ?? 0), 0)
  const valid = kind === 'intervalo' ? !!tm : !!cid && svc.length > 0 && !!tm
  const faltas = noShows(db, cid)
  const c = clientById(db, cid)
  const clash = apptsOn(db, d).find((a) => {
    const s = timeToMin(a.time), e = s + a.durationMin
    const ns = timeToMin(tm), ne = ns + (kind === 'intervalo' ? dur : duration || 30)
    return ns < e && ne > s
  })

  const save = () => {
    update((x) =>
      addAppointment(x, {
        kind,
        clientId: kind === 'atendimento' ? cid : undefined,
        serviceIds: kind === 'atendimento' ? svc : [],
        label: kind === 'intervalo' ? label : undefined,
        date: d,
        time: tm,
        durationMin: kind === 'intervalo' ? dur : duration,
        status: kind === 'intervalo' ? 'confirmado' : 'agendado',
      }),
    )
    // sai da lista de espera quando agenda
    if (kind === 'atendimento') update((x) => ({ ...x, waitlist: x.waitlist.filter((w) => w.clientId !== cid) }))
    toast(kind === 'intervalo' ? 'Intervalo reservado.' : 'Horário agendado!', kind === 'atendimento' ? stickers.agendaCalendario : undefined)
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title="Novo agendamento">
      <div className="stack-lg">
        <ChipGroup value={kind} onChange={setKind} options={[{ value: 'atendimento', label: 'Atendimento' }, { value: 'intervalo', label: 'Pausa / intervalo' }]} />
        {kind === 'atendimento' ? (
          <>
            <Field label="Cliente">
              <select className="input" value={cid} onChange={(e) => setCid(e.target.value)}>
                <option value="">Escolha a cliente</option>
                {[...db.clients].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            {faltas > 0 && c && (
              <p className="small" style={{ color: '#b04414', fontWeight: 600, marginTop: -10 }}>
                <AlertTriangle size={14} style={{ verticalAlign: -2 }} /> {firstName(c.name)} já faltou {faltas}× sem avisar. Depois de salvar, peça o sinal via Pix pelo horário.
              </p>
            )}
            <Field label="Serviços">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {db.services.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    className={`chip ${svc.includes(s.id) ? 'on' : ''}`}
                    aria-pressed={svc.includes(s.id)}
                    onClick={() => setSvc((v) => (v.includes(s.id) ? v.filter((x) => x !== s.id) : [...v, s.id]))}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </Field>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {[['Almoço', 60], ['Limpeza', 15], ['Pausa de química', 30], ['Lanche', 15]].map(([l, m]) => (
                <button key={l} type="button" className={`chip ${label === l ? 'on' : ''}`} onClick={() => { setLabel(String(l)); setDur(Number(m)) }}>{l}</button>
              ))}
            </div>
            <div className="grid2">
              <Field label="Motivo"><input className="input" value={label} onChange={(e) => setLabel(e.target.value)} /></Field>
              <Field label="Duração (min)"><input className="input" type="number" min={5} step={5} value={dur} onChange={(e) => setDur(Number(e.target.value))} /></Field>
            </div>
          </>
        )}
        <div className="grid2">
          <Field label="Dia"><input className="input" type="date" value={d} onChange={(e) => setD(e.target.value)} /></Field>
          <Field label="Horário"><input className="input" type="time" value={tm} step={300} onChange={(e) => setTm(e.target.value)} /></Field>
        </div>
        {kind === 'atendimento' && svc.length > 0 && (
          <p className="small muted">Duração: {duration} min (+{db.settings.bufferMin} min de limpeza) • Valor: {money(servicesTotal(db, svc))}</p>
        )}
        {clash && <p className="small" style={{ color: '#b04414', fontWeight: 600 }}>Atenção: choca com {clash.kind === 'intervalo' ? clash.label : clientById(db, clash.clientId)?.name} às {clash.time}.</p>}
        <button className="btn primary block" disabled={!valid} onClick={save}>Salvar</button>
      </div>
    </Sheet>
  )
}
