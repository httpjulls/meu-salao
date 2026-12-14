import { useState } from 'react'
import { AlertTriangle, Bell, CalendarPlus, Cake, Heart, MessageCircle, Palette, Pencil, StickyNote } from 'lucide-react'
import { serviceSticker, stickers } from '../assets'
import { useStore } from '../data/store'
import { clientStats, serviceNames } from '../data/selectors'
import { addDays, diffDays, fromISO, MONTHS, money, today, whatsappLink, METHOD_LABEL } from '../lib/format'
import { msg } from '../lib/messages'
import { Avatar, BackHeader, Sticker } from '../ui/components'
import { NewApptSheet } from './Agenda'
import { ClientForm, LOYAL_MIN } from './Clientes'

export default function ClienteDetalhe({ id }: { id: string }) {
  const { db } = useStore()
  const [tab, setTab] = useState<'perfil' | 'historico'>('perfil')
  const [editing, setEditing] = useState(false)
  const [scheduling, setScheduling] = useState(false)
  const c = db.clients.find((x) => x.id === id)
  if (!c) return <div className="screen"><BackHeader /><p>Cliente não encontrada.</p></div>
  const st = clientStats(db, c)
  const loyal = st.count >= LOYAL_MIN
  const lastSvc = st.last ? serviceNames(db, st.last.serviceIds) : ''
  const returnIn = st.nextReturn ? diffDays(st.nextReturn, today()) : undefined
  const isBday = c.birthday === today().slice(5)
  const pays = db.payments.filter((p) => p.clientId === c.id)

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
        <button role="tab" aria-selected={tab === 'perfil'} className={tab === 'perfil' ? 'on' : ''} onClick={() => setTab('perfil')}>Perfil</button>
        <button role="tab" aria-selected={tab === 'historico'} className={tab === 'historico' ? 'on' : ''} onClick={() => setTab('historico')}>Histórico</button>
      </div>

      {tab === 'perfil' ? (
        <div className="stack">
          <div className="grid2">
            <div className="card roxo"><div className="small muted">Atendimentos</div><div className="num" style={{ fontSize: 26 }}>{st.count}</div></div>
            <div className="card lima-claro"><div className="small muted">Total gasto</div><div className="num" style={{ fontSize: 22 }}>{money(st.spent)}</div></div>
          </div>

          {c.allergies && (
            <div className="list-item" style={{ borderColor: '#f3c6cf', background: '#fff5f6' }}>
              <div className="list-ico" style={{ background: '#ffe3e7', color: '#b4233a' }}><AlertTriangle size={20} /></div>
              <div className="grow"><div style={{ fontWeight: 700 }}>Alergias e cuidados</div><div className="small" style={{ color: '#8a1d2f' }}>{c.allergies}</div></div>
            </div>
          )}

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
                  {!c.returnDays
                    ? 'Defina a cada quantos dias ela volta'
                    : returnIn === undefined
                      ? `A cada ${c.returnDays} dias`
                      : returnIn <= 0
                        ? `Já pode voltar${lastSvc ? ` (${lastSvc.toLowerCase()})` : ''}`
                        : `${lastSvc || 'Retorno'} em ${returnIn} dias`}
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
                <p className="small" style={{ fontWeight: 600, marginBottom: 8 }}>Está na hora de chamar {c.name.split(' ')[0]} de volta.</p>
                {c.phone && <a className="btn wa sm" href={whatsappLink(c.phone, msg.retorno(c.name, lastSvc))} target="_blank" rel="noopener"><MessageCircle size={16} /> Chamar no WhatsApp</a>}
              </div>
            </div>
          )}

          <button className="btn primary block" style={{ marginTop: 8 }} onClick={() => setScheduling(true)}><CalendarPlus size={20} /> {st.count ? 'Agendar retorno' : 'Agendar horário'}</button>
          {c.phone && (
            <a className="btn outline block" href={whatsappLink(c.phone, isBday ? msg.aniversario(c.name) : `Oi, ${c.name.split(' ')[0]}! `)} target="_blank" rel="noopener">
              <MessageCircle size={20} /> {isBday ? 'Mandar parabéns' : 'Abrir conversa no WhatsApp'}
            </a>
          )}
        </div>
      ) : (
        <div>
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
                  <div className="small muted">{d.getDate()} de {MONTHS[d.getMonth()]}{p ? ` • ${METHOD_LABEL[p.method]}${p.method === 'fiado' && !p.paidAt ? ' (em aberto)' : ''}` : ''}</div>
                </div>
                {p && <span className="num" style={{ fontSize: 15 }}>{money(p.amount)}</span>}
              </div>
            )
          })}
        </div>
      )}

      <ClientForm open={editing} onClose={() => setEditing(false)} editId={c.id} />
      <NewApptSheet open={scheduling} onClose={() => setScheduling(false)} clientId={c.id} date={st.nextReturn && st.nextReturn > today() ? st.nextReturn : addDays(today(), 1)} />
    </div>
  )
}
