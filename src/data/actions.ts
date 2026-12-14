import type { Appointment, Client, DB, Expense, PayMethod, Product } from './types'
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
  return {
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
  }
}

/** Conclui um atendimento da agenda e lança o pagamento. */
export function completeAppointment(db: DB, apptId: string, amount: number, method: PayMethod): DB {
  const a = db.appointments.find((x) => x.id === apptId)
  if (!a) return db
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
