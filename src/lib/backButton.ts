/**
 * Botão "voltar" do Android (no app instalado pelo APK).
 *
 * Cada parte do app que sabe "voltar" registra uma função aqui. Ao apertar voltar,
 * a última registrada é chamada primeiro (ex.: uma janela aberta fecha antes de a tela voltar).
 * A função devolve `true` se tratou o voltar. Se ninguém tratar, o app vai para segundo plano,
 * como os outros apps do Android fazem na tela inicial.
 */
type BackHandler = () => boolean

const handlers: BackHandler[] = []

export function onBack(handler: BackHandler): () => void {
  handlers.push(handler)
  return () => {
    const i = handlers.lastIndexOf(handler)
    if (i >= 0) handlers.splice(i, 1)
  }
}

const isNative = () => !!(window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()

let started = false

/** Liga o botão voltar do Android. No navegador não faz nada. */
export async function setupNativeBackButton() {
  if (started || !isNative()) return
  started = true
  const { App } = await import('@capacitor/app')
  await App.addListener('backButton', () => {
    for (let i = handlers.length - 1; i >= 0; i--) if (handlers[i]()) return
    void App.minimizeApp()
  })
}
