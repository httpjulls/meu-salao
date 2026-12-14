import { useState } from 'react'
import { Copy, MessageCircle } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { clientStats, pendingPayments, serviceNames } from '../data/selectors'
import type { Client, DB } from '../data/types'
import { addDays, money, today, whatsappLink } from '../lib/format'
import { msg } from '../lib/messages'
import { useApp } from '../ui/AppContext'
import { BackHeader, Field, Sticker } from '../ui/components'

type Tpl = { id: string; label: string; make: (db: DB, c: Client) => string }

const TEMPLATES: Tpl[] = [
  { id: 'confirmacao', label: 'Confirmação', make: (db, c) => {
    const a = db.appointments.filter((x) => x.clientId === c.id && x.date >= today() && x.status !== 'cancelado').sort((x, y) => (x.date < y.date ? -1 : 1))[0]
    return a ? msg.confirmacao(c.name, a.date, a.time, serviceNames(db, a.serviceIds).toLowerCase(), db.settings.salonName) : msg.confirmacao(c.name, addDays(today(), 1), '10:00', 'atendimento', db.settings.salonName)
  } },
  { id: 'retorno', label: 'Retorno', make: (db, c) => { const st = clientStats(db, c); return msg.retorno(c.name, st.last ? serviceNames(db, st.last.serviceIds) : '') } },
  { id: 'cobranca', label: 'Cobrança', make: (db, c) => { const p = pendingPayments(db).find((x) => x.clientId === c.id); return msg.cobranca(c.name, p?.amount ?? 0, p?.description.toLowerCase() ?? 'seu último atendimento') } },
  { id: 'promocao', label: 'Promoção', make: (_db, c) => msg.promocao(c.name, 'Esta semana tem 15% de desconto em hidratação nas terças e quartas. Quer garantir o seu horário?') },
  { id: 'agradecimento', label: 'Agradecimento', make: (_db, c) => msg.agradecimento(c.name) },
  { id: 'avaliacao', label: 'Avaliação', make: (db, c) => msg.avaliacao(c.name, db.settings.reviewLink) },
  { id: 'aniversario', label: 'Aniversário', make: (_db, c) => msg.aniversario(c.name) },
  { id: 'indicacao', label: 'Indicação', make: (db, c) => msg.indicacao(c.name, db.settings.referralDiscount) },
  { id: 'sumida', label: 'Reconquista', make: (_db, c) => msg.sumida(c.name) },
]

export default function Mensagens() {
  const { db } = useStore()
  const { toast } = useApp()
  const [tpl, setTpl] = useState(TEMPLATES[0].id)
  const [cid, setCid] = useState(db.clients[0]?.id ?? '')
  const [edited, setEdited] = useState<string | null>(null)
  const c = db.clients.find((x) => x.id === cid)
  const t = TEMPLATES.find((x) => x.id === tpl)!
  const text = edited ?? (c ? t.make(db, c) : '')
  const pend = c ? pendingPayments(db).filter((p) => p.clientId === c.id).reduce((s, p) => s + p.amount, 0) : 0

  return (
    <div className="screen">
      <BackHeader title="Mensagens prontas" />
      <div className="card lima-claro row" style={{ padding: 12 }}>
        <Sticker src={stickers.confirmacaoEnviada} size={92} tilt="l" />
        <p className="small" style={{ fontWeight: 600 }}>Escolha o modelo e a cliente. O texto já vem com o nome e os dados dela; ajuste se quiser e envie pelo WhatsApp.</p>
      </div>
      <div className="stack-lg" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {TEMPLATES.map((x) => <button key={x.id} className={`chip ${tpl === x.id ? 'on' : ''}`} onClick={() => { setTpl(x.id); setEdited(null) }}>{x.label}</button>)}
        </div>
        <Field label="Cliente">
          <select className="input" value={cid} onChange={(e) => { setCid(e.target.value); setEdited(null) }}>
            {[...db.clients].sort((a, b) => a.name.localeCompare(b.name)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </Field>
        {tpl === 'cobranca' && c && !pend && <p className="small muted" style={{ marginTop: -10 }}>Ela não tem nada em aberto. Ajuste o valor no texto se precisar.</p>}
        {tpl === 'cobranca' && pend > 0 && <p className="small muted" style={{ marginTop: -10 }}>Em aberto: {money(pend)}.</p>}
        <Field label="Mensagem"><textarea className="input" style={{ minHeight: 160 }} value={text} onChange={(e) => setEdited(e.target.value)} /></Field>
        <div className="grid2">
          <button className="btn outline" onClick={() => { navigator.clipboard?.writeText(text); toast('Mensagem copiada.') }}><Copy size={18} /> Copiar</button>
          <a className={`btn wa ${!c?.phone ? 'disabled' : ''}`} href={c?.phone ? whatsappLink(c.phone, text) : undefined} target="_blank" rel="noopener"><MessageCircle size={18} /> Enviar</a>
        </div>
      </div>
    </div>
  )
}
