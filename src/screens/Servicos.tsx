import { useState } from 'react'
import { Plus } from 'lucide-react'
import { serviceSticker } from '../assets'
import { useStore } from '../data/store'
import type { Category, Service } from '../data/types'
import { money, uid } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { BackHeader, ChipGroup, Field, Sheet, Sticker } from '../ui/components'

const CAT_LABEL: Record<Category, string> = { cabelo: 'Cabelo', unhas: 'Unhas', estetica: 'Estética', cilios: 'Cílios' }

export default function Servicos() {
  const { db, update } = useStore()
  const { toast } = useApp()
  const [edit, setEdit] = useState<Service | null>(null)

  return (
    <div className="screen">
      <BackHeader title="Serviços e preços" />
      {(Object.keys(CAT_LABEL) as Category[]).map((cat) => {
        const list = db.services.filter((s) => s.category === cat)
        if (!list.length) return null
        return (
          <div key={cat}>
            <div className="section-title"><h2 className="h3">{CAT_LABEL[cat]}</h2></div>
            {list.map((s) => (
              <button key={s.id} className="list-item" onClick={() => setEdit(s)}>
                <Sticker src={serviceSticker(s.name, s.category)} size={44} />
                <div className="grow"><div style={{ fontWeight: 700 }}>{s.name}</div><div className="small muted">{s.durationMin} min • {money(s.price / (s.durationMin / 60)).replace(',00', '')}/h</div></div>
                <b className="num">{money(s.price)}</b>
              </button>
            ))}
          </div>
        )
      })}
      <button className="btn primary block" style={{ marginTop: 20 }} onClick={() => setEdit({ id: uid(), name: '', price: 0, durationMin: 60, category: 'cabelo' })}><Plus size={20} /> Novo serviço</button>

      {edit && (
        <Sheet open onClose={() => setEdit(null)} title={edit.name || 'Novo serviço'}>
          <div className="stack-lg">
            <Field label="Nome"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <ChipGroup value={edit.category} onChange={(c) => setEdit({ ...edit, category: c })} options={(Object.keys(CAT_LABEL) as Category[]).map((c) => ({ value: c, label: CAT_LABEL[c] }))} />
            <div className="grid2">
              <Field label="Preço (R$)"><input className="input" type="number" min={0} value={edit.price || ''} onChange={(e) => setEdit({ ...edit, price: Number(e.target.value) })} /></Field>
              <Field label="Duração (min)"><input className="input" type="number" min={5} step={5} value={edit.durationMin} onChange={(e) => setEdit({ ...edit, durationMin: Number(e.target.value) })} /></Field>
            </div>
            <button
              className="btn primary block"
              disabled={!edit.name.trim() || !edit.price}
              onClick={() => {
                update((d) => ({ ...d, services: d.services.some((s) => s.id === edit.id) ? d.services.map((s) => (s.id === edit.id ? edit : s)) : [...d.services, edit] }))
                toast('Serviço salvo.')
                setEdit(null)
              }}
            >
              Salvar
            </button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
