import { useEffect, useState } from 'react'
import { CloudOff, Eye, EyeOff, LogOut, RefreshCw, Smartphone, Cloud, CheckCircle2, WifiOff, AlertTriangle } from 'lucide-react'
import '../cloud/cloud.css'
import { useCloud, type SyncState } from '../cloud/CloudContext'
import { useApp } from '../ui/AppContext'
import { BackHeader, Field, Glow, Sheet } from '../ui/components'

function ago(ts?: number) {
  if (!ts) return ''
  const min = Math.round((Date.now() - ts) / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  return `há ${Math.round(min / 60)} h`
}

export function SyncPill({ state, lastAt }: { state: SyncState; lastAt?: number }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => tick((x) => x + 1), 30_000)
    return () => window.clearInterval(id)
  }, [])
  if (state === 'syncing') return <span className="sync-pill wait"><RefreshCw size={14} className="spin" /> Sincronizando</span>
  if (state === 'offline') return <span className="sync-pill warn"><WifiOff size={14} /> Sem internet</span>
  if (state === 'erro') return <span className="sync-pill warn"><AlertTriangle size={14} /> Não sincronizou</span>
  if (state === 'ok') return <span className="sync-pill ok"><CheckCircle2 size={14} /> Sincronizado {ago(lastAt)}</span>
  return <span className="sync-pill wait"><CloudOff size={14} /> Só neste aparelho</span>
}

/** Formulário de entrar / criar conta (usado aqui e nas boas-vindas). */
export function LoginForm({ startWith = 'entrar' }: { startWith?: 'entrar' | 'criar' }) {
  const { signIn, signUp, resetPassword } = useCloud()
  const [mode, setMode] = useState<'entrar' | 'criar'>(startWith)
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim())
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setInfo('')
    setBusy(true)
    try {
      if (mode === 'entrar') await signIn(email, pass)
      else if ((await signUp(email, pass)) === 'confirmar-email')
        setInfo(`Enviamos um link de confirmação para ${email.trim()}. Abra o e-mail, toque no link e depois entre aqui.`)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const forgot = async () => {
    setError('')
    setInfo('')
    if (!validEmail) return setError('Escreva seu e-mail acima e toque de novo em "Esqueci minha senha".')
    try {
      await resetPassword(email)
      setInfo('Enviamos um link para criar uma nova senha. Confira seu e-mail.')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <form className="stack-lg" onSubmit={submit}>
      <div className="tabs" style={{ margin: 0 }}>
        <button type="button" className={mode === 'entrar' ? 'on' : ''} onClick={() => setMode('entrar')}>Entrar</button>
        <button type="button" className={mode === 'criar' ? 'on' : ''} onClick={() => setMode('criar')}>Criar conta</button>
      </div>
      <Field label="E-mail">
        <input className="input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" />
      </Field>
      <Field label={mode === 'criar' ? 'Crie uma senha (mínimo 6 caracteres)' : 'Senha'}>
        <div style={{ position: 'relative' }}>
          <input
            className="input"
            type={show ? 'text' : 'password'}
            autoComplete={mode === 'criar' ? 'new-password' : 'current-password'}
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            style={{ paddingRight: 52 }}
          />
          <button type="button" className="icon-btn ghost" style={{ position: 'absolute', right: 3, top: 3 }} onClick={() => setShow(!show)} aria-label={show ? 'Esconder senha' : 'Mostrar senha'}>
            {show ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>
      </Field>
      {error && <p className="small" style={{ color: '#b4233a', fontWeight: 600 }} role="alert">{error}</p>}
      {info && <div className="card lima-claro small" style={{ fontWeight: 600 }} role="status">{info}</div>}
      <button className="btn primary block" disabled={busy || !validEmail || pass.length < 6}>
        {busy ? 'Aguarde…' : mode === 'entrar' ? 'Entrar' : 'Criar minha conta'}
      </button>
      {mode === 'entrar' && <button type="button" className="btn ghost block sm" onClick={forgot}>Esqueci minha senha</button>}
    </form>
  )
}

export default function Conta() {
  const cloud = useCloud()
  const { toast } = useApp()

  if (!cloud.configured)
    return (
      <div className="screen">
        <BackHeader title="Conta e nuvem" />
        <div className="card row top">
          <Glow mood="surpresa" size={64} />
          <div className="grow">
            <b>A nuvem ainda não foi ligada</b>
            <p className="small muted" style={{ marginTop: 6 }}>
              Por enquanto seus dados ficam só neste aparelho. Assim que a conta do Meu Salão na nuvem estiver configurada, você entra aqui com e-mail e senha.
            </p>
          </div>
        </div>
      </div>
    )

  if (!cloud.user)
    return (
      <div className="screen">
        <BackHeader title="Conta e nuvem" />
        <div className="row top" style={{ marginBottom: 20 }}>
          <Glow mood="feliz" size={72} float />
          <div className="bubble glow" style={{ maxWidth: 'none' }}>
            Com uma conta, seus dados ficam guardados na nuvem, você usa o app no celular e no computador e pode publicar seu <b>catálogo online</b>.
          </div>
        </div>
        <LoginForm />
      </div>
    )

  return (
    <div className="screen">
      <BackHeader title="Conta e nuvem" />
      <div className="card stack">
        <div className="row">
          <div className="list-ico roxo"><Cloud size={20} /></div>
          <div className="grow">
            <div className="small muted">Conectada como</div>
            <b className="ellipsis" style={{ display: 'block' }}>{cloud.user.email}</b>
          </div>
        </div>
        <div className="row between">
          <SyncPill state={cloud.sync.state} lastAt={cloud.sync.lastAt} />
          <button className="btn soft sm" onClick={cloud.syncNow} disabled={cloud.sync.state === 'syncing'}><RefreshCw size={16} /> Sincronizar</button>
        </div>
        {cloud.sync.state === 'erro' && cloud.sync.error && <p className="small" style={{ color: '#b04414' }}>{cloud.sync.error}</p>}
      </div>
      <div className="card flat" style={{ marginTop: 14 }}>
        <div className="row top">
          <Smartphone size={20} color="var(--roxo)" style={{ flex: 'none', marginTop: 2 }} />
          <p className="small muted">
            Tudo o que você faz no app é salvo neste aparelho na hora e enviado para a nuvem quando tem internet. Para usar em outro celular ou no computador, é só abrir o app lá e entrar com o mesmo e-mail.
          </p>
        </div>
      </div>
      <button className="btn outline block" style={{ marginTop: 20 }} onClick={async () => { await cloud.signOut(); toast('Você saiu da conta. Os dados continuam neste aparelho.') }}>
        <LogOut size={18} /> Sair da conta
      </button>
    </div>
  )
}

/** Avisos da nuvem que podem aparecer em qualquer tela. */
export function CloudSheets() {
  const cloud = useCloud()
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const { toast } = useApp()
  return (
    <>
      <Sheet open={!!cloud.choice} onClose={() => {}} title="Qual versão você quer usar?">
        <div className="row top" style={{ marginBottom: 16 }}>
          <Glow mood="surpresa" size={60} />
          <p className="small muted">
            Sua conta já tem dados salvos na nuvem, e este aparelho também tem os dele. Escolha qual vale daqui para frente. A outra versão será substituída.
          </p>
        </div>
        <div className="stack">
          <button className="btn primary block" onClick={() => cloud.resolveChoice('nuvem')}><Cloud size={20} /> Usar os dados da nuvem</button>
          <button className="btn outline block" onClick={() => cloud.resolveChoice('aparelho')}><Smartphone size={20} /> Usar os deste aparelho</button>
        </div>
      </Sheet>
      <Sheet open={cloud.recovering} onClose={() => {}} title="Crie uma nova senha">
        <div className="stack-lg">
          <Field label="Nova senha (mínimo 6 caracteres)">
            <input className="input" type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
          </Field>
          {err && <p className="small" style={{ color: '#b4233a' }}>{err}</p>}
          <button
            className="btn primary block"
            disabled={pass.length < 6}
            onClick={async () => {
              try {
                await cloud.updatePassword(pass)
                setPass('')
                toast('Senha atualizada!')
              } catch (e) {
                setErr((e as Error).message)
              }
            }}
          >
            Salvar nova senha
          </button>
        </div>
      </Sheet>
    </>
  )
}
