import type { DB, PayMethod, Service } from '../data/types'
import { apptsOn, birthdaysToday, clientById, forecast, lostClients, lowStock, monthSummary, nearExpiry, pendingPayments, returnsDue, serviceNames, yearIncome } from '../data/selectors'
import { serviceBreakdown } from './costs'
import type { GlowMood } from '../assets'
import { addDays, firstName, METHOD_LABEL, money, monthKey, normalize, today } from './format'

export interface RegisterDraft {
  clientId?: string
  clientName: string
  serviceIds: string[]
  amount: number
  method: PayMethod
  amountGuessed: boolean
}

export type GlowCard =
  | { type: 'review'; draft: RegisterDraft }
  | { type: 'list'; title: string; items: { title: string; subtitle?: string; trailing?: string }[] }
  | { type: 'sticker'; sticker: 'lucroNoCaixa' | 'metaAlcancada' | 'metaProgresso' | 'agendaEmDia' | 'horaDeRepor' | 'estoqueEmDia' | 'horaDoRetorno' }

export interface GlowReply {
  mood: GlowMood
  text: string
  card?: GlowCard
  suggestions?: string[]
}

const SERVICE_SYNONYMS: Record<string, string[]> = {
  coloracao: ['coloracao', 'tintura', 'tinta', 'colorir', 'retoque de raiz', 'raiz'],
  escova: ['escova', 'escovinha'],
  corte: ['corte', 'cortou', 'cortar'],
  hidratacao: ['hidratacao', 'hidratou'],
  manicure: ['manicure', 'mao', 'maos', 'unha da mao'],
  pedicure: ['pedicure', 'pe', 'pes', 'unha do pe'],
  'unha em gel': ['gel', 'alongamento'],
  'design de sobrancelha': ['sobrancelha', 'design'],
  'extensao de cilios': ['cilios', 'extensao', 'lash'],
}

function matchServices(text: string, services: Service[]): Service[] {
  const t = ` ${text} `
  const found: Service[] = []
  for (const s of services) {
    const n = normalize(s.name)
    const words = [n, ...(SERVICE_SYNONYMS[n] ?? [])]
    if (words.some((w) => new RegExp(`[^a-z]${w}[^a-z]`).test(t))) found.push(s)
  }
  return found
}

function matchMethod(t: string): PayMethod | undefined {
  if (/\b(fiado|devendo|deve|pagar depois|paga depois|vai pagar|pendurou)\b/.test(t)) return 'fiado'
  if (/\bpix\b/.test(t)) return 'pix'
  if (/\bdebito\b/.test(t)) return 'debito'
  if (/\b(credito|parcel\w*|cartao)\b/.test(t)) return 'credito'
  if (/\b(dinheiro|especie|cash)\b/.test(t)) return 'dinheiro'
  return undefined
}

function matchAmount(t: string): number | undefined {
  const m =
    t.match(/(?:pagou|recebi|paguei|valor|deu|cobrei|ficou|foi|por|devendo|deve)\s*(?:de\s*)?(?:r\$\s*)?(\d{1,5}(?:[.,]\d{1,2})?)/) ??
    t.match(/r\$\s*(\d{1,5}(?:[.,]\d{1,2})?)/) ??
    t.match(/(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:reais|conto|pila)/)
  if (!m) return undefined
  return Number(m[1].replace(',', '.'))
}

function matchClient(t: string, db: DB): { id?: string; name: string } | undefined {
  // Primeiro tenta achar uma cliente já cadastrada citada no texto
  const sorted = [...db.clients].sort((a, b) => b.name.length - a.name.length)
  for (const c of sorted) {
    const full = normalize(c.name)
    if (t.includes(full)) return { id: c.id, name: c.name }
  }
  for (const c of sorted) {
    const first = normalize(firstName(c.name))
    if (new RegExp(`\\b${first}\\b`).test(t)) return { id: c.id, name: c.name }
  }
  // Senão, pega o nome que vem depois de "atendi"
  const m = t.match(/(?:atendi|cliente|atendimento d[aeo])\s+(?:a\s+|o\s+)?([a-z]+(?:\s+(?!e\b|pagou\b|fez\b|no\b|na\b|com\b)[a-z]+)?)/)
  if (m) {
    const name = m[1]
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
    return { name }
  }
  return undefined
}

export const GREETING_SUGGESTIONS = [
  'Atendi Mariana, pagou 150 no Pix e fez escova',
  'Quanto faturei este mês?',
  'Quem está devendo?',
  'Agenda de hoje',
  'O que está acabando?',
  'O que mais compensa?',
  'Quanto vai entrar esta semana?',
]

export function greeting(db: DB): GlowReply {
  const name = db.settings.ownerName ? `, ${firstName(db.settings.ownerName)}` : ''
  return {
    mood: 'feliz',
    text: `Oi${name}! Eu sou a Glow, sua assistente do salão. ✨ Me conta o que aconteceu, do jeito que você falaria com uma amiga, que eu organizo tudo. Antes de registrar qualquer coisa, eu te mostro para você conferir.`,
    suggestions: GREETING_SUGGESTIONS,
  }
}

export function think(input: string, db: DB): GlowReply {
  const t = normalize(input).replace(/[!?;]|\.(?!\d)/g, ' ').replace(/\s+/g, ' ')
  const tSpaced = ` ${t} `

  if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai|hey)\b/.test(t) && t.split(' ').length <= 3) return greeting(db)

  if (/\b(obrigad|valeu|brigad)/.test(t))
    return { mood: 'feliz', text: 'Imagina! Estou aqui para o que precisar. 💖' }

  if (/\b(ajuda|o que voce faz|como funciona)\b/.test(t))
    return {
      mood: 'feliz',
      text: 'Eu registro atendimentos e pagamentos a partir de uma frase, mostro quanto você faturou, quem está devendo, a agenda do dia, o que está acabando no estoque e quem precisa voltar. Experimente uma das sugestões!',
      suggestions: GREETING_SUGGESTIONS,
    }

  // Registro de atendimento
  if (/\b(atendi|pagou|recebi|fiz|fez|fizemos)\b/.test(t)) {
    const client = matchClient(t, db)
    const services = matchServices(tSpaced, db.services)
    const method = matchMethod(t)
    const amount = matchAmount(t)
    if (!client) {
      return {
        mood: 'surpresa',
        text: 'Quase lá! Não entendi quem foi a cliente. Tenta assim: "Atendi Camila, pagou 35 no Pix e fez manicure".',
      }
    }
    const total = services.reduce((s, x) => s + x.price, 0)
    const draft: RegisterDraft = {
      clientId: client.id,
      clientName: client.name,
      serviceIds: services.map((s) => s.id),
      amount: amount ?? total,
      method: method ?? 'pix',
      amountGuessed: amount === undefined,
    }
    const notes: string[] = []
    if (!client.id) notes.push(`${client.name} ainda não está nas suas clientes, vou cadastrar.`)
    if (!services.length) notes.push('Não reconheci o serviço, escolha abaixo.')
    if (amount === undefined) notes.push(total ? 'Usei o preço da tabela.' : 'Faltou o valor.')
    if (!method) notes.push('Considerei Pix, troque se precisar.')
    return {
      mood: 'surpresa',
      text: `Olha só o que eu entendi! Confere antes de eu registrar. ${notes.join(' ')}`.trim(),
      card: { type: 'review', draft },
    }
  }

  if (/\b(previsto|vai entrar|vou receber|vou ganhar|caixa previsto|previsao)\b/.test(t)) {
    const end = addDays(today(), 6)
    const w = forecast(db, today(), end)
    const m = forecast(db, today(), `${monthKey(today())}-31`)
    return { mood: 'feliz', text: `Pela agenda, devem entrar ${money(w.value)} nos próximos 7 dias (${w.count} atendimentos) e ${money(m.value)} até o fim do mês.`, card: { type: 'sticker', sticker: 'lucroNoCaixa' } }
  }

  if (/\b(mei|das|imposto|limite)\b/.test(t)) {
    const inc = yearIncome(db)
    const lim = db.settings.meiLimit
    return { mood: inc > lim * 0.8 ? 'surpresa' : 'feliz', text: `Este ano você faturou ${money(inc)}, ${Math.round((inc / lim) * 100)}% do limite do MEI (${money(lim)}). O DAS vence todo dia ${db.settings.meiDasDay}; acompanhe em Mais › MEI.` }
  }

  if (/\b(compensa|lucro por hora|preco justo|mais rende|abaixo)\b/.test(t)) {
    const list = db.services.map((s) => ({ s, b: serviceBreakdown(db, s) })).sort((a, b) => b.b.perHour - a.b.perHour)
    const below = list.filter((x) => !x.b.ok)
    return {
      mood: below.length ? 'surpresa' : 'feliz',
      text: `O que mais compensa é ${list[0].s.name} (${money(list[0].b.perHour)}/h de lucro).${below.length ? ` Atenção: ${below.map((x) => x.s.name).join(', ')} ${below.length === 1 ? 'está' : 'estão'} abaixo do preço justo.` : ' Todos os preços estão ok.'}`,
      card: { type: 'list', title: 'Lucro por hora', items: list.slice(0, 5).map((x) => ({ title: x.s.name, subtitle: x.b.ok ? 'preço ok' : `justo: ${money(x.b.fair)}`, trailing: `${money(x.b.perHour)}/h` })) },
    }
  }

  if (/\b(sumid\w*|reconquist\w*|nao volta\w*)\b/.test(t)) {
    const lost = lostClients(db)
    if (!lost.length) return { mood: 'feliz', text: 'Nenhuma cliente sumida. Todo mundo voltando! 💖' }
    return { mood: 'triste', text: `${lost.length} ${lost.length === 1 ? 'cliente não volta' : 'clientes não voltam'} há mais de 60 dias. Em Clientes › Sumidas tem mensagem pronta para reconquistar.`, card: { type: 'list', title: 'Clientes sumidas', items: lost.slice(0, 6).map(({ c, st }) => ({ title: c.name, subtitle: st.last ? serviceNames(db, st.last.serviceIds) : '', trailing: st.last!.date.split('-').reverse().slice(0, 2).join('/') })) } }
  }

  if (/\b(faturei|faturamento|lucro|ganhei|resumo|quanto entrou|financas|caixa)\b/.test(t)) {
    const key = monthKey(today())
    const s = monthSummary(db, key)
    const goal = db.settings.monthlyGoal
    const pct = goal ? Math.round((s.income / goal) * 100) : 0
    const hit = goal && s.income >= goal
    return {
      mood: 'feliz',
      text: hit
        ? `Você bateu sua meta do mês! 🎉 Entraram ${money(s.income)}, saíram ${money(s.out)} e o lucro está em ${money(s.profit)}.`
        : `Este mês entraram ${money(s.income)} em ${s.count} atendimentos. Saíram ${money(s.out)}, então o lucro está em ${money(s.profit)}. Você já fez ${pct}% da meta de ${money(goal)}.`,
      card: { type: 'sticker', sticker: hit ? 'metaAlcancada' : 'lucroNoCaixa' },
    }
  }

  if (/\b(devendo|deve|fiado|pendente|pendencia|cobrar)\b/.test(t)) {
    const pend = pendingPayments(db)
    if (!pend.length) return { mood: 'feliz', text: 'Ninguém está devendo. Tudo em dia! 💖' }
    const total = pend.reduce((s, p) => s + p.amount, 0)
    return {
      mood: 'triste',
      text: `Tem ${money(total)} em aberto com ${pend.length} ${pend.length === 1 ? 'pagamento' : 'pagamentos'}. Dá para mandar um lembrete gentil em Finanças.`,
      card: {
        type: 'list',
        title: 'Pagamentos pendentes',
        items: pend.map((p) => ({ title: clientById(db, p.clientId)?.name ?? 'Cliente', subtitle: p.description, trailing: money(p.amount) })),
      },
    }
  }

  if (/\b(agenda|hoje|amanha|horario|horarios|proxim)\w*\b/.test(t) && !/\bacab/.test(t)) {
    const date = /\bamanha\b/.test(t) ? addDays(today(), 1) : today()
    const list = apptsOn(db, date).filter((a) => a.kind === 'atendimento')
    const when = date === today() ? 'hoje' : 'amanhã'
    if (!list.length) return { mood: 'feliz', text: `Nenhum atendimento ${when} ainda. Que tal chamar quem está na hora de voltar?`, card: { type: 'sticker', sticker: 'agendaEmDia' } }
    return {
      mood: 'feliz',
      text: `Você tem ${list.length} ${list.length === 1 ? 'atendimento' : 'atendimentos'} ${when}.`,
      card: {
        type: 'list',
        title: `Agenda de ${when}`,
        items: list.map((a) => ({ title: clientById(db, a.clientId)?.name ?? '', subtitle: serviceNames(db, a.serviceIds), trailing: a.time })),
      },
    }
  }

  if (/\b(estoque|acab\w*|repor|produto|produtos|comprar|validade|vencendo)\b/.test(t)) {
    const low = lowStock(db)
    const exp = nearExpiry(db)
    if (!low.length && !exp.length) return { mood: 'feliz', text: 'Seu estoque está em dia!', card: { type: 'sticker', sticker: 'estoqueEmDia' } }
    return {
      mood: 'surpresa',
      text: `${low.length} ${low.length === 1 ? 'produto está acabando' : 'produtos estão acabando'}${exp.length ? ` e ${exp.length} ${exp.length === 1 ? 'vence' : 'vencem'} em breve` : ''}.`,
      card: {
        type: 'list',
        title: 'Hora de repor',
        items: [
          ...low.map((p) => ({ title: p.name, subtitle: `${p.brand} • mínimo ${p.min}`, trailing: `${p.qty} un.` })),
          ...exp.filter((p) => !low.includes(p)).map((p) => ({ title: p.name, subtitle: 'Perto da validade', trailing: p.expiry!.split('-').reverse().slice(0, 2).join('/') })),
        ],
      },
    }
  }

  if (/\b(aniversari\w*)\b/.test(t)) {
    const list = birthdaysToday(db)
    if (!list.length) return { mood: 'feliz', text: 'Ninguém faz aniversário hoje.' }
    return { mood: 'feliz', text: `Hoje é aniversário de ${list.map((c) => firstName(c.name)).join(' e ')}! 🎉 Que tal mandar uma mensagem? Tem uma pronta na ficha da cliente.` }
  }

  if (/\b(retorno|voltar|sumid\w*|reconquist\w*)\b/.test(t)) {
    const due = returnsDue(db)
    if (!due.length) return { mood: 'feliz', text: 'Ninguém está atrasada para voltar. 💖' }
    return {
      mood: 'surpresa',
      text: `${due.length} ${due.length === 1 ? 'cliente está' : 'clientes estão'} na hora de voltar e sem horário marcado.`,
      card: {
        type: 'list',
        title: 'Hora do retorno',
        items: due.map(({ c, st }) => ({ title: c.name, subtitle: st.last ? serviceNames(db, st.last.serviceIds) : '', trailing: st.nextReturn!.split('-').reverse().slice(0, 2).join('/') })),
      },
    }
  }

  return {
    mood: 'triste',
    text: 'Desculpa, não entendi. 🥺 Ainda estou aprendendo! Tenta uma destas:',
    suggestions: GREETING_SUGGESTIONS,
  }
}

export const describeDraft = (db: DB, d: RegisterDraft) =>
  `${d.clientName} • ${serviceNames(db, d.serviceIds) || 'serviço'} • ${money(d.amount)} no ${METHOD_LABEL[d.method]}`
