import type { Appointment, DB, Expense, Payment, PayMethod } from './types'
import { addDays, monthKey, today } from '../lib/format'

/** Dados de exemplo para a primeira abertura do app. Datas são relativas a hoje. */
/** Banco vazio para começar do zero: mantém a tabela de serviços e os ajustes. */
export function emptyDB(base: DB): DB {
  return { ...base, clients: [], appointments: [], payments: [], expenses: [], products: [] }
}

export function makeSeed(ownerName = '', salonName = ''): DB {
  const t = today()
  const services = [
    { id: 's-col', name: 'Coloração', price: 180, durationMin: 120, category: 'cabelo' as const },
    { id: 's-esc', name: 'Escova', price: 70, durationMin: 50, category: 'cabelo' as const },
    { id: 's-cor', name: 'Corte', price: 90, durationMin: 60, category: 'cabelo' as const },
    { id: 's-hid', name: 'Hidratação', price: 85, durationMin: 60, category: 'cabelo' as const },
    { id: 's-man', name: 'Manicure', price: 35, durationMin: 50, category: 'unhas' as const },
    { id: 's-ped', name: 'Pedicure', price: 40, durationMin: 50, category: 'unhas' as const },
    { id: 's-gel', name: 'Unha em gel', price: 120, durationMin: 120, category: 'unhas' as const },
    { id: 's-sob', name: 'Design de sobrancelha', price: 45, durationMin: 30, category: 'estetica' as const },
    { id: 's-cil', name: 'Extensão de cílios', price: 150, durationMin: 120, category: 'cilios' as const },
  ]
  const clients = [
    { id: 'c-mar', name: 'Mariana Costa', phone: '(21) 99876-1234', birthday: t.slice(5), preferences: 'Coloração 6.7 • Cabelo sensível', notes: 'Prefere café sem açúcar.', allergies: '', returnDays: 30 },
    { id: 'c-cam', name: 'Camila Souza', phone: '(21) 98765-4321', birthday: '03-22', preferences: 'Esmalte nude, unha amendoada', notes: '', allergies: '', returnDays: 15 },
    { id: 'c-bea', name: 'Beatriz Lima', phone: '(21) 99123-4567', birthday: '07-09', preferences: 'Corte em camadas', notes: 'Gosta de conversar sobre séries.', allergies: 'Alergia a amônia', returnDays: 45 },
    { id: 'c-jul', name: 'Juliana Alves', phone: '(21) 99555-0101', birthday: '11-30', preferences: 'Escova modelada', notes: '', allergies: '', returnDays: 7 },
    { id: 'c-fer', name: 'Fernanda Rocha', phone: '(21) 98888-2020', birthday: '01-15', preferences: 'Cílios volume russo', notes: 'Sempre chega 10 min antes.', allergies: '', returnDays: 21 },
    { id: 'c-pat', name: 'Patrícia Gomes', phone: '(21) 97777-3030', birthday: '05-04', preferences: 'Sobrancelha natural', notes: '', allergies: 'Pele sensível', returnDays: 20 },
    { id: 'c-lar', name: 'Larissa Martins', phone: '(21) 96666-4040', birthday: '09-12', preferences: 'Unha em gel francesinha', notes: '', allergies: '', returnDays: 21 },
  ].map((c) => ({ ...c, createdAt: addDays(t, -200) }))

  const appointments: Appointment[] = []
  const payments: Payment[] = []
  const svc = (id: string) => services.find((s) => s.id === id)!
  const methods: PayMethod[] = ['pix', 'pix', 'credito', 'debito', 'dinheiro', 'pix']

  // Histórico dos últimos ~60 dias
  const pattern: [string, string[]][] = [
    ['c-mar', ['s-col', 's-esc']], ['c-cam', ['s-man']], ['c-bea', ['s-cor', 's-hid']],
    ['c-jul', ['s-esc']], ['c-fer', ['s-cil']], ['c-pat', ['s-sob']], ['c-lar', ['s-gel']],
    ['c-cam', ['s-man', 's-ped']], ['c-jul', ['s-esc']],
  ]
  let k = 0
  for (let d = 60; d >= 1; d--) {
    const date = addDays(t, -d)
    const dow = new Date(date + 'T12:00').getDay()
    if (dow === 0 || dow === 1) continue
    const perDay = 2 + (d % 3)
    for (let i = 0; i < perDay; i++) {
      const [clientId, serviceIds] = pattern[k % pattern.length]
      k++
      const id = `a-h${d}-${i}`
      const dur = serviceIds.reduce((s, x) => s + svc(x).durationMin, 0)
      appointments.push({ id, kind: 'atendimento', clientId, serviceIds, date, time: ['09:00', '11:00', '14:00', '16:00'][i], durationMin: dur, status: 'concluido' })
      const amount = serviceIds.reduce((s, x) => s + svc(x).price, 0)
      const method = k === 40 ? 'fiado' : methods[k % methods.length]
      payments.push({ id: 'p-' + id, date, clientId, appointmentId: id, description: serviceIds.map((x) => svc(x).name).join(' + '), amount, method, paidAt: method === 'fiado' ? undefined : date })
    }
  }
  // Clientes que já passaram da data de retorno (para a lista "Hora do retorno")
  clients.push(
    { id: 'c-ren', name: 'Renata Dias', phone: '(21) 98444-5050', birthday: '08-18', preferences: 'Luzes finas', notes: '', allergies: '', returnDays: 30, createdAt: addDays(t, -200) },
    { id: 'c-ali', name: 'Aline Ferreira', phone: '(21) 98333-6060', birthday: '12-28', preferences: 'Esmalte vermelho', notes: 'Tem filha pequena, prefere manhã.', allergies: '', returnDays: 21, createdAt: addDays(t, -120) },
  )
  ;([['c-ren', ['s-col'], 38], ['c-ren', ['s-col'], 70], ['c-ali', ['s-gel'], 26], ['c-ali', ['s-gel'], 48]] as [string, string[], number][]).forEach(([clientId, serviceIds, ago]) => {
    const date = addDays(t, -ago)
    const id = `a-r${clientId}${ago}`
    appointments.push({ id, kind: 'atendimento', clientId, serviceIds, date, time: '10:00', durationMin: svc(serviceIds[0]).durationMin, status: 'concluido' })
    payments.push({ id: 'p-' + id, date, clientId, appointmentId: id, description: svc(serviceIds[0]).name, amount: svc(serviceIds[0]).price, method: 'pix', paidAt: date })
  })
  // Um fiado recente garantido
  payments.push({ id: 'p-fiado1', date: addDays(t, -6), clientId: 'c-pat', description: 'Design de sobrancelha', amount: 45, method: 'fiado' })

  // Agenda de hoje e próximos dias
  const todayAppts: [string, string | undefined, string[], number, Appointment['status'], string?][] = [
    ['09:00', 'c-cam', ['s-man'], 50, 'confirmado'],
    ['10:30', 'c-mar', ['s-col', 's-esc'], 170, 'confirmado'],
    ['13:30', undefined, [], 60, 'agendado', 'Almoço'],
    ['15:00', 'c-bea', ['s-cor', 's-hid'], 120, 'agendado'],
    ['17:00', 'c-fer', ['s-cil'], 120, 'agendado'],
  ]
  todayAppts.forEach(([time, clientId, serviceIds, durationMin, status, label], i) =>
    appointments.push({ id: `a-t${i}`, kind: clientId ? 'atendimento' : 'intervalo', clientId, serviceIds, label, date: t, time, durationMin, status }),
  )
  appointments.push(
    { id: 'a-f1', kind: 'atendimento', clientId: 'c-jul', serviceIds: ['s-esc'], date: addDays(t, 1), time: '09:30', durationMin: 50, status: 'agendado' },
    { id: 'a-f2', kind: 'atendimento', clientId: 'c-lar', serviceIds: ['s-gel'], date: addDays(t, 1), time: '14:00', durationMin: 120, status: 'agendado' },
    { id: 'a-f3', kind: 'atendimento', clientId: 'c-pat', serviceIds: ['s-sob'], date: addDays(t, 2), time: '10:00', durationMin: 30, status: 'agendado' },
  )

  const m = monthKey(t)
  const expenses: Expense[] = ([
    { id: 'e1', date: `${m}-05`, description: 'Aluguel da cadeira', amount: 600, category: 'aluguel' },
    { id: 'e2', date: `${m}-03`, description: 'Compra de produtos', amount: 420, category: 'produtos' },
    { id: 'e3', date: `${m}-10`, description: 'Luz e internet', amount: 180, category: 'contas' },
  ] satisfies Expense[]).filter((e) => e.date <= t)

  return {
    settings: { ownerName, salonName, monthlyGoal: 7000, onboarded: false },
    services,
    clients,
    appointments,
    payments,
    expenses,
    products: [
      { id: 'pr1', name: 'Pó descolorante', brand: 'Wella Blondor', size: '500 g', category: 'cabelo', qty: 4, min: 5 },
      { id: 'pr2', name: 'Oxidante 20 vol.', brand: 'Wella', size: '1 L', category: 'cabelo', qty: 8, min: 3 },
      { id: 'pr3', name: 'Máscara de hidratação', brand: "L'Oréal", size: '500 g', category: 'cabelo', qty: 6, min: 4, expiry: addDays(t, 20) },
      { id: 'pr4', name: 'Tinta 6.7', brand: 'Igora', size: '60 g', category: 'cabelo', qty: 2, min: 4 },
      { id: 'pr5', name: 'Esmalte nude', brand: 'Risqué', size: '8 ml', category: 'unhas', qty: 3, min: 2 },
      { id: 'pr6', name: 'Gel construtor', brand: 'Vòlia', size: '24 g', category: 'unhas', qty: 1, min: 2 },
      { id: 'pr7', name: 'Cola para cílios', brand: 'Bella Lash', size: '5 ml', category: 'cilios', qty: 3, min: 2, expiry: addDays(t, 75) },
      { id: 'pr8', name: 'Cera depilatória', brand: 'Depil Bella', size: '400 g', category: 'estetica', qty: 5, min: 2 },
    ],
  }
}
