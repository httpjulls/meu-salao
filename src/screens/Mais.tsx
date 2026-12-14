import { ChevronRight, Boxes, Cloud, PiggyBank, Scissors, Settings, Store, Timer } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { useCloud } from '../cloud/CloudContext'
import { lowStock } from '../data/selectors'
import { firstName } from '../lib/format'
import { useApp, type Route } from '../ui/AppContext'
import { Sticker } from '../ui/components'

export default function Mais() {
  const { db } = useStore()
  const { push } = useApp()
  const low = lowStock(db).length
  const cloud = useCloud()
  const pedidos = cloud.pedidos.length
  const items: { route: Route; title: string; sub: string; icon: typeof Boxes; tone: string }[] = [
    {
      route: { name: 'catalogo' },
      title: 'Meu catálogo',
      sub: pedidos ? `${pedidos} ${pedidos === 1 ? 'pedido de horário novo' : 'pedidos de horário novos'}` : db.catalogo?.publicado ? 'No ar • link para Instagram e WhatsApp' : 'Seu salão online, com link próprio',
      icon: Store,
      tone: 'rosa',
    },
    { route: { name: 'financas' }, title: 'Finanças', sub: 'Lucro, meta, fiado e meu salário', icon: PiggyBank, tone: 'lima' },
    { route: { name: 'estoque' }, title: 'Estoque', sub: low ? `${low} ${low === 1 ? 'produto acabando' : 'produtos acabando'}` : 'Tudo em dia', icon: Boxes, tone: 'coral' },
    { route: { name: 'timer' }, title: 'Tempo de química', sub: 'Cronômetro de pausa por cliente', icon: Timer, tone: 'roxo' },
    { route: { name: 'servicos' }, title: 'Serviços e preços', sub: `${db.services.length} serviços cadastrados`, icon: Scissors, tone: 'rosa' },
    {
      route: { name: 'conta' },
      title: 'Conta e nuvem',
      sub: !cloud.configured ? 'Dados só neste aparelho' : cloud.user ? `Sincronizando como ${cloud.user.email}` : 'Entre para usar em vários aparelhos',
      icon: Cloud,
      tone: 'verde',
    },
    { route: { name: 'ajustes' }, title: 'Ajustes', sub: 'Seu nome, meta do mês e dados', icon: Settings, tone: 'roxo' },
  ]
  return (
    <div className="screen">
      <div className="card rosa row" style={{ marginTop: 8, padding: 16 }}>
        <div className="grow">
          <div className="overline">{db.settings.salonName || 'Meu Salão'}</div>
          <h1 className="h1" style={{ fontSize: 24, marginTop: 4 }}>{db.settings.ownerName ? firstName(db.settings.ownerName) : 'Você'}</h1>
          <p className="small muted">Beleza que organiza e cresce.</p>
        </div>
        <Sticker src={stickers.donaDoNegocio} size={130} tilt="r" />
      </div>
      <div style={{ marginTop: 18 }}>
        {items.map(({ route, title, sub, icon: Icon, tone }) => (
          <button key={title} className="list-item" onClick={() => push(route)}>
            <div className={`list-ico ${tone}`}><Icon size={20} /></div>
            <div className="grow"><div style={{ fontWeight: 700 }}>{title}</div><div className="small muted">{sub}</div></div>
            <ChevronRight size={18} color="var(--texto-3)" />
          </button>
        ))}
      </div>
      <p className="tiny muted center" style={{ marginTop: 24 }}>Meu Salão • versão 0.1 (primeira versão)</p>
    </div>
  )
}
