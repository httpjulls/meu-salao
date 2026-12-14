import type { CatalogConfig } from '../cloud/catalog'

export type Category = 'cabelo' | 'unhas' | 'estetica' | 'cilios'

export type PayMethod = 'pix' | 'debito' | 'credito' | 'dinheiro' | 'fiado'

export interface Client {
  id: string
  name: string
  phone: string
  birthday?: string // MM-DD
  preferences: string
  notes: string
  allergies: string
  returnDays?: number
  createdAt: string // YYYY-MM-DD
}

export interface Service {
  id: string
  name: string
  price: number
  durationMin: number
  category: Category
}

export type ApptStatus = 'agendado' | 'confirmado' | 'concluido' | 'faltou' | 'cancelado'

export interface Appointment {
  id: string
  kind: 'atendimento' | 'intervalo'
  clientId?: string
  serviceIds: string[]
  label?: string // usado em intervalos
  date: string // YYYY-MM-DD
  time: string // HH:MM
  durationMin: number
  status: ApptStatus
  confirmationSent?: boolean
}

export interface Payment {
  id: string
  date: string
  clientId?: string
  appointmentId?: string
  description: string
  amount: number
  method: PayMethod
  paidAt?: string // preenchido quando um fiado é quitado
}

export type ExpenseCategory = 'produtos' | 'aluguel' | 'contas' | 'pro-labore' | 'outros'

export interface Expense {
  id: string
  date: string
  description: string
  amount: number
  category: ExpenseCategory
}

export interface Product {
  id: string
  name: string
  brand: string
  size: string
  category: Category
  qty: number
  min: number
  expiry?: string
}

export interface Settings {
  ownerName: string
  salonName: string
  monthlyGoal: number
  onboarded: boolean
}

export interface DB {
  settings: Settings
  clients: Client[]
  services: Service[]
  appointments: Appointment[]
  payments: Payment[]
  expenses: Expense[]
  products: Product[]
  /** Catálogo online (só existe depois que a dona abre Mais › Meu catálogo). */
  catalogo?: CatalogConfig
}
