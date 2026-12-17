import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// meusalao.app/<link-do-salao> abre o catálogo público; a raiz abre o app.
const slug = decodeURIComponent(location.pathname).replace(/^\/+|\/+$/g, '').toLowerCase()
const isCatalog = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug)

const App = lazy(() => import('./App.tsx'))
const CatalogoPublico = lazy(() => import('./public/CatalogoPublico.tsx'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={null}>{isCatalog ? <CatalogoPublico slug={slug} /> : <App />}</Suspense>
  </StrictMode>,
)

// No app Android (Capacitor) os arquivos já vêm dentro do APK, então não precisa do service worker.
const isNativeApp = !!(window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()

if ('serviceWorker' in navigator && import.meta.env.PROD && !isNativeApp) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
