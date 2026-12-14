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
  sinal: (nome: string, valor: number, pix: string, date: string, time: string) => {
    const d = fromISO(date)
    return `Oi, ${firstName(nome)}! 💖 Para garantir seu horário de ${WEEKDAYS[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1} às ${time}, peço um sinal de ${money(valor)} via Pix${pix ? ` (chave: ${pix})` : ''}. O valor é descontado no dia. Obrigada!`
  },
  encaixe: (nome: string, date: string, time: string) => {
    const d = fromISO(date)
    return `Oi, ${firstName(nome)}! 💖 Abriu um horário na ${WEEKDAYS[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}, às ${time}. Você estava na minha lista de espera. Quer esse horário? Me responde rapidinho que eu reservo para você!`
  },
  avaliacao: (nome: string, link: string) =>
    `Oi, ${firstName(nome)}! Obrigada pela visita ontem 💖 De 0 a 10, quanto você gostou do resultado?${link ? ` Se puder, deixa uma avaliação no Google, ajuda muito meu trabalho: ${link}` : ''}`,
  fidelidade: (nome: string, feitos: number, cada: number, mimo: string) =>
    feitos % cada === 0 && feitos > 0
      ? `Parabéns, ${firstName(nome)}! 🎉 Você completou seu cartão fidelidade e ganhou ${mimo}. Bora agendar?`
      : `Oi, ${firstName(nome)}! 💖 Seu cartão fidelidade: ${'●'.repeat(feitos % cada)}${'○'.repeat(cada - (feitos % cada))} (${feitos % cada}/${cada}). Faltam ${cada - (feitos % cada)} para você ganhar ${mimo}!`,
  indicacao: (nome: string, desconto: number) =>
    `Oi, ${firstName(nome)}! 💖 Sabia que quem indica ganha? Indique uma amiga: quando ela fizer o primeiro atendimento, você ganha ${desconto}% de desconto no seu próximo horário.`,
  indicacaoGanhou: (nome: string, amiga: string, desconto: number) =>
    `Oi, ${firstName(nome)}! 💖 A ${firstName(amiga)} veio por indicação sua. Obrigada! Você ganhou ${desconto}% de desconto no seu próximo horário.`,
  sumida: (nome: string) =>
    `Oi, ${firstName(nome)}! Que saudade! 💖 Faz tempinho que você não aparece por aqui. Separei um horário especial para você esta semana, quer que eu reserve?`,
  pacote: (nome: string, pacote: string, restam: number) =>
    `Oi, ${firstName(nome)}! 💖 No seu pacote "${pacote}" ainda restam ${restam} ${restam === 1 ? 'sessão' : 'sessões'}. Vamos agendar a próxima?`,
  promocao: (nome: string, texto: string) => `Oi, ${firstName(nome)}! 💖 ${texto}`,
}
