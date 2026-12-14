import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { growth } from '../data/selectors'
import { money, monthLabel } from '../lib/format'
import { BackHeader, Sticker } from '../ui/components'

function Delta({ cur, prev, suffix = '%' }: { cur: number; prev: number; suffix?: string }) {
  if (!prev) return null
  const d = Math.round(((cur - prev) / Math.abs(prev)) * 100)
  if (!d) return <span className="badge cinza">igual</span>
  return d > 0 ? <span className="badge ok"><ArrowUpRight size={12} /> {d}{suffix}</span> : <span className="badge warn"><ArrowDownRight size={12} /> {Math.abs(d)}{suffix}</span>
}

export default function Crescimento() {
  const { db } = useStore()
  const g = growth(db, 6)
  const max = Math.max(1, ...g.map((m) => m.income))
  const cur = g[g.length - 1]
  const prev = g[g.length - 2]
  const growing = prev && cur.income + cur.clients >= prev.income + prev.clients

  return (
    <div className="screen">
      <BackHeader title="Relatório de crescimento" />
      <div className="card lima-claro row" style={{ padding: 12 }}>
        <Sticker src={growing ? stickers.metaProgresso : stickers.donaDoNegocio} size={88} tilt="l" />
        <p className="small" style={{ fontWeight: 600 }}>
          Compara os últimos meses para mostrar se o salão está crescendo em clientes, faturamento e retorno. O mês atual ainda está em andamento.
        </p>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <b>Faturamento</b>
        <div className="bars" role="img" aria-label="Faturamento dos últimos 6 meses">
          {g.map((m, i) => (
            <div className="bar-col" key={m.key}>
              <span className="tiny muted">{money(m.income).replace(/,\d\d$/, '').replace('R$ ', '')}</span>
              <div className={`bar-v ${i === g.length - 1 ? 'on' : ''}`} style={{ height: `${(m.income / max) * 100}%` }} />
              <span className="tiny">{monthLabel(m.key).slice(0, 3)}</span>
            </div>
          ))}
        </div>
      </div>

      {prev && (
        <div className="grid2" style={{ marginTop: 12 }}>
          <div className="card flat"><div className="tiny muted">Faturamento vs. mês passado</div><div className="num">{money(cur.income)}</div><Delta cur={cur.income} prev={prev.income} /></div>
          <div className="card flat"><div className="tiny muted">Clientes atendidas</div><div className="num">{cur.clients}</div><Delta cur={cur.clients} prev={prev.clients} /></div>
          <div className="card flat"><div className="tiny muted">Clientes novas</div><div className="num">{cur.newClients}</div><Delta cur={cur.newClients} prev={prev.newClients} /></div>
          <div className="card flat"><div className="tiny muted">Taxa de retorno</div><div className="num">{Math.round(cur.returnRate)}%</div><Delta cur={cur.returnRate} prev={prev.returnRate} suffix=" p.p." /></div>
        </div>
      )}

      <div className="section-title"><h2 className="h3">Mês a mês</h2></div>
      <div className="card flat" style={{ padding: 12, overflowX: 'auto' }}>
        <table className="table">
          <thead><tr><th>Mês</th><th>Faturou</th><th>Lucro</th><th>Atend.</th><th>Novas</th><th>Retorno</th></tr></thead>
          <tbody>
            {[...g].reverse().map((m) => (
              <tr key={m.key}><td>{monthLabel(m.key).slice(0, 3)}</td><td>{money(m.income).replace(/,\d\d$/, '')}</td><td>{money(m.profit).replace(/,\d\d$/, '')}</td><td>{m.count}</td><td>{m.newClients}</td><td>{Math.round(m.returnRate)}%</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
