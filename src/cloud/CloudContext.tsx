import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { useStore } from '../data/store'
import type { DB } from '../data/types'
import { today } from '../lib/format'
import { busyFromAgenda, publicCatalog, type PublicService } from './catalog'
import { errorText, publicOrigin, supabase } from './client'
import { merge3 } from './merge'

/** Pedido de horário feito pela página pública do catálogo. */
export interface Pedido {
  id: string
  nome: string
  telefone: string
  servicos: PublicService[]
  data: string
  inicio: number
  duracao: number
  observacao: string
  status: 'pendente' | 'aceito' | 'recusado'
  created_at: string
}

export type SyncState = 'off' | 'syncing' | 'ok' | 'offline' | 'erro'

interface SyncMeta {
  userId: string
  /** versão da nuvem que este aparelho conhece; 0 = ainda não existe na nuvem */
  versao: number
  /** últimos dados sincronizados (base para juntar mudanças dos dois lados) */
  base: DB | null
}

interface CloudValue {
  configured: boolean
  ready: boolean
  user: User | null
  sync: { state: SyncState; lastAt?: number; error?: string }
  syncNow: () => void
  /** Primeiro login num aparelho que já tem dados próprios e a nuvem também. */
  choice: { remote: DB } | null
  resolveChoice: (keep: 'nuvem' | 'aparelho') => Promise<void>
  publish: { state: 'idle' | 'saving' | 'ok' | 'erro'; error?: string }
  pedidos: Pedido[]
  respondPedido: (id: string, status: 'aceito' | 'recusado') => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<'ok' | 'confirmar-email'>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  recovering: boolean
  updatePassword: (password: string) => Promise<void>
  uploadPhoto: (blob: Blob) => Promise<string>
  removePhoto: (url: string) => Promise<void>
}

const META_KEY = 'meu-salao:sync:v1'
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

function loadMeta(): SyncMeta | null {
  try {
    const raw = localStorage.getItem(META_KEY)
    return raw ? (JSON.parse(raw) as SyncMeta) : null
  } catch {
    return null
  }
}
function saveMeta(m: SyncMeta | null) {
  try {
    if (m) localStorage.setItem(META_KEY, JSON.stringify(m))
    else localStorage.removeItem(META_KEY)
  } catch {
    /* armazenamento cheio: a próxima sincronização refaz */
  }
}

const Ctx = createContext<CloudValue | null>(null)

export function CloudProvider({ children }: { children: ReactNode }) {
  const { db, replace } = useStore()
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(!supabase)
  const [sync, setSync] = useState<CloudValue['sync']>({ state: 'off' })
  const [choice, setChoice] = useState<CloudValue['choice']>(null)
  const [publish, setPublish] = useState<CloudValue['publish']>({ state: 'idle' })
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [recovering, setRecovering] = useState(false)

  const dbRef = useRef(db)
  const userRef = useRef(user)
  useLayoutEffect(() => {
    dbRef.current = db
    userRef.current = user
  }, [db, user])
  const metaRef = useRef<SyncMeta | null>(loadMeta())
  const setMeta = (m: SyncMeta | null) => {
    metaRef.current = m
    saveMeta(m)
  }
  const choiceRef = useRef<{ remote: DB; versao: number } | null>(null)
  const running = useRef(false)
  const again = useRef(false)

  // ---------- login ----------
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setUser((prev) => (prev?.id === session?.user?.id ? prev : (session?.user ?? null)))
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  // ---------- sincronização ----------
  const push = useCallback(async (uid: string, dados: DB, versao: number) => {
    const { data, error } = await supabase!
      .from('saloes')
      .update({ dados, versao: versao + 1, updated_at: new Date().toISOString() })
      .eq('owner_id', uid)
      .eq('versao', versao)
      .select('versao')
    if (error) throw error
    if (!data.length) {
      // outro aparelho salvou antes: busca de novo e junta
      again.current = true
      return
    }
    setMeta({ userId: uid, versao: versao + 1, base: dados })
  }, [])

  const create = useCallback(async (uid: string, dados: DB) => {
    const { error } = await supabase!.from('saloes').insert({ owner_id: uid, dados, versao: 1 })
    if (error) {
      if (error.code === '23505') {
        setMeta(null)
        again.current = true
        return
      }
      throw error
    }
    setMeta({ userId: uid, versao: 1, base: dados })
  }, [])

  /** Troca os dados locais pelos da nuvem, se ninguém mexeu no app enquanto buscava. */
  const apply = useCallback(
    (snapshot: DB, next: DB) => {
      if (dbRef.current !== snapshot) {
        again.current = true
        return false
      }
      if (!same(next, snapshot)) {
        dbRef.current = next
        replace(next)
      }
      return true
    },
    [replace],
  )

  const step = useCallback(async () => {
    const sb = supabase!
    const uid = userRef.current!.id
    const local = dbRef.current
    const meta = metaRef.current

    if (choiceRef.current) return

    // primeiro login neste aparelho
    if (!meta || meta.userId !== uid) {
      const { data, error } = await sb.from('saloes').select('dados, versao').eq('owner_id', uid).maybeSingle()
      if (error) throw error
      if (!data) {
        if (!local.settings.onboarded) setMeta({ userId: uid, versao: 0, base: null })
        else await create(uid, local)
        return
      }
      const remote = data.dados as DB
      if (!local.settings.onboarded || same(local, remote)) {
        if (apply(local, remote)) setMeta({ userId: uid, versao: data.versao, base: remote })
        return
      }
      choiceRef.current = { remote, versao: data.versao }
      setChoice({ remote })
      return
    }

    // ainda não existe na nuvem (entrou antes de terminar o cadastro)
    if (meta.versao === 0) {
      if (local.settings.onboarded) await create(uid, local)
      return
    }

    const { data: head, error } = await sb.from('saloes').select('versao').eq('owner_id', uid).maybeSingle()
    if (error) throw error
    if (!head) {
      setMeta({ userId: uid, versao: 0, base: null })
      again.current = true
      return
    }
    const dirty = !same(local, meta.base)
    if (head.versao === meta.versao) {
      if (dirty) await push(uid, local, meta.versao)
      return
    }
    const { data: full, error: e2 } = await sb.from('saloes').select('dados, versao').eq('owner_id', uid).single()
    if (e2) throw e2
    const remote = full.dados as DB
    const merged = dirty && meta.base ? merge3(meta.base, local, remote) : remote
    if (!apply(local, merged)) return
    // a base passa a ser a versão da nuvem: se o envio for recusado, só as
    // mudanças deste aparelho contam como locais na próxima tentativa
    setMeta({ userId: uid, versao: full.versao, base: remote })
    if (!same(merged, remote)) await push(uid, merged, full.versao)
  }, [apply, create, push])

  const loadPedidos = useCallback(async () => {
    if (!dbRef.current.catalogo) return
    const { data, error } = await supabase!
      .from('pedidos')
      .select('id, nome, telefone, servicos, data, inicio, duracao, observacao, status, created_at')
      .eq('status', 'pendente')
      .order('data')
      .order('inicio')
    if (!error && data) setPedidos((prev) => (same(prev, data) ? prev : (data as Pedido[])))
  }, [])

  const cycle = useCallback(async () => {
    if (!supabase || !userRef.current) return
    if (running.current) {
      again.current = true
      return
    }
    if (!navigator.onLine) {
      setSync((s) => ({ ...s, state: 'offline' }))
      return
    }
    running.current = true
    setSync((s) => ({ ...s, state: 'syncing' }))
    try {
      let rounds = 0
      do {
        again.current = false
        await step()
      } while (again.current && ++rounds < 5)
      await loadPedidos()
      setSync({ state: 'ok', lastAt: Date.now() })
    } catch (e) {
      setSync((s) => ({ ...s, state: navigator.onLine ? 'erro' : 'offline', error: errorText(e) }))
    } finally {
      running.current = false
    }
  }, [step, loadPedidos])

  // ao entrar/sair da conta
  useEffect(() => {
    if (!user) {
      setSync({ state: 'off' })
      setPedidos([])
      return
    }
    cycle()
  }, [user, cycle])

  // depois de cada mudança, envia em seguida (agrupando mudanças em sequência)
  useEffect(() => {
    if (!user) return
    const meta = metaRef.current
    if (!meta || meta.userId !== user.id || same(db, meta.base)) return
    const t = window.setTimeout(cycle, 1500)
    return () => window.clearTimeout(t)
  }, [db, user, cycle])

  // busca novidades de outros aparelhos e novos pedidos
  useEffect(() => {
    if (!user) return
    const onWake = () => document.visibilityState === 'visible' && cycle()
    const id = window.setInterval(onWake, 45_000)
    document.addEventListener('visibilitychange', onWake)
    window.addEventListener('online', onWake)
    window.addEventListener('focus', onWake)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onWake)
      window.removeEventListener('online', onWake)
      window.removeEventListener('focus', onWake)
    }
  }, [user, cycle])

  const resolveChoice = useCallback(
    async (keep: 'nuvem' | 'aparelho') => {
      const c = choiceRef.current
      const uid = userRef.current?.id
      if (!c || !uid) return
      choiceRef.current = null
      setChoice(null)
      if (keep === 'nuvem') {
        dbRef.current = c.remote
        replace(c.remote)
        setMeta({ userId: uid, versao: c.versao, base: c.remote })
      } else {
        // este aparelho vira a versão oficial
        setMeta({ userId: uid, versao: c.versao, base: c.remote })
      }
      await cycle()
    },
    [replace, cycle],
  )

  // ---------- catálogo público ----------
  const lastPublished = useRef<string>('')
  const day = today()
  const payload = useMemo(() => {
    if (!db.catalogo) return null
    return {
      slug: db.catalogo.slug,
      publicado: db.catalogo.publicado,
      dados: publicCatalog(db, db.catalogo),
      ocupados: busyFromAgenda(db, db.catalogo.diasAbertos),
      day,
    }
  }, [db, day])

  useEffect(() => {
    if (!supabase || !user || !payload) return
    const meta = metaRef.current
    if (!meta || meta.userId !== user.id || choice) return
    const key = user.id + JSON.stringify(payload)
    if (key === lastPublished.current) return
    const t = window.setTimeout(async () => {
      setPublish({ state: 'saving' })
      const { slug, publicado, dados, ocupados } = payload
      const { error } = await supabase!
        .from('catalogos')
        .upsert({ owner_id: user.id, slug, publicado, dados, ocupados, updated_at: new Date().toISOString() }, { onConflict: 'owner_id' })
      if (error) setPublish({ state: 'erro', error: errorText(error) })
      else {
        lastPublished.current = key
        setPublish({ state: 'ok' })
      }
    }, 1200)
    return () => window.clearTimeout(t)
  }, [payload, user, choice, sync.lastAt])

  const respondPedido = useCallback(async (id: string, status: 'aceito' | 'recusado') => {
    // só responde se ainda estiver pendente (evita aceitar duas vezes em dois aparelhos)
    const { data, error } = await supabase!.from('pedidos').update({ status }).eq('id', id).eq('status', 'pendente').select('id')
    if (error) throw new Error(errorText(error))
    setPedidos((p) => p.filter((x) => x.id !== id))
    if (!data.length) throw new Error('Esse pedido já foi respondido em outro aparelho.')
  }, [])

  // ---------- conta ----------
  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw new Error(errorText(error))
  }, [])
  const signUp = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase!.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: publicOrigin } })
    if (error) throw new Error(errorText(error))
    return data.session ? 'ok' : 'confirmar-email'
  }, [])
  const signOut = useCallback(async () => {
    await supabase!.auth.signOut()
    setMeta(null)
    choiceRef.current = null
    setChoice(null)
    lastPublished.current = ''
    setPublish({ state: 'idle' })
  }, [])
  const resetPassword = useCallback(async (email: string) => {
    const { error } = await supabase!.auth.resetPasswordForEmail(email.trim(), { redirectTo: publicOrigin })
    if (error) throw new Error(errorText(error))
  }, [])
  const updatePassword = useCallback(async (password: string) => {
    const { error } = await supabase!.auth.updateUser({ password })
    if (error) throw new Error(errorText(error))
    setRecovering(false)
  }, [])

  // ---------- fotos ----------
  const uploadPhoto = useCallback(async (blob: Blob) => {
    const uid = userRef.current?.id
    if (!supabase || !uid) throw new Error('Entre na sua conta para enviar fotos.')
    const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg'
    const path = `${uid}/${crypto.randomUUID()}.${ext}`
    const { error } = await supabase.storage.from('catalogo').upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false })
    if (error) throw new Error(errorText(error))
    return supabase.storage.from('catalogo').getPublicUrl(path).data.publicUrl
  }, [])
  const removePhoto = useCallback(async (url: string) => {
    const uid = userRef.current?.id
    const marker = '/storage/v1/object/public/catalogo/'
    const i = url.indexOf(marker)
    if (!supabase || !uid || i < 0) return
    const path = decodeURIComponent(url.slice(i + marker.length))
    if (path.startsWith(uid + '/')) await supabase.storage.from('catalogo').remove([path])
  }, [])

  const value = useMemo<CloudValue>(
    () => ({
      configured: !!supabase,
      ready,
      user,
      sync,
      syncNow: () => void cycle(),
      choice,
      resolveChoice,
      publish,
      pedidos,
      respondPedido,
      signIn,
      signUp,
      signOut,
      resetPassword,
      recovering,
      updatePassword,
      uploadPhoto,
      removePhoto,
    }),
    [ready, user, sync, cycle, choice, resolveChoice, publish, pedidos, respondPedido, signIn, signUp, signOut, resetPassword, recovering, updatePassword, uploadPhoto, removePhoto],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCloud() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useCloud fora do CloudProvider')
  return v
}
