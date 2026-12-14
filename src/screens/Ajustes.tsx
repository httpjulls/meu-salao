import { useState } from 'react'
import { useStore } from '../data/store'
import { useApp } from '../ui/AppContext'
import { BackHeader, Field } from '../ui/components'

export default function Ajustes() {
  const { db, update, reset } = useStore()
  const { toast } = useApp()
  const [s, setS] = useState(db.settings)
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <div className="screen">
      <BackHeader title="Ajustes" />
      <div className="stack-lg">
        <Field label="Seu nome"><input className="input" value={s.ownerName} onChange={(e) => setS({ ...s, ownerName: e.target.value })} /></Field>
        <Field label="Nome do salão"><input className="input" value={s.salonName} onChange={(e) => setS({ ...s, salonName: e.target.value })} /></Field>
        <Field label="Meta de faturamento do mês (R$)"><input className="input" type="number" min={0} step={100} value={s.monthlyGoal} onChange={(e) => setS({ ...s, monthlyGoal: Number(e.target.value) })} /></Field>
        <button className="btn primary block" onClick={() => { update((d) => ({ ...d, settings: s })); toast('Ajustes salvos.') }}>Salvar</button>

        <div className="divider" />
        <div className="card flat">
          <b>Seus dados</b>
          <p className="small muted" style={{ margin: '6px 0 12px' }}>
            Nesta primeira versão tudo fica guardado só neste aparelho e funciona sem internet. Apagar remove clientes, agenda, pagamentos, saídas e estoque (inclusive os exemplos). Seu nome, a meta e a tabela de serviços ficam.
          </p>
          {confirmReset ? (
            <div className="grid2">
              <button className="btn outline sm" onClick={() => setConfirmReset(false)}>Manter</button>
              <button className="btn danger sm" onClick={() => { reset(); setConfirmReset(false); toast('Pronto! Seu salão está zerado.') }}>Apagar tudo</button>
            </div>
          ) : (
            <button className="btn danger block sm" onClick={() => setConfirmReset(true)}>Apagar dados e recomeçar</button>
          )}
        </div>
      </div>
    </div>
  )
}
