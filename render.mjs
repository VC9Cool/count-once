import { readFileSync, writeFileSync } from 'node:fs'
import { snapshot, balances, times } from './case.mjs'
import { decimal, reconcile } from './ledger.mjs'
import { queries } from './questions.mjs'

const file = name => new URL(name, import.meta.url)
const read = name => readFileSync(file(name), 'utf8')
const proofs = JSON.parse(read('pack/results.json'))
const rules = {}
for (const [name, query] of Object.entries(queries)) {
  const [title, ...notes] = read('rules/' + name + '.md').trim().split('\n\n')
  rules[name] = { title: title.slice(2), notes, query, ...proofs[name] }
}
const views = {}
for (const at of times) {
  const snap = snapshot(at)
  views[at] = {}
  for (const scope of ['Project', 'Desk', 'Reserve']) {
    const { lines, total } = reconcile(snap, scope)
    const balance = row => scope === 'Project' ? BigInt(row.Desk) + BigInt(row.Reserve) : BigInt(row[scope])
    const opening = balance(balances.open), closing = balance(balances[at])
    if (closing - opening !== total.movement) throw Error('Unexplained difference')
    const rows = lines.map(({id, reason, rule, delta}, i) => {
      const { from, to, atoms, contract, status } = snap.events[i]
      const net = ['work','cost'].includes(reason) ? delta : 0n
      return { id, reason, rule, from, to, contract, status,
        amount: decimal(atoms), delta: decimal(delta), net: decimal(net) }
    })
    const totals = { ...total, opening, closing, gap: total.movement - total.net }
    views[at][scope] = { rows, ...Object.fromEntries(Object.entries(totals).map(([k,v]) => [k, decimal(v)])) }
  }
}
const data = JSON.stringify({views, rules}).replaceAll('<', '\\u003c')
const output = read('page.html.in').replace('/*EVIDENCE*/', () => data)
if(process.argv.includes('--check')) {
  if (read('index.html') !== output) throw Error('Run node render.mjs to refresh the offline edition')
} else writeFileSync(file('index.html'), output)
