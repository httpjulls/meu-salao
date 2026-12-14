import type { Category, DB } from '../data/types'
import { addDays, today, timeToMin, normalize } from '../lib/format'

/** Expediente de um dia da semana, em minutos desde a meia-noite. */
export interface DayHours {
  aberto: boolean
  inicio: number
  fim: number
}

/** Configuração do catálogo (fica nos dados da dona e é sincronizada). */
export interface CatalogConfig {
  slug: string
  publicado: boolean
  aceitaPedidos: boolean
  bio: string
  logo?: string
  capa?: string
  galeria: string[]
  servicos: string[]
  mostrarPrecos: boolean
  endereco: string
  whatsapp: string
  instagram: string
  /** índice = dia da semana (0 = domingo) */
  horarios: DayHours[]
  antecedenciaHoras: number
  diasAbertos: number
}

export interface PublicService {
  id: string
  name: string
  price: number
  durationMin: number
  category: Category
}

/** O que vai para a página pública. Nada de clientes, valores recebidos ou anotações. */
export interface PublicCatalog {
  nome: string
  bio: string
  logo?: string
  capa?: string
  galeria: string[]
  servicos: PublicService[]
  mostrarPrecos: boolean
  endereco: string
  whatsapp: string
  instagram: string
  horarios: DayHours[]
  antecedenciaHoras: number
  diasAbertos: number
  aceitaPedidos: boolean
  fuso: string
}

/** Horário tomado: dia, início e fim em minutos. */
export interface Busy {
  d: string
  i: number
  f: number
}

const RESERVED = new Set(['app', 'api', 'admin', 'entrar', 'login', 'conta', 'assets', 'catalogo', 'meusalao', 'meu-salao'])

export function slugify(s: string) {
  return normalize(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '')
}

export function slugProblem(slug: string): string | null {
  if (slug.length < 3) return 'Use pelo menos 3 letras.'
  if (!/^[a-z0-9]([a-z0-9-]{1,38}[a-z0-9])$/.test(slug)) return 'Use só letras, números e hífen.'
  if (RESERVED.has(slug)) return 'Esse link é reservado. Escolha outro.'
  return null
}

export function defaultCatalog(db: DB): CatalogConfig {
  const day = (aberto: boolean): DayHours => ({ aberto, inicio: 9 * 60, fim: 19 * 60 })
  return {
    slug: slugify(db.settings.salonName || db.settings.ownerName || 'meu-salao-' + Math.random().toString(36).slice(2, 6)),
    publicado: false,
    aceitaPedidos: true,
    bio: '',
    galeria: [],
    servicos: db.services.map((s) => s.id),
    mostrarPrecos: true,
    endereco: '',
    whatsapp: '',
    instagram: '',
    horarios: [day(false), day(false), day(true), day(true), day(true), day(true), day(true)],
    antecedenciaHoras: 2,
    diasAbertos: 30,
  }
}

export function publicCatalog(db: DB, c: CatalogConfig): PublicCatalog {
  return {
    nome: db.settings.salonName || db.settings.ownerName || 'Meu Salão',
    bio: c.bio,
    logo: c.logo,
    capa: c.capa,
    galeria: c.galeria,
    servicos: db.services
      .filter((s) => c.servicos.includes(s.id))
      .map(({ id, name, price, durationMin, category }) => ({ id, name, price, durationMin, category })),
    mostrarPrecos: c.mostrarPrecos,
    endereco: c.endereco,
    whatsapp: c.whatsapp,
    instagram: c.instagram.replace(/^@/, ''),
    horarios: c.horarios,
    antecedenciaHoras: c.antecedenciaHoras,
    diasAbertos: c.diasAbertos,
    aceitaPedidos: c.aceitaPedidos,
    fuso: 'America/Sao_Paulo',
  }
}

/** Horários já tomados na agenda (sem nomes), de hoje até o fim da janela de pedidos. */
export function busyFromAgenda(db: DB, dias: number): Busy[] {
  const from = today()
  const to = addDays(from, dias + 1)
  return db.appointments
    .filter((a) => a.date >= from && a.date <= to && a.status !== 'cancelado' && a.status !== 'faltou')
    .map((a) => ({ d: a.date, i: timeToMin(a.time), f: timeToMin(a.time) + a.durationMin }))
    .sort((a, b) => (a.d === b.d ? a.i - b.i : a.d < b.d ? -1 : 1))
}

/** Horários livres para começar um atendimento de `duracao` minutos num dia. */
export function freeSlots(opts: {
  date: string
  dow: number
  horarios: DayHours[]
  busy: Busy[]
  duracao: number
  agoraMin?: number // minutos desde a meia-noite, se o dia for hoje
  passo?: number
}): number[] {
  const h = opts.horarios[opts.dow]
  if (!h?.aberto || opts.duracao <= 0) return []
  const passo = opts.passo ?? 30
  const dayBusy = opts.busy.filter((b) => b.d === opts.date)
  const out: number[] = []
  for (let t = h.inicio; t + opts.duracao <= h.fim; t += passo) {
    if (opts.agoraMin !== undefined && t < opts.agoraMin) continue
    if (dayBusy.some((b) => b.i < t + opts.duracao && b.f > t)) continue
    out.push(t)
  }
  return out
}
