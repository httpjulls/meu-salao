import { CheckCircle2, Circle, ExternalLink } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { yearIncome } from '../data/selectors'
import { diffDays, MONTHS, money, pad, today } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { BackHeader, Progress, Sticker } from '../ui/components'

/** Próximo vencimento do DAS a partir de hoje. */
export function nextDas(day: number, paid: string[]) {
  const t = today()
  const [y, m] = t.split('-').map(Number)
  for (let i = 0; i < 3; i++) {
    const d = new Date(y, m - 1 + i, day)
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
    // o DAS vencido em um mês é referente ao mês anterior
    const ref = new Date(y, m - 2 + i, 1)
    const refKey = `${ref.getFullYear()}-${pad(ref.getMonth() + 1)}`
    if (!paid.includes(refKey)) return { date: `${key}-${pad(day)}`, refKey, inDays: diffDays(`${key}-${pad(day)}`, t) }
  }
  return undefined
}

export default function Mei() {
  const { db, update } = useStore()
  const { toast } = useApp()
  const st = db.settings
  const year = today().slice(0, 4)
  const income = yearIncome(db, year)
  const pct = st.meiLimit ? (income / st.meiLimit) * 100 : 0
  const monthsGone = Number(today().slice(5, 7))
  const projection = (income / monthsGone) * 12
  const next = nextDas(st.meiDasDay, st.meiPaidMonths)
  const toggle = (k: string) =>
    update((d) => ({ ...d, settings: { ...d.settings, meiPaidMonths: d.settings.meiPaidMonths.includes(k) ? d.settings.meiPaidMonths.filter((x) => x !== k) : [...d.settings.meiPaidMonths, k] } }))

  return (
    <div className="screen">
      <BackHeader title="MEI" />
      {next && (
        <div className={`card ${next.inDays <= 3 ? 'coral' : 'roxo'}`}>
          <div className="small muted" style={{ fontWeight: 600 }}>Próximo DAS (ref. {MONTHS[Number(next.refKey.slice(5)) - 1]})</div>
          <div className="num" style={{ fontSize: 26 }}>{money(st.meiDasValue)}</div>
          <div className="small" style={{ fontWeight: 600 }}>
            {next.inDays < 0 ? `Venceu há ${-next.inDays} dias. Pague o quanto antes para evitar multa.` : next.inDays === 0 ? 'Vence hoje!' : `Vence em ${next.inDays} dias (dia ${st.meiDasDay}).`}
          </div>
          <div className="row" style={{ marginTop: 12, gap: 8, flexWrap: 'wrap' }}>
            <button className="btn primary sm" onClick={() => { toggle(next.refKey); update((d) => ({ ...d, expenses: [...d.expenses, { id: `das-${next.refKey}`, date: today(), description: `DAS MEI (${next.refKey.split('-').reverse().join('/')})`, amount: st.meiDasValue, category: 'impostos' }] })); toast('DAS marcado como pago.') }}>Marquei como pago</button>
            <a className="btn outline sm" href="https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/pgmei.app/Identificacao" target="_blank" rel="noopener"><ExternalLink size={16} /> Gerar DAS</a>
          </div>
        </div>
      )}

      <div className="card row" style={{ marginTop: 12 }}>
        <Sticker src={pct >= 100 ? stickers.metaAlcancada : stickers.metaProgresso} size={76} tilt="l" />
        <div className="grow">
          <div className="row between"><b>Limite anual {year}</b><span className="small muted">{money(st.meiLimit)}</span></div>
          <div style={{ margin: '8px 0 6px' }}><Progress value={pct} light tone={pct >= 80 ? 'warn' : undefined} /></div>
          <div className="small muted">Faturado: {money(income)} ({Math.round(pct)}%)</div>
        </div>
      </div>
      <p className="small" style={{ marginTop: 10, fontWeight: 600, color: projection > st.meiLimit ? '#b04414' : 'var(--texto-2)' }}>
        {projection > st.meiLimit
          ? `No ritmo atual, o ano fecha em ${money(projection)}, acima do limite. Vale conversar com um contador sobre mudar para ME.`
          : `No ritmo atual, o ano fecha em cerca de ${money(projection)}. Dentro do limite.`}
      </p>

      <div className="section-title"><h2 className="h3">DAS de {year}</h2></div>
      <div className="card flat" style={{ padding: 8 }}>
        {MONTHS.map((m, i) => {
          const k = `${year}-${pad(i + 1)}`
          const paid = st.meiPaidMonths.includes(k)
          return (
            <button key={k} className="kv" style={{ width: '100%', padding: '10px 8px' }} onClick={() => toggle(k)} aria-pressed={paid}>
              <span style={{ textTransform: 'capitalize' }}>{m}</span>
              {paid ? <span className="badge ok"><CheckCircle2 size={12} /> Pago</span> : <span className="badge cinza"><Circle size={12} /> Em aberto</span>}
            </button>
          )
        })}
      </div>
      <p className="tiny muted" style={{ marginTop: 10 }}>Valores e limite ajustáveis em Mais › Ajustes. O DAS de cada mês vence no dia {st.meiDasDay} do mês seguinte.</p>
    </div>
  )
}
