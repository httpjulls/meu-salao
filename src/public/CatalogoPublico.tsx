import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, CalendarDays, Check, Clock, AtSign, MapPin, MessageCircle, X } from 'lucide-react'
import '../cloud/cloud.css'
import { brand, glow, serviceSticker, stickers } from '../assets'
import { freeSlots, type Busy, type PublicCatalog, type PublicService } from '../cloud/catalog'
import { errorText, supabase } from '../cloud/client'
import type { Category } from '../data/types'
import { addDays, cap, fromISO, longDate, minToTime, money, MONTHS, onlyDigits, today, WEEKDAYS, WEEKDAYS_SHORT, whatsappLink } from '../lib/format'
import { Field, Sheet, Sticker } from '../ui/components'

const CAT_LABEL: Record<Category, string> = { cabelo: 'Cabelo', unhas: 'Unhas', estetica: 'Estética', cilios: 'Cílios' }

const dur = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`)

type Load = { state: 'loading' } | { state: 'missing' } | { state: 'ok'; c: PublicCatalog; busy: Busy[] }

async function fetchCatalog(slug: string): Promise<Load> {
  if (!supabase) return { state: 'missing' }
  const [{ data, error }, busy] = await Promise.all([
    supabase.from('catalogos').select('dados').eq('slug', slug).eq('publicado', true).maybeSingle(),
    supabase.rpc('horarios_ocupados', { p_slug: slug }),
  ])
  if (error || !data) return { state: 'missing' }
  return { state: 'ok', c: data.dados as PublicCatalog, busy: (busy.data as Busy[] | null) ?? [] }
}

function Hours({ c }: { c: PublicCatalog }) {
  return (
    <div className="card flat" style={{ padding: '6px 16px' }}>
      {[1, 2, 3, 4, 5, 6, 0].map((d) => {
        const h = c.horarios[d]
        const isToday = new Date().getDay() === d
        return (
          <div className="kv" key={d} style={isToday ? { fontWeight: 700 } : undefined}>
            <span className={isToday ? '' : 'muted'}>{cap(WEEKDAYS[d])}</span>
            <span>{h?.aberto ? `${minToTime(h.inicio)} às ${minToTime(h.fim)}` : 'Fechado'}</span>
          </div>
        )
      })}
    </div>
  )
}

export default function CatalogoPublico({ slug }: { slug: string }) {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [sel, setSel] = useState<string[]>([])
  const [booking, setBooking] = useState(false)
  const [photo, setPhoto] = useState<string | null>(null)

  const refresh = useCallback(() => fetchCatalog(slug).then(setLoad).catch(() => setLoad({ state: 'missing' })), [slug])
  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    if (load.state === 'ok') {
      document.title = `${load.c.nome} • Agende seu horário`
      document.querySelector('meta[name="description"]')?.setAttribute('content', load.c.bio || `Serviços, preços e horários de ${load.c.nome}.`)
    }
  }, [load])

  if (load.state === 'loading')
    return (
      <div className="app"><div className="empty" style={{ paddingTop: 120 }}><img src={glow.feliz} width={90} className="glow-img glow-float" alt="" /><p className="muted">Carregando…</p></div></div>
    )

  if (load.state === 'missing')
    return (
      <div className="app">
        <div className="empty" style={{ paddingTop: 100 }}>
          <img src={glow.triste} width={110} className="glow-img" alt="Glow triste" />
          <h1 className="h2">Não encontramos esse salão</h1>
          <p className="muted">Confira se o link está certinho. Pode ser também que o catálogo esteja fora do ar no momento.</p>
          <a className="pub-footer" href="/"><img src={brand.icone} alt="" /> Meu Salão</a>
        </div>
      </div>
    )

  const { c, busy } = load
  const chosen = c.servicos.filter((s) => sel.includes(s.id))
  const total = chosen.reduce((s, x) => s + x.price, 0)
  const totalMin = chosen.reduce((s, x) => s + x.durationMin, 0)
  const cats = (Object.keys(CAT_LABEL) as Category[]).filter((k) => c.servicos.some((s) => s.category === k))
  const wa = c.whatsapp ? whatsappLink(c.whatsapp, `Oi! Vi seu catálogo e queria saber mais sobre os horários. 💖`) : ''
  const toggle = (id: string) => setSel((v) => (v.includes(id) ? v.filter((x) => x !== id) : v.length >= 6 ? v : [...v, id]))

  return (
    <div className="app pub">
      <div className="pub-cover">
        {c.capa ? (
          <img className="cover" src={c.capa} alt="" />
        ) : (
          <div className="deco" aria-hidden>
            <img src={stickers.secador} className="sticker tilt" style={{ width: 110, left: '6%', top: 22 }} alt="" />
            <img src={stickers.esmalte} className="sticker tilt-r" style={{ width: 70, left: '44%', top: 12 }} alt="" />
            <img src={stickers.tesoura} className="sticker tilt-r" style={{ width: 104, right: '6%', top: 34 }} alt="" />
          </div>
        )}
      </div>

      <div className="pub-head">
        <div className="logo-circle">{c.logo ? <img src={c.logo} alt={`Logo ${c.nome}`} /> : <img src={glow.feliz} alt="" style={{ objectFit: 'contain', padding: 8 }} />}</div>
        <h1 className="pub-name">{c.nome}</h1>
        {c.bio && <p className="muted" style={{ marginTop: 6, whiteSpace: 'pre-line' }}>{c.bio}</p>}
        <div className="pub-links">
          {wa && <a href={wa} target="_blank" rel="noopener"><MessageCircle size={16} color="#1fa855" /> WhatsApp</a>}
          {c.instagram && <a href={`https://instagram.com/${c.instagram}`} target="_blank" rel="noopener"><AtSign size={16} color="var(--rosa)" /> @{c.instagram}</a>}
          {c.endereco && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.endereco)}`} target="_blank" rel="noopener"><MapPin size={16} color="var(--roxo)" /> Como chegar</a>}
        </div>
        {c.endereco && <p className="small muted" style={{ marginTop: 10 }}>{c.endereco}</p>}
      </div>

      <div className="pub-section">
        <div className="section-title" style={{ marginTop: 28 }}>
          <h2 className="h2">Serviços</h2>
          {c.aceitaPedidos && <span className="small muted">Escolha um ou mais</span>}
        </div>
        {c.servicos.length === 0 && <p className="muted small">Em breve, os serviços aparecem aqui.</p>}
        {cats.map((cat) => (
          <div key={cat} style={{ marginBottom: 16 }}>
            {cats.length > 1 && <div className="overline" style={{ margin: '4px 0 10px' }}>{CAT_LABEL[cat]}</div>}
            {c.servicos.filter((s) => s.category === cat).map((s) => (
              <ServiceRow key={s.id} s={s} c={c} on={sel.includes(s.id)} onToggle={c.aceitaPedidos ? () => toggle(s.id) : undefined} />
            ))}
          </div>
        ))}

        {c.galeria.length > 0 && (
          <>
            <div className="section-title"><h2 className="h2">Trabalhos</h2></div>
            <div className="pub-gallery">
              {c.galeria.map((src) => (
                <button key={src} onClick={() => setPhoto(src)} aria-label="Ver foto"><img src={src} alt="" loading="lazy" /></button>
              ))}
            </div>
          </>
        )}

        <div className="section-title"><h2 className="h2">Horário de funcionamento</h2></div>
        <Hours c={c} />

        <a className="pub-footer" href="/"><img src={brand.icone} alt="" /> Catálogo feito com Meu Salão</a>
      </div>

      <div className="pub-bar">
        {c.aceitaPedidos ? (
          chosen.length ? (
            <button className="btn primary block" onClick={() => setBooking(true)}>
              <CalendarDays size={20} /> Escolher horário • {c.mostrarPrecos ? money(total) : dur(totalMin)}
            </button>
          ) : (
            <button className="btn primary block" disabled>Escolha um serviço para agendar</button>
          )
        ) : wa ? (
          <a className="btn wa block" href={wa} target="_blank" rel="noopener"><MessageCircle size={20} /> Agendar pelo WhatsApp</a>
        ) : null}
      </div>

      {booking && (
        <Booking
          slug={slug}
          c={c}
          busy={busy}
          chosen={chosen}
          onClose={() => setBooking(false)}
          onRefresh={refresh}
          onDone={() => {
            setSel([])
            refresh()
          }}
        />
      )}
      {photo && (
        <div className="lightbox" onClick={() => setPhoto(null)} role="dialog" aria-label="Foto">
          <img src={photo} alt="" />
          <button className="icon-btn" style={{ position: 'fixed', top: 16, right: 16 }} aria-label="Fechar"><X size={20} /></button>
        </div>
      )}
    </div>
  )
}

function ServiceRow({ s, c, on, onToggle }: { s: PublicService; c: PublicCatalog; on: boolean; onToggle?: () => void }) {
  const body = (
    <>
      <Sticker src={serviceSticker(s.name, s.category)} size={44} />
      <div className="grow">
        <div style={{ fontWeight: 700 }}>{s.name}</div>
        <div className="small muted"><Clock size={12} style={{ verticalAlign: -1 }} /> {dur(s.durationMin)}</div>
      </div>
      <b className="num">{c.mostrarPrecos ? money(s.price) : <span className="small muted">consulte</span>}</b>
      {onToggle && <span className="check">{on && <Check size={16} strokeWidth={3} />}</span>}
    </>
  )
  return onToggle ? (
    <button className="svc" aria-pressed={on} onClick={onToggle}>{body}</button>
  ) : (
    <div className="svc">{body}</div>
  )
}

function Booking({ slug, c, busy, chosen, onClose, onRefresh, onDone }: { slug: string; c: PublicCatalog; busy: Busy[]; chosen: PublicService[]; onClose: () => void; onRefresh: () => void; onDone: () => void }) {
  const totalMin = chosen.reduce((s, x) => s + x.durationMin, 0)
  const total = chosen.reduce((s, x) => s + x.price, 0)
  const [step, setStep] = useState<'quando' | 'dados' | 'pronto'>('quando')
  const [nome, setNome] = useState(() => localStorage.getItem('meu-salao:cliente:nome') ?? '')
  const [tel, setTel] = useState(() => localStorage.getItem('meu-salao:cliente:tel') ?? '')
  const [obs, setObs] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  // dias com pelo menos um horário livre
  const days = useMemo(() => {
    const now = new Date(Date.now() + c.antecedenciaHoras * 3600_000)
    const minDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const minMin = now.getHours() * 60 + now.getMinutes()
    const out: { date: string; slots: number[] }[] = []
    for (let i = 0; i <= c.diasAbertos; i++) {
      const date = addDays(today(), i)
      if (date < minDate) continue
      const slots = freeSlots({ date, dow: fromISO(date).getDay(), horarios: c.horarios, busy, duracao: totalMin, agoraMin: date === minDate ? minMin : undefined })
      if (slots.length) out.push({ date, slots })
    }
    return out
  }, [c, busy, totalMin])

  const [picked, setDate] = useState(days[0]?.date ?? '')
  // se o dia escolhido ficou sem vaga depois de atualizar, cai no primeiro com vaga
  const date = days.some((d) => d.date === picked) ? picked : (days[0]?.date ?? '')
  const [time, setTime] = useState<number | null>(null)
  const slots = days.find((d) => d.date === date)?.slots ?? []
  const telOk = onlyDigits(tel).length >= 10 && onlyDigits(tel).length <= 13

  const send = async () => {
    if (time === null) return
    setSending(true)
    setError('')
    const { error: e } = await supabase!.rpc('fazer_pedido', {
      p_slug: slug,
      p_nome: nome.trim(),
      p_telefone: onlyDigits(tel),
      p_servicos: chosen.map((s) => s.id),
      p_data: date,
      p_inicio: time,
      p_observacao: obs.trim(),
    })
    setSending(false)
    if (e) {
      setError(errorText(e))
      if (/horario_ocupado|horario_passou/.test(e.message)) {
        setStep('quando')
        setTime(null)
        onRefresh()
      }
      return
    }
    localStorage.setItem('meu-salao:cliente:nome', nome.trim())
    localStorage.setItem('meu-salao:cliente:tel', tel)
    setStep('pronto')
  }

  const d = date ? fromISO(date) : null
  const whenText = d && time !== null ? `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}, às ${minToTime(time)}` : ''

  if (step === 'pronto')
    return (
      <Sheet open onClose={() => { onDone(); onClose() }}>
        <div className="empty" style={{ paddingTop: 4 }}>
          <div style={{ position: 'relative' }}>
            <img src={glow.feliz} width={96} className="glow-img glow-anim" alt="Glow feliz" />
          </div>
          <h2 className="h2">Pedido enviado!</h2>
          <p className="muted">
            <b>{c.nome}</b> recebeu seu pedido para <b>{whenText}</b>. Assim que for confirmado, você recebe uma mensagem no WhatsApp.
          </p>
          <Sticker src={stickers.confirmacaoEnviada} size={120} className="sticker-pop" />
          {c.whatsapp && (
            <a
              className="btn wa block"
              target="_blank"
              rel="noopener"
              href={whatsappLink(c.whatsapp, `Oi! Acabei de pedir um horário pelo catálogo: ${chosen.map((s) => s.name).join(' + ')} na ${whenText}. Meu nome é ${nome.trim()}. 💖`)}
            >
              <MessageCircle size={20} /> Avisar no WhatsApp
            </a>
          )}
          <button className="btn ghost block" onClick={() => { onDone(); onClose() }}>Fechar</button>
        </div>
      </Sheet>
    )

  return (
    <Sheet open onClose={onClose} title={step === 'quando' ? 'Escolha o dia e o horário' : 'Seus dados'}>
      <div className="card flat small" style={{ marginBottom: 16 }}>
        <b>{chosen.map((s) => s.name).join(' + ')}</b>
        <div className="muted">{dur(totalMin)}{c.mostrarPrecos ? ` • ${money(total)}` : ''}{whenText && step === 'dados' ? ` • ${whenText}` : ''}</div>
      </div>

      {step === 'quando' ? (
        days.length === 0 ? (
          <div className="empty">
            <img src={glow.triste} width={80} className="glow-img" alt="" />
            <p className="muted">Não há horários livres para esse tempo de atendimento nos próximos {c.diasAbertos} dias.</p>
            {c.whatsapp && <a className="btn wa block" href={whatsappLink(c.whatsapp, 'Oi! Queria um horário, mas não achei vaga no catálogo. Tem encaixe? 💖')} target="_blank" rel="noopener"><MessageCircle size={20} /> Pedir encaixe no WhatsApp</a>}
          </div>
        ) : (
          <div className="stack-lg">
            <div className="days" role="radiogroup" aria-label="Dia">
              {days.map(({ date: dt }) => (
                <button key={dt} className={`day ${dt === date ? 'on' : ''}`} onClick={() => { setDate(dt); setTime(null) }} aria-pressed={dt === date}>
                  {WEEKDAYS_SHORT[fromISO(dt).getDay()]}
                  <b>{fromISO(dt).getDate()}</b>
                </button>
              ))}
            </div>
            <div>
              <div className="small muted" style={{ marginBottom: 10, fontWeight: 600 }}>{cap(longDate(date))}</div>
              <div className="times-grid">
                {slots.map((t) => (
                  <button key={t} className="time-btn" aria-pressed={time === t} onClick={() => setTime(t)}>{minToTime(t)}</button>
                ))}
              </div>
            </div>
            {error && <p className="small" style={{ color: '#b4233a', fontWeight: 600 }} role="alert">{error}</p>}
            <button className="btn primary block" disabled={time === null} onClick={() => { setError(''); setStep('dados') }}>Continuar</button>
          </div>
        )
      ) : (
        <div className="stack-lg">
          <Field label="Seu nome">
            <input className="input" value={nome} maxLength={80} autoComplete="name" onChange={(e) => setNome(e.target.value)} placeholder="Nome e sobrenome" />
          </Field>
          <Field label="Seu WhatsApp (com DDD)">
            <input className="input" value={tel} inputMode="tel" autoComplete="tel" onChange={(e) => setTel(e.target.value)} placeholder="(21) 99999-9999" />
          </Field>
          <Field label="Algum recado? (opcional)">
            <textarea className="input" value={obs} maxLength={300} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: tenho alergia a amônia, quero unha amendoada…" />
          </Field>
          {error && <p className="small" style={{ color: '#b4233a', fontWeight: 600 }} role="alert">{error}</p>}
          <p className="tiny muted">Seu nome e WhatsApp vão só para {c.nome}, para confirmar o horário.</p>
          <button className="btn primary block" disabled={sending || nome.trim().length < 2 || !telOk} onClick={send}>
            {sending ? 'Enviando…' : 'Pedir este horário'}
          </button>
          <button className="btn ghost block sm" onClick={() => setStep('quando')}><ArrowLeft size={16} /> Trocar horário</button>
        </div>
      )}
    </Sheet>
  )
}
