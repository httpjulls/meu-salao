import { useState } from 'react'
import { AlertTriangle, Check, ChevronRight, Inbox, MessageCircle, X } from 'lucide-react'
import '../cloud/cloud.css'
import { stickers } from '../assets'
import { useCloud, type Pedido } from '../cloud/CloudContext'
import { useStore } from '../data/store'
import { addAppointment, newClient } from '../data/actions'
import type { DB } from '../data/types'
import { firstName, fromISO, longDate, minToTime, money, MONTHS, onlyDigits, timeToMin, WEEKDAYS, whatsappLink } from '../lib/format'
import { msg } from '../lib/messages'
import { useApp } from '../ui/AppContext'
import { Sheet } from '../ui/components'

const formatPhone = (digits: string) => {
  const d = digits.replace(/^55(?=\d{10,11}$)/, '')
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return digits
}
const samePhone = (a: string, b: string) => {
  const x = onlyDigits(a).slice(-11)
  const y = onlyDigits(b).slice(-11)
  return x.length >= 10 && x === y
}

/** Aceita um pedido: acha (ou cadastra) a cliente e marca o horário como confirmado. */
export function acceptPedido(db: DB, p: Pedido): DB {
  let clients = db.clients
  let client = clients.find((c) => samePhone(c.phone, p.telefone))
  if (!client) {
    client = newClient({ name: p.nome.trim(), phone: formatPhone(p.telefone), notes: p.observacao ? `Pedido pelo catálogo: ${p.observacao}` : '' })
    clients = [...clients, client]
  }
  const serviceIds = p.servicos.map((s) => s.id).filter((id) => db.services.some((s) => s.id === id))
  return addAppointment(
    { ...db, clients },
    { kind: 'atendimento', clientId: client.id, serviceIds, date: p.data, time: minToTime(p.inicio), durationMin: p.duracao, status: 'confirmado', confirmationSent: true },
  )
}

const conflict = (db: DB, p: Pedido) =>
  db.appointments.some(
    (a) => a.date === p.data && a.status !== 'cancelado' && a.status !== 'faltou' && timeToMin(a.time) < p.inicio + p.duracao && timeToMin(a.time) + a.durationMin > p.inicio,
  )

const recusa = (p: Pedido, salao: string) => {
  const d = fromISO(p.data)
  return `Oi, ${firstName(p.nome)}! Obrigada pelo seu pedido${salao ? ` no ${salao}` : ''} 💖 Infelizmente não consigo te atender na ${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}, às ${minToTime(p.inicio)}. Posso te oferecer outro horário?`
}

type Done = { p: Pedido; status: 'aceito' | 'recusado' }

/** Lista de pedidos pendentes com aceitar/recusar. */
export function PedidosLista() {
  const { db, update } = useStore()
  const { pedidos, respondPedido } = useCloud()
  const { toast } = useApp()
  const [busy, setBusy] = useState<string | null>(null)
  const [done, setDone] = useState<Done[]>([])

  const answer = async (p: Pedido, status: 'aceito' | 'recusado') => {
    setBusy(p.id)
    try {
      await respondPedido(p.id, status)
      if (status === 'aceito') {
        update((d) => acceptPedido(d, p))
        toast('Horário marcado na agenda!', stickers.agendaCalendario)
      }
      setDone((x) => [{ p, status }, ...x])
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  if (!pedidos.length && !done.length)
    return (
      <div className="empty">
        <Inbox size={34} color="var(--texto-3)" />
        <p className="small muted">Nenhum pedido esperando resposta. Quando uma cliente pedir horário pelo seu catálogo, ele aparece aqui e na Agenda.</p>
      </div>
    )

  return (
    <div>
      {pedidos.map((p) => {
        const total = p.servicos.reduce((s, x) => s + x.price, 0)
        const clash = conflict(db, p)
        return (
          <div className="pedido" key={p.id}>
            <div className="row between top">
              <div className="grow">
                <b>{p.nome}</b>
                <div className="small muted">{formatPhone(p.telefone)}</div>
              </div>
              <span className="time-pill">{minToTime(p.inicio)}</span>
            </div>
            <div className="small" style={{ marginTop: 8 }}>
              <b>{longDate(p.data)}</b> • {p.servicos.map((s) => s.name).join(' + ')} • {p.duracao} min • {money(total)}
            </div>
            {p.observacao && <p className="small muted" style={{ marginTop: 6 }}>“{p.observacao}”</p>}
            {clash && (
              <p className="small row" style={{ marginTop: 8, color: '#b04414', gap: 6 }}>
                <AlertTriangle size={16} /> Já tem outro horário marcado nesse período.
              </p>
            )}
            <div className="grid2" style={{ marginTop: 12 }}>
              <button className="btn outline sm" disabled={busy === p.id} onClick={() => answer(p, 'recusado')}><X size={16} /> Recusar</button>
              <button className="btn primary sm" disabled={busy === p.id} onClick={() => answer(p, 'aceito')}><Check size={16} /> Aceitar</button>
            </div>
          </div>
        )
      })}
      {done.map(({ p, status }) => (
        <div className="pedido" key={p.id} style={{ background: status === 'aceito' ? 'var(--verde-claro)' : '#f7f1f5' }}>
          <div className="small" style={{ fontWeight: 700 }}>
            {status === 'aceito' ? `${firstName(p.nome)} está na agenda: ${longDate(p.data)} às ${minToTime(p.inicio)}.` : `Pedido de ${firstName(p.nome)} recusado.`}
          </div>
          <a
            className="btn wa block sm"
            style={{ marginTop: 10 }}
            target="_blank"
            rel="noopener"
            href={whatsappLink(
              p.telefone,
              status === 'aceito'
                ? msg.confirmacao(p.nome, p.data, minToTime(p.inicio), p.servicos.map((s) => s.name).join(' + ').toLowerCase(), db.settings.salonName)
                : recusa(p, db.settings.salonName),
            )}
          >
            <MessageCircle size={16} /> {status === 'aceito' ? 'Avisar que está confirmado' : 'Avisar e oferecer outro horário'}
          </a>
        </div>
      ))}
    </div>
  )
}

/** Faixa na Agenda quando há pedidos novos pelo catálogo. */
export function PedidosBanner() {
  const { pedidos } = useCloud()
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(false)
  if (!pedidos.length && !open) return null
  const n = pedidos.length
  return (
    <>
      {n > 0 && (
        <button className="card roxo tap row" style={{ marginBottom: 14, padding: 14 }} onClick={() => { setOpen(true); setSeen(true) }}>
          <div className="list-ico rosa" style={{ background: '#fff', position: 'relative' }}>
            <Inbox size={20} />
            {!seen && <span className="dot" style={{ top: 4, right: 4 }} />}
          </div>
          <div className="grow">
            <b>{n === 1 ? '1 pedido de horário' : `${n} pedidos de horário`}</b>
            <div className="small muted">Pelo seu catálogo online. Toque para responder.</div>
          </div>
          <ChevronRight size={18} color="var(--roxo)" />
        </button>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Pedidos do catálogo">
        <PedidosLista />
      </Sheet>
    </>
  )
}
