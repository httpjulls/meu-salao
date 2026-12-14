import { CalendarDays, Home, LayoutGrid, Users } from 'lucide-react'
import { glow } from './assets'
import { StoreProvider, useStore } from './data/store'
import { AppProvider, useApp, type Tab } from './ui/AppContext'
import { TimerProvider } from './ui/TimerContext'
import Welcome from './screens/Welcome'
import HomeScreen from './screens/Home'
import Agenda from './screens/Agenda'
import GlowChat from './screens/GlowChat'
import Clientes from './screens/Clientes'
import ClienteDetalhe from './screens/ClienteDetalhe'
import Mais from './screens/Mais'
import Financas from './screens/Financas'
import Estoque from './screens/Estoque'
import TimerQuimica from './screens/TimerQuimica'
import Servicos from './screens/Servicos'
import Ajustes from './screens/Ajustes'
import MeuCatalogo from './screens/MeuCatalogo'
import Conta, { CloudSheets } from './screens/Conta'
import { CloudProvider } from './cloud/CloudContext'
import Preco from './screens/Preco'
import Compras from './screens/Compras'
import Crescimento from './screens/Crescimento'
import Mei from './screens/Mei'
import Espera from './screens/Espera'
import Horarios from './screens/Horarios'
import Mensagens from './screens/Mensagens'
import { Checklist, ContaRapida, Esterilizacao, Mistura } from './screens/Rotina'
import { Campanhas, Posts } from './screens/Divulgacao'

function TabBar() {
  const { tab, setTab } = useApp()
  const item = (t: Tab, label: string, Icon: typeof Home) => (
    <button className={`tab ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)} aria-current={tab === t ? 'page' : undefined}>
      <Icon size={22} strokeWidth={tab === t ? 2.4 : 2} />
      {label}
    </button>
  )
  return (
    <nav className="tabbar" aria-label="Navegação principal">
      {item('inicio', 'Início', Home)}
      {item('agenda', 'Agenda', CalendarDays)}
      <button className={`tab tab-glow ${tab === 'glow' ? 'on' : ''}`} onClick={() => setTab('glow')} aria-label="Glow, sua assistente">
        <div className="orb">
          <img src={glow.feliz} alt="" />
        </div>
        Glow
      </button>
      {item('clientes', 'Clientes', Users)}
      {item('mais', 'Mais', LayoutGrid)}
    </nav>
  )
}

function Router() {
  const { db } = useStore()
  const { tab, stack } = useApp()
  if (!db.settings.onboarded)
    return (
      <>
        <Welcome />
        <CloudSheets />
      </>
    )

  const top = stack[stack.length - 1]
  let screen
  if (top) {
    switch (top.name) {
      case 'cliente': screen = <ClienteDetalhe id={top.id} />; break
      case 'financas': screen = <Financas />; break
      case 'estoque': screen = <Estoque />; break
      case 'timer': screen = <TimerQuimica />; break
      case 'servicos': screen = <Servicos />; break
      case 'ajustes': screen = <Ajustes />; break
      case 'catalogo': screen = <MeuCatalogo />; break
      case 'nuvem': screen = <Conta />; break
      case 'preco': screen = <Preco />; break
      case 'compras': screen = <Compras />; break
      case 'crescimento': screen = <Crescimento />; break
      case 'mei': screen = <Mei />; break
      case 'espera': screen = <Espera />; break
      case 'horarios': screen = <Horarios />; break
      case 'mensagens': screen = <Mensagens />; break
      case 'conta': screen = <ContaRapida />; break
      case 'mistura': screen = <Mistura />; break
      case 'checklist': screen = <Checklist />; break
      case 'esterilizacao': screen = <Esterilizacao />; break
      case 'posts': screen = <Posts />; break
      case 'campanhas': screen = <Campanhas />; break
    }
  } else {
    screen = {
      inicio: <HomeScreen />,
      agenda: <Agenda />,
      glow: <GlowChat />,
      clientes: <Clientes />,
      mais: <Mais />,
    }[tab]
  }
  return (
    <>
      <main key={top ? JSON.stringify(top) : tab}>{screen}</main>
      <TabBar />
      <CloudSheets />
    </>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <CloudProvider>
        <AppProvider>
          <TimerProvider>
            <div className="app">
              <Router />
            </div>
          </TimerProvider>
        </AppProvider>
      </CloudProvider>
    </StoreProvider>
  )
}
