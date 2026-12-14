import logo from './brand/logo.webp'
import icone from './brand/icone.webp'
import glowFeliz from './glow/feliz.webp'
import glowSurpresa from './glow/surpresa.webp'
import glowTriste from './glow/triste.webp'

import agendaCalendario from './stickers/agenda-calendario.webp'
import agendaEmDia from './stickers/agenda-em-dia.webp'
import clienteFiel from './stickers/cliente-fiel.webp'
import confirmacaoEnviada from './stickers/confirmacao-enviada.webp'
import cosmeticos from './stickers/cosmeticos.webp'
import donaDoNegocio from './stickers/dona-do-negocio.webp'
import esmalte from './stickers/esmalte.webp'
import estoqueEmDia from './stickers/estoque-em-dia.webp'
import horaDeRepor from './stickers/hora-de-repor.webp'
import horaDoRetorno from './stickers/hora-do-retorno.webp'
import logoSticker from './stickers/logo.webp'
import lucroNoCaixa from './stickers/lucro-no-caixa.webp'
import metaAlcancada from './stickers/meta-alcancada.webp'
import metaProgresso from './stickers/meta-progresso.webp'
import secador from './stickers/secador.webp'
import tempoDeQuimica from './stickers/tempo-de-quimica.webp'
import tesoura from './stickers/tesoura.webp'
import tigelaColoracao from './stickers/tigela-coloracao.webp'

export const brand = { logo, icone, logoSticker }

export type GlowMood = 'feliz' | 'surpresa' | 'triste'
export const glow: Record<GlowMood, string> = { feliz: glowFeliz, surpresa: glowSurpresa, triste: glowTriste }

/** Adesivos da cartela, um por assunto. Use cada um só na seção correspondente. */
export const stickers = {
  agendaCalendario,
  agendaEmDia,
  clienteFiel,
  confirmacaoEnviada,
  cosmeticos,
  donaDoNegocio,
  esmalte,
  estoqueEmDia,
  horaDeRepor,
  horaDoRetorno,
  lucroNoCaixa,
  metaAlcancada,
  metaProgresso,
  secador,
  tempoDeQuimica,
  tesoura,
  tigelaColoracao,
}

/** Adesivo de objeto para cada categoria de serviço/produto. */
export const categorySticker = {
  cabelo: tesoura,
  unhas: esmalte,
  estetica: cosmeticos,
  cilios: cosmeticos,
} as const

/** Adesivo de objeto para um serviço específico, pelo nome. */
export function serviceSticker(name: string, category: keyof typeof categorySticker) {
  const n = name.toLowerCase()
  if (n.includes('color') || n.includes('tint') || n.includes('mecha') || n.includes('luzes')) return tigelaColoracao
  if (n.includes('escova') || n.includes('secag')) return secador
  if (n.includes('hidrat') || n.includes('mascara') || n.includes('máscara') || n.includes('tratamento')) return cosmeticos
  return categorySticker[category]
}

/** Adesivo para um produto do estoque. */
export function productSticker(name: string, category: keyof typeof categorySticker) {
  const n = name.toLowerCase()
  if (/tinta|descolor|oxidante|colora|p[oó] /.test(n)) return tigelaColoracao
  if (category === 'unhas') return esmalte
  return cosmeticos
}
