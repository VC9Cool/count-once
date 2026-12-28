// Simplified snapshot schema for the fictional Quay fixture. All amounts are integer atoms.
export const unit = {network: 'quay', contract: 'quay-credit'}
const owners = ['Desk', 'Reserve']
const owned = name => owners.includes(name)
export const key = r => [r.network, r.tx, r.log].join('/')
const sameTransfer = (a, b) => ['contract', 'from', 'to', 'atoms'].every(k => a[k] === b[k])

export function decimal(atoms) {
  const n = BigInt(atoms)
  const s = (n < 0n ? -n : n).toString().padStart(7, '0')
  const fraction = s.slice(-6).replace(/0+$/, '').padEnd(2, '0')
  return (n < 0n ? '-' : '') + s.slice(0, -6) + '.' + fraction
}

function classify(row, documents) {
  const incoming = owned(row.to)
  if (incoming && owned(row.from)) return ['sweep', 'boundary']
  if (!incoming && !owned(row.from)) return ['outside', 'boundary']
  const records = documents.filter(d => key(d) === key(row))
  if (records.length === 1 && sameTransfer(row, records[0])) {
    const kind = records[0].kind
    if (incoming && kind === 'work') return ['work', 'evidence']
    if (incoming && kind === 'refund') return ['refund', 'recovery']
    if (!incoming && kind === 'cost') return ['cost', 'recovery']
  }
  return ['unassigned', 'evidence']
}

export function reconcile({events, documents}, scope = 'Project') {
  if (scope !== 'Project' && !owned(scope)) throw Error('Unknown scope')
  const includes = name => scope === 'Project' ? owned(name) : name === scope
  const seen = new Map(), conflicts = new Set()
  for (const e of events) {
    if (!/^\d+$/.test(e.atoms) || typeof e.atoms !== 'string') throw Error('Expected decimal atom string')
    const first = seen.get(key(e))
    if (!first) seen.set(key(e), e)
    else if (!sameTransfer(first, e) || first.status !== e.status) conflicts.add(key(e))
  }
  const total = {work: 0n, cost: 0n, refund: 0n, sweep: 0n, unassigned: 0n, movement: 0n}
  const counted = new Set()
  const lines = events.map(e => {
    const id = key(e)
    const omit = (reason, rule) => ({id, reason, rule, delta: 0n})
    if (conflicts.has(id)) return omit('conflict', 'identity')
    if (counted.has(id)) return omit('duplicate', 'identity')
    counted.add(id)
    if (e.network !== unit.network || e.contract !== unit.contract) return omit('other asset', 'asset')
    if (e.status !== 'final') return omit(e.status, 'finality')
    const [reason, rule] = classify(e, documents)
    const delta = BigInt(e.atoms) * (BigInt(includes(e.to)) - BigInt(includes(e.from)))
    if (reason !== 'outside') total[reason] += delta
    total.movement += delta
    return {id, reason, rule, delta}
  })
  total.net = total.work + total.cost
  return {lines, total, complete: !conflicts.size}
}
