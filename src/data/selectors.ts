import type { Appointment, Client, DB } from './types'
import { addDays, diffDays, monthKey, timeToMin, today } from '../lib/format'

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
  const pending = pays.filter((p) => !isIncome(p)).reduce((s, p) => s + p.amount, 0)
  const expenses = db.expenses.filter((e) => monthKey(e.date) === key)
  const out = expenses.reduce((s, e) => s + e.amount, 0)
  const proLabore = expenses.filter((e) => e.category === 'pro-labore').reduce((s, e) => s + e.amount, 0)
  const done = db.appointments.filter((a) => monthKey(a.date) === key && a.status === 'concluido' && a.kind === 'atendimento')
  const newClients = db.clients.filter((c) => monthKey(c.createdAt) === key).length
  const byMethod: Record<string, number> = {}
  pays.filter(isIncome).forEach((p) => (byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amount))

  // Serviços mais feitos e rendimento por hora
  const svcStats = new Map<string, { count: number; revenue: number; minutes: number }>()
  done.forEach((a) =>
    a.serviceIds.forEach((id) => {
      const s = db.services.find((x) => x.id === id)
      if (!s) return
      const st = svcStats.get(id) ?? { count: 0, revenue: 0, minutes: 0 }
      st.count++
      st.revenue += s.price
      st.minutes += s.durationMin
      svcStats.set(id, st)
    }),
  )
  const services = [...svcStats.entries()]
    .map(([id, st]) => ({ id, name: db.services.find((s) => s.id === id)!.name, ...st, perHour: st.revenue / (st.minutes / 60) }))
    .sort((a, b) => b.perHour - a.perHour)

  return { income, pending, out, profit: income - out, proLabore, count: done.length, newClients, byMethod, services, payments: pays, expenses }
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
