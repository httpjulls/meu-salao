import type { Appointment, Client, DB } from './types'
import { addDays, diffDays, fromISO, monthKey, shiftMonth, timeToMin, today } from '../lib/format'
import { feeValue, recipeCost } from '../lib/costs'

export const clientById = (db: DB, id?: string) => db.clients.find((c) => c.id === id)
export const serviceNames = (db: DB, ids: string[]) =>
  ids.map((id) => db.services.find((s) => s.id === id)?.name ?? '').filter(Boolean).join(' + ')
export const servicesTotal = (db: DB, ids: string[]) =>
  ids.reduce((s, id) => s + (db.services.find((x) => x.id === id)?.price ?? 0), 0)

export const apptsOn = (db: DB, date: string) =>
  db.appointments
    .filter((a) => a.date === date && a.status !== 'cancelado')
    .sort((a, b) => timeToMin(a.time) - timeToMin(b.time))

/** Pagamentos que contam como entrada (fiado só conta quando quitado). */
export const isIncome = (p: DB['payments'][number]) => p.method !== 'fiado' || !!p.paidAt
/** Dia em que o dinheiro entrou (um fiado quitado conta no dia em que foi pago). */
export const incomeDate = (p: DB['payments'][number]) => p.paidAt ?? p.date

export function monthSummary(db: DB, key: string) {
  // entradas contam no mês em que o dinheiro entrou; pendentes, no mês do atendimento
  const pays = db.payments.filter((p) => monthKey(isIncome(p) ? incomeDate(p) : p.date) === key)
  const income = pays.filter(isIncome).reduce((s, p) => s + p.amount, 0)
  const fees = pays.filter(isIncome).reduce((s, p) => s + feeValue(db.settings, p.amount, p.method, p.installments), 0)
  const pending = pays.filter((p) => !isIncome(p)).reduce((s, p) => s + p.amount, 0)
  const expenses = db.expenses.filter((e) => monthKey(e.date) === key)
  const out = expenses.reduce((s, e) => s + e.amount, 0)
  const proLabore = expenses.filter((e) => e.category === 'pro-labore').reduce((s, e) => s + e.amount, 0)
  const done = db.appointments.filter((a) => monthKey(a.date) === key && a.status === 'concluido' && a.kind === 'atendimento')
  const newClients = db.clients.filter((c) => monthKey(c.createdAt) === key).length
  const byMethod: Record<string, number> = {}
  pays.filter(isIncome).forEach((p) => (byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amount))

  // Serviços mais feitos e rendimento por hora
  const svcStats = new Map<string, { count: number; revenue: number; minutes: number; productCost: number }>()
  done.forEach((a) =>
    a.serviceIds.forEach((id) => {
      const s = db.services.find((x) => x.id === id)
      if (!s) return
      const st = svcStats.get(id) ?? { count: 0, revenue: 0, minutes: 0, productCost: 0 }
      st.count++
      st.revenue += s.price
      st.minutes += s.durationMin
      st.productCost += recipeCost(db, s)
      svcStats.set(id, st)
    }),
  )
  const services = [...svcStats.entries()]
    .map(([id, st]) => ({ id, name: db.services.find((s) => s.id === id)!.name, ...st, perHour: (st.revenue - st.productCost) / (st.minutes / 60) }))
    .sort((a, b) => b.perHour - a.perHour)

  const topByCount = [...services].sort((a, b) => b.count - a.count)
  return { income, fees, net: income - fees, pending, out, profit: income - fees - out, topByCount, proLabore, count: done.length, newClients, byMethod, services, payments: pays, expenses }
}

/** Entradas de um mês até um dia (para comparar com o mesmo período do mês anterior). */
export const incomeUntilDay = (db: DB, key: string, day: number) =>
  db.payments.filter((p) => isIncome(p) && monthKey(incomeDate(p)) === key && Number(incomeDate(p).slice(8)) <= day).reduce((s, p) => s + p.amount, 0)

export const forecastToday = (db: DB) =>
  apptsOn(db, today())
    .filter((a) => a.kind === 'atendimento' && a.status !== 'concluido' && a.status !== 'faltou')
    .reduce((s, a) => s + servicesTotal(db, a.serviceIds), 0)

export function nextAppointments(db: DB, limit = 3): Appointment[] {
  const t = today()
  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()
  return db.appointments
    .filter(
      (a) =>
        a.kind === 'atendimento' &&
        (a.status === 'agendado' || a.status === 'confirmado') &&
        (a.date > t || (a.date === t && timeToMin(a.time) + a.durationMin > nowMin)),
    )
    .sort((a, b) => (a.date === b.date ? timeToMin(a.time) - timeToMin(b.time) : a.date < b.date ? -1 : 1))
    .slice(0, limit)
}

export const lowStock = (db: DB) => db.products.filter((p) => p.qty <= p.min)
export const nearExpiry = (db: DB, days = 30) =>
  db.products.filter((p) => p.expiry && diffDays(p.expiry, today()) <= days)

export const pendingPayments = (db: DB) => db.payments.filter((p) => !isIncome(p))

export function clientStats(db: DB, c: Client) {
  const appts = db.appointments
    .filter((a) => a.clientId === c.id && a.status === 'concluido')
    .sort((a, b) => (a.date < b.date ? 1 : -1))
  const spent = db.payments.filter((p) => p.clientId === c.id && isIncome(p)).reduce((s, p) => s + p.amount, 0)
  const last = appts[0]
  const nextReturn = last && c.returnDays ? addDays(last.date, c.returnDays) : undefined
  return { appts, count: appts.length, spent, last, nextReturn }
}

/** Clientes cujo retorno já venceu ou vence nos próximos dias e que não têm horário marcado. */
export function returnsDue(db: DB, withinDays = 7) {
  const t = today()
  return db.clients
    .map((c) => ({ c, st: clientStats(db, c) }))
    .filter(({ c, st }) => {
      if (!st.nextReturn) return false
      const hasFuture = db.appointments.some((a) => a.clientId === c.id && a.date >= t && (a.status === 'agendado' || a.status === 'confirmado'))
      return !hasFuture && diffDays(st.nextReturn, t) <= withinDays
    })
}

export const birthdaysToday = (db: DB) => db.clients.filter((c) => c.birthday === today().slice(5))

const apptValue = (db: DB, a: Appointment) => servicesTotal(db, a.serviceIds)

/** Caixa previsto: o que a agenda ainda deve trazer entre duas datas (inclusive). */
export function forecast(db: DB, from: string, to: string, onlyConfirmed = false) {
  const list = db.appointments.filter(
    (a) => a.kind === 'atendimento' && a.date >= from && a.date <= to && (onlyConfirmed ? a.status === 'confirmado' : a.status === 'agendado' || a.status === 'confirmado'),
  )
  return { count: list.length, value: list.reduce((s, a) => s + apptValue(db, a), 0) }
}

export const noShows = (db: DB, clientId?: string) =>
  db.appointments.filter((a) => a.clientId === clientId && a.status === 'faltou').length

/** Clientes sumidas: não voltam há mais de N dias e não têm horário marcado. */
export function lostClients(db: DB, days = 60) {
  const t = today()
  return db.clients
    .map((c) => ({ c, st: clientStats(db, c) }))
    .filter(({ c, st }) => {
      if (!st.last) return false
      const hasFuture = db.appointments.some((a) => a.clientId === c.id && a.date >= t && (a.status === 'agendado' || a.status === 'confirmado'))
      return !hasFuture && diffDays(t, st.last.date) > days
    })
    .sort((a, b) => (a.st.last!.date < b.st.last!.date ? -1 : 1))
}

/** Aniversários de hoje até daqui a N dias. */
export function birthdaysAhead(db: DB, days = 7) {
  const t = today()
  return db.clients
    .filter((c) => c.birthday)
    .map((c) => {
      const y = Number(t.slice(0, 4))
      let d = `${y}-${c.birthday}`
      if (d < t) d = `${y + 1}-${c.birthday}`
      return { c, date: d, inDays: diffDays(d, t) }
    })
    .filter((x) => x.inDays <= days)
    .sort((a, b) => a.inDays - b.inDays)
}

/** Cartão fidelidade: a cada N atendimentos, um mimo. */
export function loyalty(db: DB, c: Client) {
  const every = Math.max(1, db.settings.loyaltyEvery)
  const count = clientStats(db, c).count
  const earned = Math.floor(count / every)
  const available = Math.max(0, earned - (c.loyaltyRedeemed ?? 0))
  return { every, count, progress: count % every, available }
}

/** Indicações: quem esta cliente indicou. */
export const referralsOf = (db: DB, clientId: string) => db.clients.filter((c) => c.referredBy === clientId)

/** Ocupação por dia da semana e faixa de horário nas últimas N semanas. */
export function occupancy(db: DB, weeks = 8) {
  const t = today()
  const from = addDays(t, -weeks * 7)
  const OPEN = 9, CLOSE = 19
  const byDay = Array.from({ length: 7 }, () => 0)
  const byHour = Array.from({ length: CLOSE - OPEN }, () => 0)
  db.appointments
    .filter((a) => a.kind === 'atendimento' && a.date >= from && a.date < t && a.status === 'concluido')
    .forEach((a) => {
      byDay[fromISO(a.date).getDay()] += a.durationMin / 60
      let m = timeToMin(a.time)
      const end = m + a.durationMin
      while (m < end) {
        const h = Math.floor(m / 60) - OPEN
        if (h >= 0 && h < byHour.length) byHour[h] += Math.min(60 - (m % 60), end - m) / 60
        m += 60 - (m % 60)
      }
    })
  const dayCap = weeks * (CLOSE - OPEN)
  const hourCap = weeks * 6 // 6 dias de trabalho por semana
  return {
    days: byDay.map((h, i) => ({ day: i, hours: h, pct: Math.min(100, (h / dayCap) * 100) })),
    hours: byHour.map((h, i) => ({ hour: OPEN + i, pct: Math.min(100, (h / hourCap) * 100) })),
  }
}

/** Agenda inteligente: quem já precisa voltar e cabe neste horário livre. */
export function suggestionsForSlot(db: DB, minutes: number) {
  return returnsDue(db, 10)
    .map(({ c, st }) => {
      const ids = st.last?.serviceIds ?? []
      const dur = ids.reduce((s, id) => s + (db.services.find((x) => x.id === id)?.durationMin ?? 0), 0)
      return { c, serviceIds: ids, dur, nextReturn: st.nextReturn! }
    })
    .filter((x) => x.dur > 0 && x.dur <= minutes)
    .sort((a, b) => (a.nextReturn < b.nextReturn ? -1 : 1))
}

/** Relatório de crescimento: últimos N meses. */
export function growth(db: DB, months = 6) {
  const cur = monthKey(today())
  return Array.from({ length: months }, (_, i) => {
    const key = shiftMonth(cur, i - months + 1)
    const s = monthSummary(db, key)
    const ids = new Set(db.appointments.filter((a) => monthKey(a.date) === key && a.status === 'concluido' && a.clientId).map((a) => a.clientId!))
    const before = new Set(db.appointments.filter((a) => monthKey(a.date) < key && a.status === 'concluido' && a.clientId).map((a) => a.clientId!))
    const returning = [...ids].filter((id) => before.has(id)).length
    return { key, income: s.income, profit: s.profit, count: s.count, clients: ids.size, newClients: ids.size - returning, returnRate: ids.size ? (returning / ids.size) * 100 : 0 }
  })
}

/** Faturamento do ano (para o limite do MEI). */
export const yearIncome = (db: DB, year = today().slice(0, 4)) =>
  db.payments.filter((p) => isIncome(p) && incomeDate(p).startsWith(year)).reduce((s, p) => s + p.amount, 0)
