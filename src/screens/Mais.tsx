import { BarChart3, Beaker, Boxes, Calculator, CalendarClock, ChevronRight, ClipboardCheck, Cloud, Landmark, ListPlus, Megaphone, MessagesSquare, PiggyBank, Receipt, Scissors, Settings, ShieldCheck, Sparkles, Store, Timer, Wallet } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { useCloud } from '../cloud/CloudContext'
import { lowStock } from '../data/selectors'
import { firstName } from '../lib/format'
import { useApp, type Route } from '../ui/AppContext'
import { Sticker } from '../ui/components'

type Item = { route: Route; title: string; sub: string; icon: typeof Boxes; tone: string }

export default function Mais() {
  const { db } = useStore()
  const { push } = useApp()
  const low = lowStock(db).length
  const cloud = useCloud()
  const pedidos = cloud.pedidos.length
  const sections: { title: string; items: Item[] }[] = [
    {
      title: 'Online',
      items: [
        {
          route: { name: 'catalogo' },
          title: 'Meu catálogo',
          sub: pedidos ? `${pedidos} ${pedidos === 1 ? 'pedido de horário novo' : 'pedidos de horário novos'}` : db.catalogo?.publicado ? 'No ar • link para Instagram e WhatsApp' : 'Seu salão online, com link próprio',
          icon: Store,
          tone: 'rosa',
        },
        {
          route: { name: 'nuvem' },
          title: 'Conta e nuvem',
          sub: !cloud.configured ? 'Dados só neste aparelho' : cloud.user ? `Sincronizando como ${cloud.user.email}` : 'Entre para usar em vários aparelhos',
          icon: Cloud,
          tone: 'verde',
        },
      ],
    },
    {
      title: 'Dinheiro',
      items: [
        { route: { name: 'financas' }, title: 'Finanças', sub: 'Lucro, meta, fiado, caixa previsto e meu salário', icon: PiggyBank, tone: 'lima' },
        { route: { name: 'preco' }, title: 'Calculadora de custo', sub: 'Preço justo e quanto cai na conta', icon: Calculator, tone: 'rosa' },
        { route: { name: 'servicos' }, title: 'Serviços e ficha técnica', sub: `${db.services.length} serviços • quanto de produto cada um gasta`, icon: Scissors, tone: 'roxo' },
        { route: { name: 'crescimento' }, title: 'Relatório de crescimento', sub: 'Compare meses', icon: BarChart3, tone: 'lima' },
        { route: { name: 'mei' }, title: 'MEI', sub: 'DAS e limite de faturamento', icon: Landmark, tone: 'roxo' },
      ],
    },
    {
      title: 'Estoque',
      items: [
        { route: { name: 'estoque' }, title: 'Estoque', sub: low ? `${low} ${low === 1 ? 'produto acabando' : 'produtos acabando'}` : 'Tudo em dia', icon: Boxes, tone: 'coral' },
        { route: { name: 'compras' }, title: 'Registrar compra', sub: 'QR Code da nota, preços e comparador', icon: Receipt, tone: 'coral' },
      ],
    },
    {
      title: 'Agenda e clientes',
      items: [
        { route: { name: 'espera' }, title: 'Lista de espera', sub: `${db.waitlist.length} ${db.waitlist.length === 1 ? 'pessoa esperando' : 'pessoas esperando'}`, icon: ListPlus, tone: 'roxo' },
        { route: { name: 'horarios' }, title: 'Horários vazios', sub: 'Dias e horários mais fracos', icon: CalendarClock, tone: 'rosa' },
        { route: { name: 'mensagens' }, title: 'Mensagens prontas', sub: 'Confirmação, retorno, cobrança, promoção…', icon: MessagesSquare, tone: 'lima' },
      ],
    },
    {
      title: 'Dia a dia',
      items: [
        { route: { name: 'conta' }, title: 'Conta rápida', sub: 'Total com serviços e extras', icon: Wallet, tone: 'lima' },
        { route: { name: 'mistura' }, title: 'Calculadora de mistura', sub: 'Tinta e oxidante', icon: Beaker, tone: 'coral' },
        { route: { name: 'timer' }, title: 'Tempo de química', sub: 'Cronômetro de pausa por cliente', icon: Timer, tone: 'roxo' },
        { route: { name: 'checklist' }, title: 'Abertura e fechamento', sub: 'Checklist do salão', icon: ClipboardCheck, tone: 'rosa' },
        { route: { name: 'esterilizacao' }, title: 'Esterilização', sub: 'Registro para a vigilância sanitária', icon: ShieldCheck, tone: 'roxo' },
      ],
    },
    {
      title: 'Divulgação',
      items: [
        { route: { name: 'posts' }, title: 'Posts prontos', sub: 'Antes e depois para feed e stories', icon: Sparkles, tone: 'rosa' },
        { route: { name: 'campanhas' }, title: 'Campanhas por data', sub: 'Dia das Mães, Natal, formaturas…', icon: Megaphone, tone: 'coral' },
      ],
    },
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
      {sections.map((s) => (
        <div key={s.title}>
          <div className="section-title"><h2 className="overline">{s.title}</h2></div>
          {s.items.map(({ route, title, sub, icon: Icon, tone }) => (
            <button key={title} className="list-item" onClick={() => push(route)}>
              <div className={`list-ico ${tone}`}><Icon size={20} /></div>
              <div className="grow"><div style={{ fontWeight: 700 }}>{title}</div><div className="small muted">{sub}</div></div>
              <ChevronRight size={18} color="var(--texto-3)" />
            </button>
          ))}
        </div>
      ))}
      <button className="list-item" style={{ marginTop: 18 }} onClick={() => push({ name: 'ajustes' })}>
        <div className="list-ico roxo"><Settings size={20} /></div>
        <div className="grow"><div style={{ fontWeight: 700 }}>Ajustes</div><div className="small muted">Taxas, custos fixos, Pix, fidelidade, MEI e checklist</div></div>
        <ChevronRight size={18} color="var(--texto-3)" />
      </button>
      <p className="tiny muted center" style={{ marginTop: 24 }}>Meu Salão • versão 0.2</p>
    </div>
  )
}
