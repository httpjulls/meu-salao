import type { Appointment, Client, DB, Expense, PayMethod, Product, SterilizationLog, WaitEntry } from './types'
import type { RegisterDraft } from '../lib/glowBrain'
import { minToTime, today, uid } from '../lib/format'
import { serviceNames } from './selectors'

export function newClient(partial: Partial<Client> & { name: string }): Client {
  return {
    id: uid(),
    phone: '',
    preferences: '',
    notes: '',
    allergies: '',
    createdAt: today(),
    ...partial,
  }
}

/**
 * Baixa automática: desconta do estoque o que a ficha técnica de cada serviço consome.
 * A quantidade do produto é em embalagens, então 30 g de um pote de 500 g baixa 0,06.
 */
export function consumeStock(db: DB, serviceIds: string[]): DB {
  const use = new Map<string, number>()
  serviceIds.forEach((id) =>
    db.services.find((s) => s.id === id)?.recipe?.forEach((r) => use.set(r.productId, (use.get(r.productId) ?? 0) + r.amount)),
  )
  if (!use.size) return db
  return {
    ...db,
    products: db.products.map((p) => {
      const amount = use.get(p.id)
      if (!amount || !p.content) return p
      return { ...p, qty: Math.max(0, Math.round((p.qty - amount / p.content) * 1000) / 1000) }
    }),
  }
}

/** Produtos que cruzaram o mínimo por causa de uma baixa. */
export const crossedMin = (before: DB, after: DB) =>
  after.products.filter((p) => {
    const b = before.products.find((x) => x.id === p.id)
    return b && b.qty > b.min && p.qty <= p.min
  })

/** Registra atendimento concluído + pagamento (usado pela Glow e pela conta rápida). */
export function registerAttendance(db: DB, d: RegisterDraft): DB {
  let clients = db.clients
  let clientId = d.clientId
  if (!clientId) {
    const c = newClient({ name: d.clientName })
    clients = [...clients, c]
    clientId = c.id
  }
  const now = new Date()
  const duration = d.serviceIds.reduce((s, id) => s + (db.services.find((x) => x.id === id)?.durationMin ?? 0), 0) || 60
  const start = Math.max(0, now.getHours() * 60 + now.getMinutes() - duration)
  const appt: Appointment = {
    id: uid(),
    kind: 'atendimento',
    clientId,
    serviceIds: d.serviceIds,
    date: today(),
    time: minToTime(start - (start % 5)),
    durationMin: duration,
    status: 'concluido',
  }
  const dbWithClient = { ...db, clients }
  return consumeStock({
    ...dbWithClient,
    appointments: [...db.appointments, appt],
    payments: [
      ...db.payments,
      {
        id: uid(),
        date: today(),
        clientId,
        appointmentId: appt.id,
        description: serviceNames(dbWithClient, d.serviceIds) || 'Atendimento',
        amount: d.amount,
        method: d.method,
        paidAt: d.method === 'fiado' ? undefined : today(),
      },
    ],
  }, d.serviceIds)
}

/** Conclui um atendimento da agenda e lança o pagamento. */
export function completeAppointment(db: DB, apptId: string, amount: number, method: PayMethod, installments = 1, packageId?: string): DB {
  const a = db.appointments.find((x) => x.id === apptId)
  if (!a) return db
  const withStock = consumeStock(db, a.serviceIds)
  if (packageId) {
    // sessão de pacote: não gera pagamento, só desconta uma sessão
    return {
      ...withStock,
      appointments: withStock.appointments.map((x) => (x.id === apptId ? { ...x, status: 'concluido' } : x)),
      clients: withStock.clients.map((c) =>
        c.id === a.clientId ? { ...c, packages: (c.packages ?? []).map((p) => (p.id === packageId ? { ...p, used: p.used + 1 } : p)) } : c,
      ),
    }
  }
  db = withStock
  return {
    ...db,
    appointments: db.appointments.map((x) => (x.id === apptId ? { ...x, status: 'concluido' } : x)),
    payments: [
      ...db.payments,
      {
        id: uid(),
        date: a.date,
        clientId: a.clientId,
        appointmentId: a.id,
        description: serviceNames(db, a.serviceIds) || 'Atendimento',
        amount,
        method,
        installments,
        paidAt: method === 'fiado' ? undefined : today(),
      },
    ],
  }
}

export const setApptStatus = (db: DB, id: string, status: Appointment['status']): DB => ({
  ...db,
  appointments: db.appointments.map((a) => (a.id === id ? { ...a, status } : a)),
})

export const markConfirmationSent = (db: DB, id: string): DB => ({
  ...db,
  appointments: db.appointments.map((a) => (a.id === id ? { ...a, confirmationSent: true } : a)),
})

export const addAppointment = (db: DB, a: Omit<Appointment, 'id'>): DB => ({
  ...db,
  appointments: [...db.appointments, { ...a, id: uid() }],
})

export const markPaid = (db: DB, paymentId: string, method: PayMethod): DB => ({
  ...db,
  payments: db.payments.map((p) => (p.id === paymentId ? { ...p, method, paidAt: today() } : p)),
})

export const addExpense = (db: DB, e: Omit<Expense, 'id'>): DB => ({ ...db, expenses: [...db.expenses, { ...e, id: uid() }] })

export const upsertClient = (db: DB, c: Client): DB => ({
  ...db,
  clients: db.clients.some((x) => x.id === c.id) ? db.clients.map((x) => (x.id === c.id ? c : x)) : [...db.clients, c],
})

export const upsertProduct = (db: DB, p: Product): DB => ({
  ...db,
  products: db.products.some((x) => x.id === p.id) ? db.products.map((x) => (x.id === p.id ? p : x)) : [...db.products, p],
})

export const changeQty = (db: DB, id: string, delta: number): DB => ({
  ...db,
  products: db.products.map((p) => (p.id === id ? { ...p, qty: Math.max(0, p.qty + delta) } : p)),
})

export const addWait = (db: DB, w: Omit<WaitEntry, 'id' | 'createdAt'>): DB => ({
  ...db,
  waitlist: [...db.waitlist, { ...w, id: uid(), createdAt: today() }],
})
export const removeWait = (db: DB, id: string): DB => ({ ...db, waitlist: db.waitlist.filter((w) => w.id !== id) })

export const addSterilization = (db: DB, l: Omit<SterilizationLog, 'id'>): DB => ({
  ...db,
  sterilization: [{ ...l, id: uid() }, ...db.sterilization],
})

export const toggleChecklist = (db: DB, date: string, item: string): DB => {
  const cur = db.checklistDone[date] ?? []
  return { ...db, checklistDone: { ...db.checklistDone, [date]: cur.includes(item) ? cur.filter((i) => i !== item) : [...cur, item] } }
}

export const updateClient = (db: DB, id: string, fn: (c: Client) => Client): DB => ({
  ...db,
  clients: db.clients.map((c) => (c.id === id ? fn(c) : c)),
})

/** Registra uma compra: soma ao estoque, atualiza o último preço e guarda o histórico. */
export function registerPurchase(db: DB, items: { productId: string; qty: number; price: number }[], store: string, date = today()): DB {
  const total = items.reduce((s, i) => s + i.qty * i.price, 0)
  return {
    ...db,
    products: db.products.map((p) => {
      const it = items.find((i) => i.productId === p.id)
      if (!it) return p
      return { ...p, qty: p.qty + it.qty, price: it.price, prices: [...(p.prices ?? []), { date, price: it.price, store }] }
    }),
    expenses: total
      ? [...db.expenses, { id: uid(), date, description: `Compra de produtos${store ? ` • ${store}` : ''}`, amount: Math.round(total * 100) / 100, category: 'produtos' }]
      : db.expenses,
  }
}
