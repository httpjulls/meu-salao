import { useState } from 'react'
import { MessageCircle, Plus, Trash2 } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { addWait, removeWait } from '../data/actions'
import { clientById, serviceNames } from '../data/selectors'
import { fromISO, today, whatsappLink, firstName } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { BackHeader, Field, Sheet, Sticker } from '../ui/components'

export default function Espera() {
  const { db, update } = useStore()
  const { toast } = useApp()
  const [adding, setAdding] = useState(false)
  const [cid, setCid] = useState('')
  const [svc, setSvc] = useState<string[]>([])
  const [date, setDate] = useState('')
  const [notes, setNotes] = useState('')
  const list = [...db.waitlist].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))

  return (
    <div className="screen">
      <BackHeader title="Lista de espera" />
      <div className="card roxo row" style={{ padding: 12 }}>
        <Sticker src={stickers.agendaCalendario} size={76} tilt="l" />
        <p className="small" style={{ fontWeight: 600 }}>Guarde quem quer um horário que está ocupado. Quando alguém desmarcar, o app sugere avisar a primeira da lista.</p>
      </div>
      <div style={{ marginTop: 14 }}>
        {list.map((w, i) => {
          const c = clientById(db, w.clientId)
          if (!c) return null
          return (
            <div className="list-item" key={w.id}>
              <span className="num" style={{ color: 'var(--rosa)', width: 24 }}>{i + 1}º</span>
              <div className="grow">
                <div style={{ fontWeight: 700 }}>{c.name}</div>
                <div className="small muted">{serviceNames(db, w.serviceIds) || 'Qualquer serviço'}{w.preferredDate ? ` • prefere ${fromISO(w.preferredDate).toLocaleDateString('pt-BR')}` : ''}</div>
                {w.notes && <div className="tiny muted">{w.notes}</div>}
              </div>
              {c.phone && <a className="icon-btn" aria-label={`Falar com ${firstName(c.name)}`} href={whatsappLink(c.phone, `Oi, ${firstName(c.name)}! 💖 `)} target="_blank" rel="noopener"><MessageCircle size={18} /></a>}
              <button className="icon-btn ghost" aria-label="Tirar da lista" onClick={() => { update((d) => removeWait(d, w.id)); toast('Removida da lista.') }}><Trash2 size={18} /></button>
            </div>
          )
        })}
        {!list.length && <p className="muted center" style={{ padding: 24 }}>Ninguém esperando por um horário.</p>}
      </div>
      <button className="btn primary block" style={{ marginTop: 16 }} onClick={() => { setCid(''); setSvc([]); setDate(''); setNotes(''); setAdding(true) }}><Plus size={20} /> Colocar na lista</button>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Colocar na lista de espera">
        <div className="stack-lg">
          <Field label="Cliente">
            <select className="input" value={cid} onChange={(e) => setCid(e.target.value)}>
              <option value="">Escolha a cliente</option>
              {[...db.clients].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Serviço">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {db.services.map((s) => (
                <button key={s.id} type="button" className={`chip ${svc.includes(s.id) ? 'on' : ''}`} onClick={() => setSvc((v) => (v.includes(s.id) ? v.filter((x) => x !== s.id) : [...v, s.id]))}>{s.name}</button>
              ))}
            </div>
          </Field>
          <Field label="Dia preferido (opcional)"><input className="input" type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Observação"><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: só pode à tarde" /></Field>
          <button className="btn primary block" disabled={!cid} onClick={() => { update((d) => addWait(d, { clientId: cid, serviceIds: svc, preferredDate: date || undefined, notes })); toast('Na lista de espera!'); setAdding(false) }}>Salvar</button>
        </div>
      </Sheet>
    </div>
  )
}
