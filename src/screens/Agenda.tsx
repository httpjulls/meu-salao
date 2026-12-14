import { useMemo, useState } from 'react'
import { CalendarCheck, CalendarPlus, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock, Coffee, MessageCircle, PlusCircle, UserX, X } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { addAppointment, completeAppointment, markConfirmationSent, setApptStatus } from '../data/actions'
import { apptsOn, clientById, serviceNames, servicesTotal } from '../data/selectors'
import type { Appointment, PayMethod } from '../data/types'
import { addDays, fromISO, longDate, cap, METHOD_LABEL, minToTime, money, monthLabel, timeToMin, today, toISO, WEEKDAYS_SHORT, whatsappLink } from '../lib/format'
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

export default function Agenda() {
  const { db } = useStore()
  const [sel, setSel] = useState(today())
  const [open, setOpen] = useState<Appointment | null>(null)
  const [creating, setCreating] = useState<{ time?: string } | null>(null)
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(sel), i)), [sel])
  const list = apptsOn(db, sel)
  const clientsCount = list.filter((a) => a.kind === 'atendimento').length

  // monta a linha do tempo com horários livres entre atendimentos
  const rows: ({ type: 'appt'; a: Appointment } | { type: 'free'; time: string; minutes: number })[] = []
  let cursor = OPEN
  list.forEach((a) => {
    const st = timeToMin(a.time)
    if (st - cursor >= 60) rows.push({ type: 'free', time: minToTime(cursor), minutes: st - cursor })
    rows.push({ type: 'appt', a })
    cursor = Math.max(cursor, st + a.durationMin)
  })
  if (CLOSE - cursor >= 60) rows.push({ type: 'free', time: minToTime(cursor), minutes: CLOSE - cursor })

  const allConfirmed = clientsCount > 0 && list.every((a) => a.kind === 'intervalo' || a.status !== 'agendado')
  const isPast = sel < today()

  return (
    <div className="screen">
      <div className="topbar">
        <h1 className="h1">Agenda</h1>
        <button className="icon-btn" aria-label="Ir para hoje" onClick={() => setSel(today())}>
          <CalendarCheck size={20} />
        </button>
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
              <button className="slot-card livre" onClick={() => setCreating({ time: r.time })}>
                <div className="grow">
                  <div style={{ fontWeight: 700 }}>Horário livre</div>
                  <div className="small muted">{r.minutes >= 120 ? `${Math.floor(r.minutes / 60)}h disponíveis` : `${r.minutes} min`} para encaixe</div>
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

      <ApptSheet appt={open} onClose={() => setOpen(null)} />
      <NewApptSheet open={!!creating} date={sel} time={creating?.time} onClose={() => setCreating(null)} />
    </div>
  )
}

function ApptSheet({ appt, onClose }: { appt: Appointment | null; onClose: () => void }) {
  const { db, update } = useStore()
  const { toast, push } = useApp()
  const [paying, setPaying] = useState(false)
  const [method, setMethod] = useState<PayMethod>('pix')
  const [amount, setAmount] = useState('')
  if (!appt) return null
  const a = db.appointments.find((x) => x.id === appt.id) ?? appt
  const c = clientById(db, a.clientId)
  const total = servicesTotal(db, a.serviceIds)
  const close = () => {
    setPaying(false)
    setAmount('')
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
    update((d) => completeAppointment(d, a.id, v, method))
    toast(method === 'fiado' ? 'Atendimento registrado como fiado.' : 'Atendimento registrado com sucesso.', method === 'fiado' ? undefined : stickers.lucroNoCaixa)
    close()
  }

  return (
    <Sheet open onClose={close} title={c?.name}>
      <div className="card flat" style={{ marginBottom: 16 }}>
        <div className="kv"><span className="muted">Serviço</span><b>{serviceNames(db, a.serviceIds)}</b></div>
        <div className="kv"><span className="muted">Quando</span><b>{longDate(a.date)} • {a.time}</b></div>
        <div className="kv"><span className="muted">Valor</span><b>{money(total)}</b></div>
        <div className="kv"><span className="muted">Status</span><StatusBadge a={a} /></div>
        {c?.allergies && <div className="kv"><span className="muted">Atenção</span><b style={{ color: '#b4233a' }}>{c.allergies}</b></div>}
      </div>

      {paying ? (
        <div className="stack">
          <Field label="Valor recebido">
            <input className="input" inputMode="decimal" placeholder={String(total)} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Forma de pagamento">
            <ChipGroup value={method} onChange={setMethod} options={(Object.keys(METHOD_LABEL) as PayMethod[]).map((m) => ({ value: m, label: METHOD_LABEL[m] }))} />
          </Field>
          <button className="btn primary block" onClick={finish}><Check size={20} /> Registrar atendimento</button>
          <button className="btn ghost block" onClick={() => setPaying(false)}>Voltar</button>
        </div>
      ) : (
        <div className="stack">
          {a.status !== 'concluido' && a.status !== 'faltou' && (
            <>
              <button className="btn primary block" onClick={() => setPaying(true)}><CheckCircle2 size={20} /> Concluir e receber</button>
              {a.status === 'agendado' && (
                <>
                  <button className="btn wa block" onClick={sendConfirmation} disabled={!c?.phone}><MessageCircle size={20} /> Enviar confirmação no WhatsApp</button>
                  <button className="btn soft block" onClick={() => { update((d) => setApptStatus(d, a.id, 'confirmado')); toast('Horário confirmado!') }}><Check size={20} /> Cliente confirmou</button>
                </>
              )}
              <div className="grid2">
                <button className="btn outline" onClick={() => { update((d) => setApptStatus(d, a.id, 'faltou')); close() }}><UserX size={18} /> Faltou</button>
                <button className="btn danger" onClick={() => { update((d) => setApptStatus(d, a.id, 'cancelado')); toast('Horário cancelado.'); close() }}><X size={18} /> Cancelar</button>
              </div>
            </>
          )}
          {c && <button className="btn ghost block" onClick={() => { close(); push({ name: 'cliente', id: c.id }) }}>Ver ficha da cliente</button>}
        </div>
      )}
    </Sheet>
  )
}

export function NewApptSheet({ open, date, time, clientId, onClose }: { open: boolean; date: string; time?: string; clientId?: string; onClose: () => void }) {
  const { db, update } = useStore()
  const { toast } = useApp()
  const [kind, setKind] = useState<'atendimento' | 'intervalo'>('atendimento')
  const [cid, setCid] = useState(clientId ?? '')
  const [svc, setSvc] = useState<string[]>([])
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
      setSvc([])
      setKind('atendimento')
    }
  }

  const duration = svc.reduce((s, id) => s + (db.services.find((x) => x.id === id)?.durationMin ?? 0), 0)
  const valid = kind === 'intervalo' ? !!tm : !!cid && svc.length > 0 && !!tm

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
          <div className="grid2">
            <Field label="Motivo">
              <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} />
            </Field>
            <Field label="Duração (min)">
              <input className="input" type="number" min={5} step={5} value={dur} onChange={(e) => setDur(Number(e.target.value))} />
            </Field>
          </div>
        )}
        <div className="grid2">
          <Field label="Dia">
            <input className="input" type="date" value={d} onChange={(e) => setD(e.target.value)} />
          </Field>
          <Field label="Horário">
            <input className="input" type="time" value={tm} step={300} onChange={(e) => setTm(e.target.value)} />
          </Field>
        </div>
        {kind === 'atendimento' && svc.length > 0 && (
          <p className="small muted">Duração: {duration} min • Valor: {money(servicesTotal(db, svc))}</p>
        )}
        <button className="btn primary block" disabled={!valid} onClick={save}>Salvar</button>
      </div>
    </Sheet>
  )
}
