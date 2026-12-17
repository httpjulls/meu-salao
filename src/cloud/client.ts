import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Cliente do Supabase. Fica `null` enquanto a nuvem não estiver configurada. */
export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null

export const cloudConfigured = !!supabase

/**
 * Endereço público do site. No navegador é o próprio endereço da página; no app Android
 * a página roda em https://localhost, então usa VITE_PUBLIC_URL (ex.: https://meusalao.vercel.app).
 */
const envPublicUrl = import.meta.env.VITE_PUBLIC_URL as string | undefined
const isNativeApp = !!(window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
export const publicOrigin = (envPublicUrl || location.origin).replace(/\/+$/, '')
/** Endereço para onde os e-mails de login voltam. No app sem VITE_PUBLIC_URL, fica a "Site URL" do Supabase. */
export const authRedirect = envPublicUrl || !isNativeApp ? publicOrigin : undefined
export const publicHost = publicOrigin.replace(/^https?:\/\//, '')

/** Endereço público do catálogo, ex.: https://meusalao.vercel.app/studio-da-ana */
export const catalogUrl = (slug: string) => `${publicOrigin}/${slug}`

/** Mensagens de erro em português para o que vem do Supabase. */
export function errorText(e: unknown): string {
  const m = (e as { message?: string; code?: string })?.message ?? String(e)
  const code = (e as { code?: string })?.code
  if (code === '23505' || /duplicate key/.test(m)) return 'Esse link já está em uso por outro salão. Escolha outro.'
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.'
  if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
  if (/User already registered/i.test(m)) return 'Esse e-mail já tem conta. Use "Entrar".'
  if (/Password should be/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (/rate limit/i.test(m)) return 'Muitas tentativas seguidas. Espere um pouco e tente de novo.'
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sem conexão com a internet.'
  const map: Record<string, string> = {
    catalogo_indisponivel: 'Este catálogo não está disponível no momento.',
    pedidos_desligados: 'Este salão não está recebendo pedidos pelo catálogo agora.',
    nome_invalido: 'Escreva seu nome.',
    telefone_invalido: 'Confira o número de WhatsApp, com DDD.',
    servicos_invalidos: 'Algum serviço mudou. Atualize a página e escolha de novo.',
    data_invalida: 'Escolha uma data mais próxima.',
    horario_passou: 'Esse horário já passou ou está muito em cima. Escolha outro.',
    dia_fechado: 'O salão não abre nesse dia.',
    fora_do_expediente: 'Esse horário fica fora do expediente.',
    horario_ocupado: 'Esse horário acabou de ser reservado. Escolha outro.',
    muitos_pedidos: 'Você já tem pedidos aguardando resposta. Espere o salão confirmar.',
  }
  for (const k of Object.keys(map)) if (m.includes(k)) return map[k]
  return 'Algo deu errado. Tente de novo em instantes.'
}
