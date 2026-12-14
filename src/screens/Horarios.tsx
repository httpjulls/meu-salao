import { useStore } from '../data/store'
import { occupancy } from '../data/selectors'
import { WEEKDAYS } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { BackHeader, Progress } from '../ui/components'

export default function Horarios() {
  const { db } = useStore()
  const { push } = useApp()
  const o = occupancy(db, 8)
  const workDays = o.days.filter((d) => d.day !== 0) // domingo costuma ser folga
  const weakDays = [...workDays].sort((a, b) => a.pct - b.pct).slice(0, 2)
  const weakHours = [...o.hours].sort((a, b) => a.pct - b.pct).slice(0, 2)

  return (
    <div className="screen">
      <BackHeader title="Horários vazios" />
      <div className="card coral">
        <b>Onde dá para crescer</b>
        <p className="small" style={{ marginTop: 6 }}>
          Nas últimas 8 semanas, os dias mais fracos foram <b>{weakDays.map((d) => WEEKDAYS[d.day]).join(' e ')}</b>, e os horários mais vazios, <b>{weakHours.map((h) => `${h.hour}h`).join(' e ')}</b>.
          Que tal uma promoção só para esses momentos?
        </p>
        <button className="btn primary sm" style={{ marginTop: 10 }} onClick={() => push({ name: 'campanhas' })}>Criar promoção</button>
      </div>

      <div className="section-title"><h2 className="h3">Ocupação por dia</h2></div>
      <div className="card flat">
        {workDays.map((d) => (
          <div key={d.day} style={{ padding: '8px 0' }}>
            <div className="row between small" style={{ marginBottom: 6 }}><span style={{ textTransform: 'capitalize' }}>{WEEKDAYS[d.day]}</span><b>{Math.round(d.pct)}%</b></div>
            <Progress value={d.pct} light tone={d.pct < 30 ? 'warn' : undefined} />
          </div>
        ))}
      </div>

      <div className="section-title"><h2 className="h3">Ocupação por horário</h2></div>
      <div className="heat">
        {o.hours.map((h) => (
          <div key={h.hour} className="heat-cell" style={{ background: `rgba(242, 24, 133, ${0.08 + (h.pct / 100) * 0.85})`, color: h.pct > 55 ? '#fff' : 'var(--ameixa)' }}>
            <b>{h.hour}h</b>
            <span className="tiny">{Math.round(h.pct)}%</span>
          </div>
        ))}
      </div>
      <p className="tiny muted" style={{ marginTop: 10 }}>Calculado com os atendimentos concluídos, considerando das 9h às 19h.</p>
    </div>
  )
}
