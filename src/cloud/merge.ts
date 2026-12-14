/**
 * Junta as mudanças feitas neste aparelho com as que chegaram da nuvem.
 * Compara cada lado com a última versão sincronizada (base):
 * - listas com `id` (clientes, agenda, pagamentos...) são juntadas item a item;
 * - objetos (ajustes, catálogo) campo a campo;
 * - quando os dois lados mudaram a mesma coisa, vale a deste aparelho.
 */
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

type WithId = { id: string }
const isIdList = (v: unknown): v is WithId[] =>
  Array.isArray(v) && v.every((x) => x && typeof x === 'object' && typeof (x as WithId).id === 'string')
const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)

function mergeList(base: WithId[], local: WithId[], remote: WithId[]): WithId[] {
  const b = new Map(base.map((x) => [x.id, x]))
  const l = new Map(local.map((x) => [x.id, x]))
  const r = new Map(remote.map((x) => [x.id, x]))
  const out: WithId[] = []
  const seen = new Set<string>()
  const pick = (id: string) => {
    if (seen.has(id)) return
    seen.add(id)
    const bi = b.get(id), li = l.get(id), ri = r.get(id)
    if (li && ri) out.push(same(li, bi) ? ri : li)
    else if (li && !ri) {
      // apagado na nuvem: só mantém se aqui foi criado ou mudou depois
      if (!bi || !same(li, bi)) out.push(li)
    } else if (ri && !li) {
      // apagado aqui: só volta se lá mudou depois
      if (!bi || !same(ri, bi)) out.push(ri)
    }
  }
  remote.forEach((x) => pick(x.id))
  local.forEach((x) => pick(x.id))
  return out
}

export function merge3<T>(base: T, local: T, remote: T): T {
  if (same(local, base)) return remote
  if (same(remote, base) || same(local, remote)) return local
  if (isIdList(local) && isIdList(remote)) return mergeList(isIdList(base) ? base : [], local, remote) as T
  if (isPlainObject(local) && isPlainObject(remote)) {
    const b: Record<string, unknown> = isPlainObject(base) ? base : {}
    const out: Record<string, unknown> = {}
    for (const k of new Set([...Object.keys(remote), ...Object.keys(local)])) {
      if (!(k in local) && k in b) {
        if (!same(remote[k], b[k])) out[k] = remote[k]
        continue
      }
      if (!(k in remote) && k in b) {
        if (!same(local[k], b[k])) out[k] = local[k]
        continue
      }
      out[k] = merge3(b[k], local[k], remote[k])
    }
    return out as T
  }
  return local
}
