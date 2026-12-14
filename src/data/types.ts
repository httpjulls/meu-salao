import type { CatalogConfig } from '../cloud/catalog'

export type Category = 'cabelo' | 'unhas' | 'estetica' | 'cilios'

export type PayMethod = 'pix' | 'debito' | 'credito' | 'dinheiro' | 'fiado'

export interface Formula {
  id: string
  date: string
  text: string // ex.: "6.7 + 0.11 (40 g) + OX 20 vol. 60 ml"
}

export interface ClientPackage {
  id: string
  name: string // ex.: "4 escovas" ou "Plano mensal de unhas"
  serviceId?: string
  total: number // sessões contratadas
  used: number
  price: number
  kind: 'pacote' | 'assinatura'
  createdAt: string
}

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
  // ficha de saúde
  pregnant?: boolean
  strandTest?: string // data do teste de mecha
  healthNotes?: string
  // relacionamento
  referredBy?: string // id da cliente que indicou
  referralRewarded?: boolean
  imageConsent?: boolean
  formulas?: Formula[]
  packages?: ClientPackage[]
  photos?: Photo[]
  loyaltyRedeemed?: number // quantos mimos já foram usados
}

export interface Photo {
  id: string // chave no IndexedDB
  date: string
  kind: 'antes' | 'depois'
  caption?: string
}

export interface RecipeItem {
  productId: string
  amount: number // na unidade do produto (g, ml ou un.)
}

export interface Service {
  id: string
  name: string
  price: number
  durationMin: number
  category: Category
  recipe?: RecipeItem[] // ficha técnica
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
  depositPaid?: boolean // sinal via Pix
  reviewAsked?: boolean
}

export interface Payment {
  id: string
  date: string
  clientId?: string
  appointmentId?: string
  description: string
  amount: number
  method: PayMethod
  installments?: number // crédito parcelado
  paidAt?: string // preenchido quando um fiado é quitado
}

export type ExpenseCategory = 'produtos' | 'aluguel' | 'contas' | 'pro-labore' | 'impostos' | 'outros'

export interface Expense {
  id: string
  date: string
  description: string
  amount: number
  category: ExpenseCategory
}

export interface PriceRecord {
  date: string
  price: number // preço por embalagem
  store: string
}

export interface Product {
  id: string
  name: string
  brand: string
  size: string
  category: Category
  qty: number // embalagens (pode ser fracionado depois da baixa automática)
  min: number
  expiry?: string
  content?: number // conteúdo de uma embalagem (ex.: 500)
  unit?: 'g' | 'ml' | 'un'
  price?: number // último preço pago por embalagem
  prices?: PriceRecord[]
}

export interface WaitEntry {
  id: string
  clientId: string
  serviceIds: string[]
  preferredDate?: string
  notes: string
  createdAt: string
}

export interface SterilizationLog {
  id: string
  date: string
  time: string
  items: string
  method: string
}

export interface Fees {
  debito: number // %
  credito: number
  parcelado: number
  pix: number
}

export interface Settings {
  ownerName: string
  salonName: string
  monthlyGoal: number
  onboarded: boolean
  fees: Fees
  fixedCosts: number // custos fixos do mês (aluguel, luz, internet…)
  workHoursMonth: number // horas trabalhadas no mês
  desiredMargin: number // % de lucro desejado no preço justo
  pixKey: string
  depositPercent: number // % de sinal para quem já faltou
  reviewLink: string // link de avaliação no Google
  loyaltyEvery: number // a cada N atendimentos, um mimo
  loyaltyReward: string
  referralDiscount: number // %
  bufferMin: number // limpeza entre clientes
  meiDasDay: number // dia de vencimento do DAS
  meiDasValue: number
  meiLimit: number // limite anual de faturamento
  meiPaidMonths: string[] // YYYY-MM pagos
  checklistOpen: string[]
  checklistClose: string[]
}

export interface DB {
  settings: Settings
  clients: Client[]
  services: Service[]
  appointments: Appointment[]
  payments: Payment[]
  expenses: Expense[]
  products: Product[]
  waitlist: WaitEntry[]
  sterilization: SterilizationLog[]
  checklistDone: Record<string, string[]> // data -> itens marcados
  /** Catálogo online (só existe depois que a dona abre Mais › Meu catálogo). */
  catalogo?: CatalogConfig
}
