import { useState } from 'react'
import { ChevronRight, Search, UserPlus } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { newClient, upsertClient } from '../data/actions'
import { clientStats, returnsDue } from '../data/selectors'
import { normalize } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { Avatar, ChipGroup, Field, Sheet, Sticker } from '../ui/components'

export const LOYAL_MIN = 10

export default function Clientes() {
  const { db } = useStore()
  const { push } = useApp()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'todas' | 'retorno' | 'fieis'>('todas')
  const [adding, setAdding] = useState(false)
  const due = new Set(returnsDue(db).map(({ c }) => c.id))

  const list = db.clients
    .map((c) => ({ c, st: clientStats(db, c) }))
    .filter(({ c }) => !q || normalize(c.name).includes(normalize(q)) || c.phone.includes(q))
    .filter(({ c, st }) => (filter === 'retorno' ? due.has(c.id) : filter === 'fieis' ? st.count >= LOYAL_MIN : true))
    .sort((a, b) => a.c.name.localeCompare(b.c.name))

  return (
    <div className="screen">
      <div className="topbar">
        <h1 className="h1">Clientes</h1>
        <button className="icon-btn" aria-label="Nova cliente" onClick={() => setAdding(true)}><UserPlus size={20} /></button>
      </div>
      <div className="search" style={{ marginBottom: 12 }}>
        <Search size={18} />
        <input className="input" placeholder="Buscar por nome ou telefone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar cliente" />
      </div>
      <ChipGroup
        tone="rosa"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'todas', label: `Todas (${db.clients.length})` },
          { value: 'retorno', label: `Hora do retorno (${due.size})` },
          { value: 'fieis', label: 'Clientes fiéis' },
        ]}
      />

      {filter === 'retorno' && due.size > 0 && (
        <div className="card roxo row" style={{ marginTop: 14, padding: 12 }}>
          <Sticker src={stickers.horaDoRetorno} size={96} tilt="l" />
          <p className="small" style={{ fontWeight: 600 }}>Essas clientes já podem voltar e ainda não têm horário. Abra a ficha para chamar no WhatsApp.</p>
        </div>
      )}
      {filter === 'fieis' && (
        <div className="card rosa row" style={{ marginTop: 14, padding: 12 }}>
          <Sticker src={stickers.clienteFiel} size={84} tilt="l" />
          <p className="small" style={{ fontWeight: 600 }}>Clientes com {LOYAL_MIN} atendimentos ou mais. Que tal um mimo?</p>
        </div>
      )}

      <div style={{ marginTop: 14 }}>
        {list.map(({ c, st }) => (
          <button key={c.id} className="list-item" onClick={() => push({ name: 'cliente', id: c.id })}>
            <Avatar name={c.name} />
            <div className="grow">
              <div style={{ fontWeight: 700 }} className="ellipsis">{c.name}</div>
              <div className="small muted ellipsis">{st.count} {st.count === 1 ? 'atendimento' : 'atendimentos'}{c.preferences ? ` • ${c.preferences}` : ''}</div>
            </div>
            {due.has(c.id) && <span className="badge rosa">Retorno</span>}
            <ChevronRight size={18} color="var(--texto-3)" />
          </button>
        ))}
        {!list.length && <p className="muted center" style={{ padding: 24 }}>Nenhuma cliente encontrada.</p>}
      </div>

      <ClientForm open={adding} onClose={() => setAdding(false)} onSaved={(id) => push({ name: 'cliente', id })} />
    </div>
  )
}

export function ClientForm({ open, onClose, onSaved, editId }: { open: boolean; onClose: () => void; onSaved?: (id: string) => void; editId?: string }) {
  const { db, update } = useStore()
  const { toast } = useApp()
  const existing = db.clients.find((c) => c.id === editId)
  const [form, setForm] = useState(() => existing ?? newClient({ name: '' }))
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setForm(existing ?? newClient({ name: '' }))
  }
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value })
  const bday = form.birthday ? `2000-${form.birthday}` : ''

  const save = () => {
    update((d) => upsertClient(d, { ...form, name: form.name.trim(), returnDays: form.returnDays ? Number(form.returnDays) : undefined }))
    toast(existing ? 'Ficha atualizada.' : 'Cliente cadastrada!')
    onClose()
    onSaved?.(form.id)
  }

  return (
    <Sheet open={open} onClose={onClose} title={existing ? 'Editar ficha' : 'Nova cliente'}>
      <div className="stack-lg">
        <Field label="Nome"><input className="input" value={form.name} onChange={set('name')} autoComplete="off" /></Field>
        <Field label="WhatsApp"><input className="input" inputMode="tel" placeholder="(21) 99999-9999" value={form.phone} onChange={set('phone')} /></Field>
        <div className="grid2">
          <Field label="Aniversário">
            <input className="input" type="date" value={bday} onChange={(e) => setForm({ ...form, birthday: e.target.value ? e.target.value.slice(5) : undefined })} />
          </Field>
          <Field label="Retorno a cada (dias)">
            <input className="input" type="number" min={0} value={form.returnDays ?? ''} onChange={(e) => setForm({ ...form, returnDays: e.target.value ? Number(e.target.value) : undefined })} />
          </Field>
        </div>
        <Field label="Preferências (cor, esmalte, coloração…)"><input className="input" value={form.preferences} onChange={set('preferences')} /></Field>
        <Field label="Alergias e cuidados"><input className="input" value={form.allergies} onChange={set('allergies')} placeholder="Ex.: alergia a amônia, gestante" /></Field>
        <Field label="Observações"><textarea className="input" value={form.notes} onChange={set('notes')} /></Field>
        <button className="btn primary block" disabled={!form.name.trim()} onClick={save}>Salvar</button>
      </div>
    </Sheet>
  )
}
