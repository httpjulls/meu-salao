import { ArrowRight, ArrowUpRight, Bell, Boxes, CalendarDays, Cake, ClipboardCheck, Landmark, PiggyBank, Users } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { apptsOn, incomeUntilDay, birthdaysToday, clientById, forecastToday, lowStock, monthSummary, nextAppointments, pendingPayments, returnsDue, serviceNames } from '../data/selectors'
import { addDays, cap, firstName, longDate, money, monthKey, shiftMonth, today } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { nextDas } from './Mei'
import { Avatar, Glow, Progress, Sticker } from '../ui/components'

export default function Home() {
  const { db } = useStore()
  const { setTab, push, askGlow } = useApp()
  const t = today()
  const key = monthKey(t)
  const s = monthSummary(db, key)
  // compara com o mesmo período do mês anterior
  const prevSamePeriod = incomeUntilDay(db, shiftMonth(key, -1), Number(t.slice(8)))
  const growth = prevSamePeriod ? Math.round(((s.income - prevSamePeriod) / prevSamePeriod) * 100) : 0
  const goal = db.settings.monthlyGoal
  const pct = goal ? (s.income / goal) * 100 : 0
  const todayCount = apptsOn(db, t).filter((a) => a.kind === 'atendimento').length
  const next = nextAppointments(db, 2)
  const low = lowStock(db)
  const pend = pendingPayments(db)
  const returns = returnsDue(db)
  const bdays = birthdaysToday(db)
  const das = nextDas(db.settings.meiDasDay, db.settings.meiPaidMonths)
  const checklistLeft = db.settings.checklistOpen.filter((i) => !(db.checklistDone[t] ?? []).includes(i)).length
  const name = db.settings.ownerName ? firstName(db.settings.ownerName) : 'poderosa'
  const hasAlerts = low.length > 0 || pend.length > 0 || returns.length > 0

  return (
    <div className="screen">
      <div className="topbar">
        <span className="brand" style={{ fontSize: 22 }}>meu salão ✦</span>
        <button className="icon-btn" aria-label="Alertas" onClick={() => askGlow('O que está acabando?')}>
          <Bell size={20} />
          {hasAlerts && <span className="dot" />}
        </button>
      </div>

      <div className="row between top">
        <div className="col">
          <span className="overline">{longDate(t)}</span>
          <h1 className="h1">Oi, {name}!</h1>
          <p className="muted">Pronta para transformar o dia?</p>
        </div>
        <button onClick={() => setTab('glow')} aria-label="Falar com a Glow">
          <Glow mood={pct >= 100 ? 'feliz' : low.length ? 'surpresa' : 'feliz'} size={78} float />
        </button>
      </div>

      <button className="hero card tap" style={{ marginTop: 18, border: 0 }} onClick={() => push({ name: 'financas' })}>
        <div className="row between top">
          <div>
            <div className="small" style={{ opacity: 0.9 }}>Você faturou este mês</div>
            <div className="big">{money(s.income)}</div>
            {growth !== 0 && (
              <span className={`chip-up ${growth < 0 ? 'chip-down' : ''}`}>
                <ArrowUpRight size={14} style={growth < 0 ? { transform: 'rotate(90deg)' } : undefined} />
                {growth > 0 ? '+' : ''}{growth}% vs. mês passado
              </span>
            )}
          </div>
          <Sticker src={pct >= 100 ? stickers.metaAlcancada : stickers.metaProgresso} size={84} tilt="r" />
        </div>
        <div style={{ marginTop: 16 }}>
          <Progress value={pct} />
          <div className="small" style={{ marginTop: 8, fontWeight: 600 }}>
            {pct >= 100 ? 'Você bateu sua meta do mês!' : `${Math.round(pct)}% da sua meta mensal (${money(goal)})`}
          </div>
        </div>
      </button>

      <div className="grid2" style={{ marginTop: 12 }}>
        <button className="card rosa tap" onClick={() => setTab('agenda')}>
          <div className="row between">
            <CalendarDays size={22} color="var(--rosa)" />
            <span className="num" style={{ fontSize: 26, color: 'var(--rosa-escuro)' }}>{todayCount}</span>
          </div>
          <div className="h3" style={{ marginTop: 10 }}>Atendimentos</div>
          <div className="small muted">{todayCount >= 4 ? 'Seu dia está cheio!' : todayCount ? 'Hoje na agenda' : 'Dia livre hoje'}</div>
        </button>
        <button className="card lima tap" onClick={() => setTab('agenda')}>
          <PiggyBank size={22} color="var(--ameixa)" />
          <div className="num" style={{ fontSize: 22, marginTop: 10 }}>{money(forecastToday(db))}</div>
          <div className="small" style={{ color: '#4a3b55' }}>Previsto para hoje</div>
        </button>
      </div>

      <div className="section-title">
        <h2 className="h2">Vem aí…</h2>
        <button className="link" onClick={() => setTab('agenda')}>Ver agenda</button>
      </div>
      {next.length ? (
        <div>
          {next.map((a) => {
            const c = clientById(db, a.clientId)
            return (
              <button key={a.id} className="list-item" onClick={() => c && push({ name: 'cliente', id: c.id })}>
                <Avatar name={c?.name ?? '?'} />
                <div className="grow">
                  <div style={{ fontWeight: 700 }}>{c?.name}</div>
                  <div className="small muted ellipsis">{serviceNames(db, a.serviceIds)}</div>
                </div>
                <div className="col" style={{ alignItems: 'flex-end' }}>
                  <span className="time-pill">{a.time}</span>
                  {a.date !== t && <span className="tiny muted">{a.date === addDays(t, 1) ? 'amanhã' : a.date.split('-').reverse().slice(0, 2).join('/')}</span>}
                </div>
              </button>
            )
          })}
        </div>
      ) : (
        <div className="card empty">
          <Sticker src={stickers.agendaEmDia} size={120} />
          <p className="muted">Nada marcado por enquanto.</p>
        </div>
      )}

      <div className="stack" style={{ marginTop: 16 }}>
        {low.length > 0 && (
          <button className="card coral tap row" onClick={() => push({ name: 'estoque' })}>
            <div className="grow">
              <div className="h3" style={{ color: '#7a2c0c' }}>Hora de repor!</div>
              <div className="small" style={{ margin: '4px 0 8px' }}>
                {low.length} {low.length === 1 ? 'produto está acabando' : 'produtos estão acabando'}.
              </div>
              <span className="small" style={{ fontWeight: 700 }}>Conferir estoque <ArrowRight size={14} style={{ verticalAlign: -2 }} /></span>
            </div>
            <Sticker src={stickers.horaDeRepor} size={92} tilt="r" />
          </button>
        )}
        {returns.length > 0 && (
          <button className="card roxo tap row" onClick={() => setTab('clientes')}>
            <div className="grow">
              <div className="h3" style={{ color: 'var(--roxo-escuro)' }}>Hora do retorno</div>
              <div className="small" style={{ margin: '4px 0 0' }}>
                {returns.slice(0, 2).map(({ c }) => firstName(c.name)).join(' e ')}
                {returns.length > 2 ? ` e mais ${returns.length - 2}` : ''} já {returns.length === 1 ? 'pode' : 'podem'} voltar.
              </div>
            </div>
            <Sticker src={stickers.horaDoRetorno} size={96} tilt="l" />
          </button>
        )}
        {pend.length > 0 && (
          <button className="list-item" onClick={() => push({ name: 'financas' })}>
            <div className="list-ico coral"><Users size={20} /></div>
            <div className="grow">
              <div style={{ fontWeight: 700 }}>Pagamentos pendentes</div>
              <div className="small muted">{money(pend.reduce((a, p) => a + p.amount, 0))} em aberto</div>
            </div>
            <ArrowRight size={18} color="var(--texto-3)" />
          </button>
        )}
        {das && das.inDays <= 5 && (
          <button className="list-item" onClick={() => push({ name: 'mei' })}>
            <div className="list-ico roxo"><Landmark size={20} /></div>
            <div className="grow">
              <div style={{ fontWeight: 700 }}>{das.inDays < 0 ? 'DAS do MEI atrasado' : das.inDays === 0 ? 'DAS do MEI vence hoje' : `DAS do MEI vence em ${das.inDays} ${das.inDays === 1 ? 'dia' : 'dias'}`}</div>
              <div className="small muted">{money(db.settings.meiDasValue)}</div>
            </div>
            <ArrowRight size={18} color="var(--texto-3)" />
          </button>
        )}
        {checklistLeft > 0 && (
          <button className="list-item" onClick={() => push({ name: 'checklist' })}>
            <div className="list-ico rosa"><ClipboardCheck size={20} /></div>
            <div className="grow">
              <div style={{ fontWeight: 700 }}>Checklist de abertura</div>
              <div className="small muted">{checklistLeft} {checklistLeft === 1 ? 'item' : 'itens'} para hoje</div>
            </div>
            <ArrowRight size={18} color="var(--texto-3)" />
          </button>
        )}
        {bdays.map((c) => (
          <button key={c.id} className="list-item" onClick={() => push({ name: 'cliente', id: c.id })}>
            <div className="list-ico rosa"><Cake size={20} /></div>
            <div className="grow">
              <div style={{ fontWeight: 700 }}>Aniversário de {firstName(c.name)} 🎉</div>
              <div className="small muted">Mande uma mensagem com carinho</div>
            </div>
            <ArrowRight size={18} color="var(--texto-3)" />
          </button>
        ))}
      </div>

      <div className="section-title"><h2 className="h2">Atalhos</h2></div>
      <div className="grid2">
        {[
          { label: 'Agenda', icon: CalendarDays, tone: 'rosa', on: () => setTab('agenda') },
          { label: 'Clientes', icon: Users, tone: 'roxo', on: () => setTab('clientes') },
          { label: 'Estoque', icon: Boxes, tone: 'coral', on: () => push({ name: 'estoque' }) },
          { label: 'Finanças', icon: PiggyBank, tone: 'lima', on: () => push({ name: 'financas' }) },
        ].map(({ label, icon: Icon, tone, on }) => (
          <button key={label} className="card tap row" onClick={on} style={{ padding: 14 }}>
            <div className={`list-ico ${tone}`}><Icon size={22} /></div>
            <span style={{ fontWeight: 700 }}>{label}</span>
          </button>
        ))}
      </div>

      <button className="card tap row" style={{ marginTop: 16 }} onClick={() => setTab('glow')}>
        <Glow mood="feliz" size={52} />
        <div className="grow">
          <div style={{ fontWeight: 700 }}>Registre em uma frase</div>
          <div className="small muted">“Atendi Camila, pagou 35 no Pix e fez manicure”</div>
        </div>
        <ArrowRight size={18} color="var(--roxo)" />
      </button>
      <p className="tiny muted center" style={{ marginTop: 20 }}>{cap(db.settings.salonName || 'Meu Salão')} • Beleza que organiza e cresce.</p>
    </div>
  )
}
