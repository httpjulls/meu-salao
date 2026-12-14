import type { DB, PayMethod, Product, Service, Settings } from '../data/types'

/** Custo de 1 g / 1 ml / 1 un. do produto, a partir do último preço pago. */
export const unitCost = (p?: Product) => (p && p.price && p.content ? p.price / p.content : 0)

export const recipeCost = (db: DB, s: Service) =>
  (s.recipe ?? []).reduce((sum, r) => sum + r.amount * unitCost(db.products.find((p) => p.id === r.productId)), 0)

export const fixedPerHour = (st: Settings) => (st.workHoursMonth ? st.fixedCosts / st.workHoursMonth : 0)

/** Taxa da maquininha em % para uma forma de pagamento. */
export function feePct(st: Settings, method: PayMethod, installments = 1) {
  if (method === 'debito') return st.fees.debito
  if (method === 'credito') return installments > 1 ? st.fees.parcelado : st.fees.credito
  if (method === 'pix') return st.fees.pix
  return 0
}

export const feeValue = (st: Settings, amount: number, method: PayMethod, installments = 1) =>
  (amount * feePct(st, method, installments)) / 100

export interface PriceBreakdown {
  product: number
  fixed: number
  fee: number
  cost: number // produto + custo fixo do tempo + taxa sobre o preço atual
  fair: number // preço mínimo para ter a margem desejada
  profit: number // lucro com o preço atual
  perHour: number // lucro por hora com o preço atual
  ok: boolean
}

/**
 * Preço justo: soma produto, tempo (custos fixos por hora) e taxa da maquininha,
 * e acrescenta a margem desejada. preço = (produto + fixo) / (1 − taxa − margem)
 */
export function priceBreakdown(
  st: Settings,
  input: { price: number; durationMin: number; productCost: number; feePct?: number; margin?: number },
): PriceBreakdown {
  const hours = input.durationMin / 60
  const fee = input.feePct ?? st.fees.credito
  const margin = input.margin ?? st.desiredMargin
  const fixed = fixedPerHour(st) * hours
  const base = input.productCost + fixed
  const denom = 1 - fee / 100 - margin / 100
  const fair = denom > 0 ? base / denom : Infinity
  const feeOnPrice = (input.price * fee) / 100
  const profit = input.price - base - feeOnPrice
  return {
    product: input.productCost,
    fixed,
    fee: feeOnPrice,
    cost: base + feeOnPrice,
    fair,
    profit,
    perHour: hours ? profit / hours : 0,
    ok: input.price >= fair - 0.005,
  }
}

export const serviceBreakdown = (db: DB, s: Service) =>
  priceBreakdown(db.settings, { price: s.price, durationMin: s.durationMin, productCost: recipeCost(db, s) })

/** Formata quantidade com a unidade do produto. */
export const fmtAmount = (n: number, unit?: string) =>
  `${Number.isInteger(n) ? n : n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ${unit ?? 'un.'}`
