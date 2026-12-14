import { useState } from 'react'
import { Cake, ChevronRight, MessageCircle, MessagesSquare, Search, UserPlus } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { newClient, upsertClient } from '../data/actions'
import { birthdaysAhead, clientStats, lostClients, returnsDue } from '../data/selectors'
import { diffDays, fromISO, normalize, today, whatsappLink } from '../lib/format'
import { msg } from '../lib/messages'
import { useApp } from '../ui/AppContext'
import { Avatar, ChipGroup, Field, Sheet, Sticker } from '../ui/components'

export const LOYAL_MIN = 10

type Filter = 'todas' | 'retorno' | 'sumidas' | 'aniversarios' | 'fieis'

export default function Clientes() {
  const { db } = useStore()
  const { push } = useApp()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('todas')
  const [adding, setAdding] = useState(false)
  const due = new Set(returnsDue(db).map(({ c }) => c.id))
  const lost = lostClients(db)
  const lostIds = new Set(lost.map(({ c }) => c.id))
  const bdays = birthdaysAhead(db, 7)
  const bdayMap = new Map(bdays.map((b) => [b.c.id, b.inDays]))

  const list = db.clients
    .map((c) => ({ c, st: clientStats(db, c) }))
    .filter(({ c }) => !q || normalize(c.name).includes(normalize(q)) || c.phone.includes(q))
    .filter(({ c, st }) =>
      filter === 'retorno' ? due.has(c.id) : filter === 'fieis' ? st.count >= LOYAL_MIN : filter === 'sumidas' ? lostIds.has(c.id) : filter === 'aniversarios' ? bdayMap.has(c.id) : true,
    )
    .sort((a, b) => (filter === 'aniversarios' ? bdayMap.get(a.c.id)! - bdayMap.get(b.c.id)! : a.c.name.localeCompare(b.c.name)))

  return (
    <div className="screen">
      <div className="topbar">
        <h1 className="h1">Clientes</h1>
        <div className="row" style={{ gap: 8 }}>
          <button className="icon-btn" aria-label="Mensagens prontas" onClick={() => push({ name: 'mensagens' })}><MessagesSquare size={20} /></button>
          <button className="icon-btn" aria-label="Nova cliente" onClick={() => setAdding(true)}><UserPlus size={20} /></button>
        </div>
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
          { value: 'aniversarios', label: `Aniversários (${bdays.length})` },
          { value: 'sumidas', label: `Sumidas (${lost.length})` },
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
      {filter === 'sumidas' && (
        <p className="small muted" style={{ marginTop: 14 }}>Não voltam há mais de 60 dias e não têm horário marcado. Mande uma mensagem para reconquistar.</p>
      )}
      {filter === 'aniversarios' && <p className="small muted" style={{ marginTop: 14 }}>Aniversários de hoje até os próximos 7 dias, com mensagem pronta.</p>}

      <div style={{ marginTop: 14 }}>
        {list.map(({ c, st }) => {
          const inDays = bdayMap.get(c.id)
          return (
            <div key={c.id} className="list-item">
              <button className="row grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => push({ name: 'cliente', id: c.id })}>
                <Avatar name={c.name} />
                <div className="grow">
                  <div style={{ fontWeight: 700 }} className="ellipsis">{c.name}</div>
                  <div className="small muted ellipsis">
                    {filter === 'sumidas' && st.last
                      ? `Última visita há ${diffDays(today(), st.last.date)} dias`
                      : filter === 'aniversarios' && inDays !== undefined
                        ? inDays === 0 ? 'Hoje! 🎉' : `Em ${inDays} ${inDays === 1 ? 'dia' : 'dias'} (${fromISO(`2000-${c.birthday}`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })})`
                        : `${st.count} ${st.count === 1 ? 'atendimento' : 'atendimentos'}${c.preferences ? ` • ${c.preferences}` : ''}`}
                  </div>
                </div>
              </button>
              {(filter === 'sumidas' || filter === 'aniversarios') && c.phone ? (
                <a className="icon-btn" aria-label="Mandar mensagem" href={whatsappLink(c.phone, filter === 'sumidas' ? msg.sumida(c.name) : msg.aniversario(c.name))} target="_blank" rel="noopener">
                  {filter === 'aniversarios' ? <Cake size={18} /> : <MessageCircle size={18} />}
                </a>
              ) : (
                <>
                  {due.has(c.id) && <span className="badge rosa">Retorno</span>}
                  <ChevronRight size={18} color="var(--texto-3)" />
                </>
              )}
            </div>
          )
        })}
        {!list.length && <p className="muted center" style={{ padding: 24 }}>Nenhuma cliente aqui.</p>}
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
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value })
  const bday = form.birthday ? `2000-${form.birthday}` : ''

  const save = () => {
    update((d) => upsertClient(d, { ...form, name: form.name.trim(), referredBy: form.referredBy || undefined }))
    toast(existing ? 'Ficha atualizada.' : 'Cliente cadastrada!', !existing && form.referredBy ? stickers.clienteFiel : undefined)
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
        <Field label="Quem indicou">
          <select className="input" value={form.referredBy ?? ''} onChange={set('referredBy')}>
            <option value="">Ninguém</option>
            {db.clients.filter((c) => c.id !== form.id).sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>

        <div className="card flat stack" style={{ padding: 14 }}>
          <b>Ficha de saúde</b>
          <Field label="Alergias"><input className="input" value={form.allergies} onChange={set('allergies')} placeholder="Ex.: alergia a amônia" /></Field>
          <div className="grid2">
            <Field label="Teste de mecha"><input className="input" type="date" value={form.strandTest ?? ''} onChange={(e) => setForm({ ...form, strandTest: e.target.value || undefined })} /></Field>
            <label className="check" style={{ alignSelf: 'end', height: 50 }}>
              <input type="checkbox" checked={!!form.pregnant} onChange={(e) => setForm({ ...form, pregnant: e.target.checked })} /> Gestante
            </label>
          </div>
          <Field label="Outros cuidados"><input className="input" value={form.healthNotes ?? ''} onChange={set('healthNotes')} placeholder="Ex.: couro cabeludo sensível, diabetes" /></Field>
        </div>

        <label className="check">
          <input type="checkbox" checked={!!form.imageConsent} onChange={(e) => setForm({ ...form, imageConsent: e.target.checked })} /> Autoriza o uso de imagem (fotos de antes e depois nas redes)
        </label>
        <Field label="Observações"><textarea className="input" value={form.notes} onChange={set('notes')} /></Field>
        <button className="btn primary block" disabled={!form.name.trim()} onClick={save}>Salvar</button>
      </div>
    </Sheet>
  )
}
