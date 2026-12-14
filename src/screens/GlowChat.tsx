import { useEffect, useRef, useState } from 'react'
import { Check, Mic, SendHorizontal, X } from 'lucide-react'
import { stickers, type GlowMood } from '../assets'
import { useStore } from '../data/store'
import { crossedMin, registerAttendance } from '../data/actions'
import { monthSummary } from '../data/selectors'
import type { PayMethod } from '../data/types'
import { greeting, think, type GlowCard, type GlowReply, type RegisterDraft } from '../lib/glowBrain'
import { METHOD_LABEL, money, monthKey, today } from '../lib/format'
import { useApp } from '../ui/AppContext'
import { ChipGroup, Glow, Sticker } from '../ui/components'

interface Msg {
  id: number
  from: 'me' | 'glow'
  text: string
  mood?: GlowMood
  card?: GlowCard
  suggestions?: string[]
  resolved?: 'ok' | 'cancel'
}

// Conversa fica guardada enquanto o app está aberto
let saved: Msg[] | null = null
let nextId = 1

// Reconhecimento de voz do navegador (quando existe)
type SR = { lang: string; interimResults: boolean; start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error?: string }) => void) | null }
const SpeechRec: (new () => SR) | undefined =
  typeof window !== 'undefined' ? ((window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition) : undefined

/** Explica em linguagem simples por que a voz não funcionou. */
function voiceErrorText(err: string) {
  switch (err) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Não tenho permissão para usar o microfone. Clique no cadeado ao lado do endereço do site, permita o microfone e tente de novo. Se estiver no Brave ou no Opera, a voz não funciona: use o Chrome ou o Edge.'
    case 'no-speech':
      return 'Não ouvi nada. Toque no microfone e comece a falar logo em seguida, pertinho do microfone.'
    case 'audio-capture':
      return 'Não encontrei um microfone neste aparelho. Confira se ele está conectado e liberado nas configurações do sistema.'
    case 'network':
      return 'O reconhecimento de voz do navegador precisa de internet. Confira sua conexão e tente de novo, ou escreva para mim.'
    case 'language-not-supported':
      return 'Este navegador não reconhece voz em português. Tente o Chrome ou escreva para mim.'
    default:
      return 'Não consegui ouvir. Tente novamente ou escreva para mim.'
  }
}

export default function GlowChat() {
  const { db, update } = useStore()
  const { glowPrompt, consumeGlowPrompt } = useApp()
  const [msgs, setMsgs] = useState<Msg[]>(() => saved ?? [{ id: nextId++, from: 'glow', ...greeting(db) }])
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const [listening, setListening] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const recRef = useRef<SR | null>(null)
  const dbRef = useRef(db)
  useEffect(() => {
    dbRef.current = db
  }, [db])

  useEffect(() => {
    saved = msgs
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [msgs, typing])

  const reply = (r: GlowReply) => setMsgs((m) => [...m, { id: nextId++, from: 'glow', ...r }])

  const send = (raw: string) => {
    const value = raw.trim()
    if (!value) return
    setText('')
    setMsgs((m) => [...m, { id: nextId++, from: 'me', text: value }])
    setTyping(true)
    window.setTimeout(() => {
      setTyping(false)
      reply(think(value, dbRef.current))
    }, 550)
  }

  useEffect(() => {
    if (glowPrompt) {
      send(glowPrompt)
      consumeGlowPrompt()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glowPrompt])

  const confirmDraft = (msgId: number, draft: RegisterDraft) => {
    const before = monthSummary(db, monthKey(today())).income
    const next = registerAttendance(db, draft)
    const after = monthSummary(next, monthKey(today())).income
    update(() => next)
    setMsgs((m) => m.map((x) => (x.id === msgId ? { ...x, resolved: 'ok', card: { type: 'review', draft } } : x)))
    const goal = db.settings.monthlyGoal
    if (goal && before < goal && after >= goal) {
      reply({ mood: 'feliz', text: 'Atendimento registrado com sucesso. E olha só: você bateu sua meta do mês! 🎉', card: { type: 'sticker', sticker: 'metaAlcancada' } })
    } else if (draft.method === 'fiado') {
      reply({ mood: 'triste', text: `Anotei como fiado: ${money(draft.amount)} de ${draft.clientName}. Quando quiser, mando um lembrete gentil de cobrança por você em Finanças.` })
    } else {
      reply({ mood: 'feliz', text: `Atendimento registrado com sucesso! ${money(draft.amount)} no ${METHOD_LABEL[draft.method]} já está nas suas finanças.`, card: { type: 'sticker', sticker: 'lucroNoCaixa' } })
    }
    const low = crossedMin(db, next)
    if (low.length)
      window.setTimeout(() => reply({ mood: 'surpresa', text: `Dei baixa no estoque e ${low.map((p) => p.name).join(', ')} ${low.length === 1 ? 'chegou' : 'chegaram'} no mínimo. Hora de repor!`, card: { type: 'sticker', sticker: 'horaDeRepor' } }), 700)
  }

  const cancelDraft = (msgId: number) => {
    setMsgs((m) => m.map((x) => (x.id === msgId ? { ...x, resolved: 'cancel' } : x)))
    reply({ mood: 'triste', text: 'Tudo bem, não registrei nada. Se quiser, me conta de novo do seu jeito.' })
  }

  const toggleMic = () => {
    if (!SpeechRec) return
    if (listening) {
      recRef.current?.stop()
      return
    }
    const rec = new SpeechRec()
    rec.lang = 'pt-BR'
    rec.interimResults = false
    rec.onresult = (e) => {
      const said = Array.from(e.results).map((r) => r[0].transcript).join(' ')
      send(said)
    }
    rec.onend = () => setListening(false)
    rec.onerror = (e) => {
      setListening(false)
      const err = e.error ?? ''
      if (err === 'aborted') return // você mesma parou de gravar
      reply({ mood: 'triste', text: voiceErrorText(err) })
    }
    recRef.current = rec
    setListening(true)
    try {
      rec.start()
    } catch {
      setListening(false)
      reply({ mood: 'triste', text: voiceErrorText('') })
    }
  }

  const lastGlow = [...msgs].reverse().find((m) => m.from === 'glow')

  return (
    <div className="screen" style={{ paddingBottom: 'calc(var(--tabbar-h) + 96px + var(--safe-b))' }}>
      <div className="row" style={{ marginBottom: 18 }}>
        <Glow mood={typing ? 'surpresa' : lastGlow?.mood ?? 'feliz'} size={72} float />
        <div>
          <h1 className="h1" style={{ fontSize: 26 }}>Glow</h1>
          <p className="small muted">Sua assistente do salão • {listening ? 'ouvindo…' : typing ? 'pensando…' : 'online'}</p>
        </div>
      </div>

      <div className="chat" aria-live="polite">
        {msgs.map((m) =>
          m.from === 'me' ? (
            <div className="msg-row me" key={m.id}>
              <div className="bubble me">{m.text}</div>
            </div>
          ) : (
            <div key={m.id} className="stack" style={{ gap: 8 }}>
              <div className="msg-row">
                <Glow mood={m.mood ?? 'feliz'} size={36} />
                <div className="bubble glow">{m.text}</div>
              </div>
              {m.card && (
                <div style={{ marginLeft: 44 }}>
                  <CardView msg={m} onConfirm={confirmDraft} onCancel={cancelDraft} />
                </div>
              )}
              {m.suggestions && m === msgs[msgs.length - 1] && (
                <div style={{ marginLeft: 44, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {m.suggestions.map((s) => (
                    <button key={s} className="suggest" onClick={() => send(s)}>{s}</button>
                  ))}
                </div>
              )}
            </div>
          ),
        )}
        {typing && (
          <div className="msg-row">
            <Glow mood="surpresa" size={36} />
            <div className="bubble glow typing" aria-label="Glow está digitando"><span /><span /><span /></div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="chat-input">
        <form onSubmit={(e) => { e.preventDefault(); send(text) }}>
          {SpeechRec && (
            <button type="button" className={`round mic ${listening ? 'on' : ''}`} onClick={toggleMic} aria-label={listening ? 'Parar de ouvir' : 'Falar com a Glow'}>
              <Mic size={20} />
            </button>
          )}
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Conte para a Glow o que aconteceu…" aria-label="Mensagem para a Glow" enterKeyHint="send" />
          <button className="round send" type="submit" aria-label="Enviar" disabled={!text.trim()}>
            <SendHorizontal size={20} />
          </button>
        </form>
      </div>
    </div>
  )
}

function CardView({ msg, onConfirm, onCancel }: { msg: Msg; onConfirm: (id: number, d: RegisterDraft) => void; onCancel: (id: number) => void }) {
  const card = msg.card!
  if (card.type === 'sticker') return <Sticker src={stickers[card.sticker]} size={130} tilt="r" className="sticker-pop" />
  if (card.type === 'list')
    return (
      <div className="card" style={{ padding: 14 }}>
        <div className="h3" style={{ marginBottom: 6 }}>{card.title}</div>
        {card.items.map((it, i) => (
          <div className="kv" key={i}>
            <div className="col" style={{ gap: 0 }}>
              <b style={{ fontSize: 15 }}>{it.title}</b>
              {it.subtitle && <span className="small muted">{it.subtitle}</span>}
            </div>
            {it.trailing && <span className="num" style={{ fontSize: 15 }}>{it.trailing}</span>}
          </div>
        ))}
      </div>
    )
  return <ReviewCard key={msg.id} msgId={msg.id} initial={card.draft} resolved={msg.resolved} onConfirm={onConfirm} onCancel={onCancel} />
}

function ReviewCard({ msgId, initial, resolved, onConfirm, onCancel }: { msgId: number; initial: RegisterDraft; resolved?: 'ok' | 'cancel'; onConfirm: (id: number, d: RegisterDraft) => void; onCancel: (id: number) => void }) {
  const { db } = useStore()
  const [d, setD] = useState(initial)
  const [amount, setAmount] = useState(String(initial.amount || ''))
  const locked = !!resolved
  const toggleSvc = (id: string) => {
    const ids = d.serviceIds.includes(id) ? d.serviceIds.filter((s) => s !== id) : [...d.serviceIds, id]
    const total = ids.reduce((s, i) => s + (db.services.find((v) => v.id === i)?.price ?? 0), 0)
    if (d.amountGuessed) setAmount(String(total))
    setD({ ...d, serviceIds: ids })
  }
  const final: RegisterDraft = { ...d, amount: Number(amount.replace(',', '.')) || 0 }
  const shown = locked ? db.services.filter((s) => d.serviceIds.includes(s.id)) : db.services

  return (
    <div className="card" style={{ padding: 14, opacity: resolved === 'cancel' ? 0.55 : 1 }}>
      <div className="row between" style={{ marginBottom: 10 }}>
        <span className="h3">{d.clientName}</span>
        {!d.clientId && !locked && <span className="badge rosa">Nova cliente</span>}
        {resolved === 'ok' && <span className="badge ok"><Check size={12} /> Registrado</span>}
        {resolved === 'cancel' && <span className="badge cinza">Cancelado</span>}
      </div>
      <div className="small muted" style={{ marginBottom: 6 }}>Serviços</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
        {shown.map((s) => (
          <button key={s.id} disabled={locked} className={`chip ${d.serviceIds.includes(s.id) ? 'on' : ''}`} style={{ height: 32, fontSize: 13, padding: '0 12px' }} onClick={() => toggleSvc(s.id)}>
            {s.name}
          </button>
        ))}
      </div>
      <div className="small muted" style={{ marginBottom: 6 }}>Valor</div>
      <input className="input" inputMode="decimal" disabled={locked} value={amount} onChange={(e) => { setAmount(e.target.value); setD((x) => ({ ...x, amountGuessed: false })) }} style={{ height: 44, marginBottom: 12 }} />
      <div className="small muted" style={{ marginBottom: 6 }}>Pagamento</div>
      {locked ? (
        <b>{METHOD_LABEL[d.method]}</b>
      ) : (
        <ChipGroup value={d.method} onChange={(m: PayMethod) => setD((x) => ({ ...x, method: m }))} options={(Object.keys(METHOD_LABEL) as PayMethod[]).map((m) => ({ value: m, label: METHOD_LABEL[m] }))} />
      )}
      {!locked && (
        <div className="grid2" style={{ marginTop: 14 }}>
          <button className="btn outline sm" onClick={() => onCancel(msgId)}><X size={16} /> Cancelar</button>
          <button className="btn primary sm" disabled={!final.serviceIds.length || !final.amount} onClick={() => onConfirm(msgId, final)}><Check size={16} /> Registrar</button>
        </div>
      )}
    </div>
  )
}
