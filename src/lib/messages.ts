import { firstName, fromISO, MONTHS, WEEKDAYS, money } from './format'

/** Modelos de mensagens de WhatsApp (tom de parceira: claro, gentil, sem infantilizar). */
export const msg = {
  confirmacao: (nome: string, date: string, time: string, servico: string, salao: string) => {
    const d = fromISO(date)
    return `Oi, ${firstName(nome)}! Tudo bem? 💖 Passando para confirmar seu horário de ${servico} na ${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}, às ${time}${salao ? `, no ${salao}` : ''}. Posso confirmar? Se precisar remarcar, é só me avisar por aqui.`
  },
  retorno: (nome: string, servico: string) =>
    `Oi, ${firstName(nome)}! 💖 Já está na hora de cuidar ${servico ? `do seu ${servico.toLowerCase()}` : 'de você'} de novo. Quer que eu reserve um horário? Me fala o melhor dia para você.`,
  cobranca: (nome: string, valor: number, desc: string) =>
    `Oi, ${firstName(nome)}! Tudo bem? Passando para lembrar, com carinho, do valor de ${money(valor)} referente a ${desc}. Pode ser por Pix quando puder. Obrigada! 💖`,
  aniversario: (nome: string) =>
    `Feliz aniversário, ${firstName(nome)}! 🎉💖 Que seu novo ano seja lindo. Tem um mimo especial te esperando no seu próximo horário!`,
  agradecimento: (nome: string) =>
    `Obrigada pela visita, ${firstName(nome)}! 💖 Espero que tenha amado o resultado. Qualquer coisa, estou por aqui.`,
}
