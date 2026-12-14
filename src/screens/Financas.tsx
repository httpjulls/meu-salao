import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, BarChart3, CalendarDays, ChevronLeft, ChevronRight, CreditCard, Landmark, MessageCircle, Plus, Wallet } from 'lucide-react'
import { stickers } from '../assets'
import { useStore } from '../data/store'
import { addExpense, markPaid } from '../data/actions'
import { clientById, forecast, incomeDate, incomeUntilDay, isIncome, monthSummary, pendingPayments } from '../data/selectors'
import type { ExpenseCategory, PayMethod } from '../data/types'
import { addDays, fromISO, METHOD_LABEL, money, monthKey, monthLabel, shiftMonth, today, whatsappLink } from '../lib/format'
import { msg } from '../lib/messages'
import { useApp } from '../ui/AppContext'
import { BackHeader, ChipGroup, Field, Progress, Sheet, Sticker } from '../ui/components'

const EXP_LABEL: Record<ExpenseCategory, string> = {
  produtos: 'Produtos',
  aluguel: 'Aluguel',
  contas: 'Contas',
  'pro-labore': 'Meu salário',
  impostos: 'Impostos (DAS)',
  outros: 'Outros',
}

function Sparkline({ values }: { values: number[] }) {
  const w = 130, h = 56
  const max = Math.max(1, ...values)
  const pts = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * w, h - 4 - (v / max) * (h - 10)])
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <defs>
        <linearGradient id="sg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#F21885" stopOpacity=".35" /><stop offset="1" stopColor="#F21885" stopOpacity="0" /></linearGradient>
      </defs>
      {pts.length > 1 && <path d={`${d} L${w},${h} L0,${h} Z`} fill="url(#sg)" />}
      <path d={d} fill="none" stroke="#F21885" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function Financas() {
  const { db, update } = useStore()
  const { toast, push } = useApp()
  const [key, setKey] = useState(monthKey(today()))
  const [view, setView] = useState<'entradas' | 'saidas'>('entradas')
  const [adding, setAdding] = useState(false)
  const [settling, setSettling] = useState<string | null>(null)
  const s = monthSummary(db, key)
  const goal = db.settings.monthlyGoal
  const pct = goal ? (s.income / goal) * 100 : 0
  const isCurrent = key === monthKey(today())
  const pend = pendingPayments(db)
  const t = today()
  const dow = (new Date().getDay() + 6) % 7
  const weekEnd = addDays(t, 6 - dow)
  const monthEnd = `${key}-${String(new Date(Number(key.slice(0, 4)), Number(key.slice(5)), 0).getDate()).padStart(2, '0')}`
  const fWeek = forecast(db, t, weekEnd)
  const fMonth = forecast(db, t, monthEnd)
  const fConfirmed = forecast(db, t, monthEnd, true)
  // entradas vs. o mesmo período do mês anterior (no mês atual, até hoje)
  const cmpDay = isCurrent ? Number(today().slice(8)) : 31
  const prevIncome = incomeUntilDay(db, shiftMonth(key, -1), cmpDay)
  const growth = prevIncome ? Math.round(((s.income - prevIncome) / prevIncome) * 100) : 0

  // faturamento acumulado por dia
  const days = new Date(Number(key.slice(0, 4)), Number(key.slice(5)), 0).getDate()
  const lastDay = isCurrent ? Number(today().slice(8)) : days
  const daily = Array.from({ length: lastDay }, (_, i) =>
    s.payments.filter((p) => isIncome(p) && Number(incomeDate(p).slice(8)) === i + 1).reduce((a, p) => a + p.amount, 0),
  )
  const series = daily.map((_, i) => daily.slice(0, i + 1).reduce((a, v) => a + v, 0))
  const maxPerHour = Math.max(1, ...s.services.map((x) => x.perHour))
  const remaining = Math.max(0, goal - s.income)
  const avgTicket = s.count ? s.income / s.count : 0

  return (
    <div className="screen">
      <BackHeader title="Finanças" />
      <div className="month-nav">
        <button className="icon-btn ghost" aria-label="Mês anterior" onClick={() => setKey(shiftMonth(key, -1))}><ChevronLeft size={22} /></button>
        <span className="h3">{monthLabel(key)}</span>
        <button className="icon-btn ghost" aria-label="Próximo mês" disabled={isCurrent} style={isCurrent ? { opacity: 0.3 } : undefined} onClick={() => setKey(shiftMonth(key, 1))}><ChevronRight size={22} /></button>
      </div>

      <div className="card" style={{ background: 'linear-gradient(135deg,#fff 0%,#fbeaff 100%)' }}>
        <div className="row between top">
          <div>
            <div className="small muted" style={{ fontWeight: 600 }}>Lucro líquido</div>
            <div className="num" style={{ fontSize: 30, margin: '4px 0 6px' }}>{money(s.profit)}</div>
            {growth !== 0 && <span className={`chip-up ${growth < 0 ? 'chip-down' : ''}`}>{growth > 0 ? '+' : ''}{growth}% de entradas vs. {monthLabel(shiftMonth(key, -1)).slice(0, 3).toLowerCase()}</span>}
          </div>
          {s.profit > 0 ? <Sticker src={stickers.lucroNoCaixa} size={92} tilt="r" /> : <Sparkline values={series} />}
        </div>
        {s.profit > 0 && <div style={{ marginTop: 8 }}><Sparkline values={series} /></div>}
      </div>

      <div className="grid3" style={{ marginTop: 12 }}>
        <div className="card flat" style={{ padding: 12, background: 'var(--verde-claro)', border: 0 }}>
          <ArrowDownLeft size={18} color="var(--verde)" />
          <div className="tiny muted" style={{ marginTop: 6 }}>Entradas</div>
          <div className="num nowrap" style={{ fontSize: 14 }}>{money(s.income)}</div>
        </div>
        <div className="card flat" style={{ padding: 12, background: 'var(--coral-claro)', border: 0 }}>
          <ArrowUpRight size={18} color="var(--coral)" />
          <div className="tiny muted" style={{ marginTop: 6 }}>Saídas</div>
          <div className="num nowrap" style={{ fontSize: 14 }}>{money(s.out)}</div>
        </div>
        <div className="card flat" style={{ padding: 12, background: 'var(--roxo-claro)', border: 0 }}>
          <CalendarDays size={18} color="var(--roxo)" />
          <div className="tiny muted" style={{ marginTop: 6 }}>Atendimentos</div>
          <div className="num" style={{ fontSize: 14 }}>{s.count}</div>
        </div>
      </div>

      <div className="card flat" style={{ marginTop: 12, padding: 14 }}>
        <div className="row" style={{ marginBottom: 4 }}><CreditCard size={18} color="var(--roxo)" /><b>Taxas da maquininha</b></div>
        <div className="kv"><span className="muted">Recebido (bruto)</span><b>{money(s.income)}</b></div>
        <div className="kv"><span className="muted">Taxas</span><b style={{ color: '#a43b13' }}>−{money(s.fees)}</b></div>
        <div className="kv"><span className="muted">Caiu na conta</span><b>{money(s.net)}</b></div>
      </div>

      {isCurrent && (
        <div className="card roxo" style={{ marginTop: 12 }}>
          <div className="row" style={{ marginBottom: 6 }}><Wallet size={18} color="var(--roxo)" /><b>Caixa previsto pela agenda</b></div>
          <div className="grid2">
            <div><div className="tiny muted">Até domingo</div><div className="num" style={{ fontSize: 20 }}>{money(fWeek.value)}</div><div className="tiny muted">{fWeek.count} atendimentos</div></div>
            <div><div className="tiny muted">Até o fim do mês</div><div className="num" style={{ fontSize: 20 }}>{money(fMonth.value)}</div><div className="tiny muted">{money(fConfirmed.value)} já confirmados</div></div>
          </div>
          {goal > 0 && s.income < goal && (
            <p className="small" style={{ marginTop: 8, fontWeight: 600 }}>
              {s.income + fMonth.value >= goal ? 'Com a agenda de hoje, você chega na meta!' : `Com a agenda atual, faltariam ${money(goal - s.income - fMonth.value)} para a meta.`}
            </p>
          )}
        </div>
      )}

      <div className="card row" style={{ marginTop: 12 }}>
        <Sticker src={pct >= 100 ? stickers.metaAlcancada : stickers.metaProgresso} size={76} tilt="l" />
        <div className="grow">
          <div className="row between"><b>Meta do mês</b><span className="small muted">{money(goal)}</span></div>
          <div style={{ margin: '8px 0 6px' }}><Progress value={pct} light /></div>
          <div className="small muted">
            {pct >= 100
              ? 'Você bateu sua meta do mês!'
              : `Faltam ${money(remaining)}${avgTicket ? `, cerca de ${Math.ceil(remaining / avgTicket)} atendimentos` : ''}.`}
          </div>
        </div>
      </div>

      <div className="section-title"><h2 className="h2">Resumo do mês</h2></div>
      <div className="card flat" style={{ padding: 14 }}>
        <div className="kv"><span className="muted">Clientes novas</span><b>{s.newClients}</b></div>
        <div className="kv"><span className="muted">Ticket médio</span><b>{money(avgTicket)}</b></div>
        {s.topByCount.slice(0, 3).map((x, i) => (
          <div className="kv" key={x.id}><span className="muted">{i === 0 ? 'Mais feito' : `${i + 1}º mais feito`}</span><b>{x.name} ({x.count}×)</b></div>
        ))}
      </div>
      <div className="grid2" style={{ marginTop: 12 }}>
        <button className="card tap row" style={{ padding: 12 }} onClick={() => push({ name: 'crescimento' })}><div className="list-ico lima"><BarChart3 size={20} /></div><b className="small">Relatório de crescimento</b></button>
        <button className="card tap row" style={{ padding: 12 }} onClick={() => push({ name: 'mei' })}><div className="list-ico roxo"><Landmark size={20} /></div><b className="small">MEI e DAS</b></button>
      </div>

      {s.services.length > 0 && (
        <>
          <div className="section-title"><h2 className="h2">Lucro por hora</h2></div>
          <p className="small muted" style={{ marginTop: -6, marginBottom: 10 }}>Quanto cada serviço rende por hora, já descontando o produto usado. Responde: o que compensa?</p>
          <div className="stack" style={{ gap: 10 }}>
            {s.services.slice(0, 5).map((x, i) => (
              <div className="card flat" key={x.id} style={{ padding: 12 }}>
                <div className="row between" style={{ marginBottom: 8 }}>
                  <b>{x.name}</b>
                  <span className="num" style={{ fontSize: 15 }}>{money(x.perHour).replace(',00', '')}/h</span>
                </div>
                <Progress value={(x.perHour / maxPerHour) * 100} light tone={i > 2 ? 'warn' : undefined} />
                <div className="tiny muted" style={{ marginTop: 6 }}>{x.count}× • {money(x.revenue)} • produtos {money(x.productCost)}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {pend.length > 0 && (
        <>
          <div className="section-title"><h2 className="h2">Fiado e pendentes</h2><span className="small muted">{money(pend.reduce((a, p) => a + p.amount, 0))}</span></div>
          {pend.map((p) => {
            const c = clientById(db, p.clientId)
            return (
              <div className="list-item" key={p.id}>
                <div className="grow">
                  <div style={{ fontWeight: 700 }}>{c?.name ?? 'Cliente'}</div>
                  <div className="small muted">{p.description} • {fromISO(p.date).toLocaleDateString('pt-BR')}</div>
                </div>
                <div className="col" style={{ alignItems: 'flex-end', gap: 6 }}>
                  <b className="num" style={{ fontSize: 15 }}>{money(p.amount)}</b>
                  <div className="row" style={{ gap: 6 }}>
                    {c?.phone && (
                      <a className="badge ok" href={whatsappLink(c.phone, msg.cobranca(c.name, p.amount, p.description.toLowerCase()))} target="_blank" rel="noopener"><MessageCircle size={12} /> Lembrar</a>
                    )}
                    <button className="badge wait" onClick={() => setSettling(p.id)}>Recebi</button>
                  </div>
                </div>
              </div>
            )
          })}
        </>
      )}

      <div className="section-title"><h2 className="h2">Quem pagou o quê</h2></div>
      <ChipGroup value={view} onChange={setView} options={[{ value: 'entradas', label: 'Entradas' }, { value: 'saidas', label: 'Saídas' }]} />

      {view === 'entradas' ? (
        <div style={{ marginTop: 12 }}>
          <div className="card flat" style={{ marginBottom: 12, padding: 12 }}>
            {(['pix', 'credito', 'debito', 'dinheiro'] as PayMethod[]).map((m) => (
              <div className="kv" key={m}><span className="muted">{METHOD_LABEL[m]}</span><b>{money(s.byMethod[m] ?? 0)}</b></div>
            ))}
          </div>
          {[...s.payments].sort((a, b) => (incomeDate(a) < incomeDate(b) ? 1 : -1)).slice(0, 30).map((p) => (
            <div className="list-item" key={p.id}>
              <div className="grow">
                <div style={{ fontWeight: 700 }} className="ellipsis">{clientById(db, p.clientId)?.name ?? 'Cliente'}</div>
                <div className="small muted ellipsis">{p.description} • {fromISO(incomeDate(p)).getDate()}/{key.slice(5)}</div>
              </div>
              <div className="col" style={{ alignItems: 'flex-end', gap: 2 }}>
                <b className="num" style={{ fontSize: 15 }}>{money(p.amount)}</b>
                <span className={`badge ${isIncome(p) ? 'cinza' : 'warn'}`}>{METHOD_LABEL[p.method]}{p.method === 'fiado' && p.paidAt ? ' • pago' : ''}</span>
              </div>
            </div>
          ))}
          {!s.payments.length && <p className="muted center" style={{ padding: 16 }}>Nenhuma entrada neste mês.</p>}
        </div>
      ) : (
        <div style={{ marginTop: 12 }}>
          {s.proLabore > 0 && (
            <div className="card lima-claro row" style={{ marginBottom: 12, padding: 12 }}>
              <Sticker src={stickers.donaDoNegocio} size={100} tilt="l" />
              <div><div className="small muted">Meu salário no mês</div><div className="num" style={{ fontSize: 20 }}>{money(s.proLabore)}</div></div>
            </div>
          )}
          {[...s.expenses].sort((a, b) => (a.date < b.date ? 1 : -1)).map((e) => (
            <div className="list-item" key={e.id}>
              <div className="grow">
                <div style={{ fontWeight: 700 }}>{e.description}</div>
                <div className="small muted">{EXP_LABEL[e.category]} • {fromISO(e.date).getDate()}/{key.slice(5)}</div>
              </div>
              <b className="num" style={{ fontSize: 15, color: '#a43b13' }}>−{money(e.amount)}</b>
            </div>
          ))}
          {!s.expenses.length && <p className="muted center" style={{ padding: 16 }}>Nenhuma saída neste mês.</p>}
          <button className="btn soft block" style={{ marginTop: 12 }} onClick={() => setAdding(true)}><Plus size={18} /> Adicionar saída</button>
        </div>
      )}

      <ExpenseSheet open={adding} onClose={() => setAdding(false)} onSave={(e) => { update((d) => addExpense(d, e)); toast(e.category === 'pro-labore' ? 'Seu salário foi registrado.' : 'Saída registrada.', e.category === 'pro-labore' ? stickers.donaDoNegocio : undefined) }} />
      <Sheet open={!!settling} onClose={() => setSettling(null)} title="Como ela pagou?">
        <div className="stack">
          {(['pix', 'dinheiro', 'debito', 'credito'] as PayMethod[]).map((m) => (
            <button key={m} className="btn outline block" onClick={() => { update((d) => markPaid(d, settling!, m)); setSettling(null); toast('Pagamento recebido!', stickers.lucroNoCaixa) }}>{METHOD_LABEL[m]}</button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}

function ExpenseSheet({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (e: { date: string; description: string; amount: number; category: ExpenseCategory }) => void }) {
  const [cat, setCat] = useState<ExpenseCategory>('produtos')
  const [desc, setDesc] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today())
  const v = Number(amount.replace(',', '.'))
  return (
    <Sheet open={open} onClose={onClose} title="Nova saída">
      <div className="stack-lg">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(EXP_LABEL) as ExpenseCategory[]).map((k) => (
            <button key={k} className={`chip ${cat === k ? 'on' : ''}`} onClick={() => { setCat(k); if (k === 'pro-labore') setDesc('Meu salário') }}>{EXP_LABEL[k]}</button>
          ))}
        </div>
        <Field label="Descrição"><input className="input" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ex.: compra de esmaltes" /></Field>
        <div className="grid2">
          <Field label="Valor"><input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Field>
          <Field label="Data"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        <button className="btn primary block" disabled={!desc.trim() || !v} onClick={() => { onSave({ date, description: desc.trim(), amount: v, category: cat }); setDesc(''); setAmount(''); onClose() }}>Salvar</button>
      </div>
    </Sheet>
  )
}
