import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { snapshot, times, balances } from '../case.mjs'
import { queries, requireRule } from '../questions.mjs'
import { reconcile, decimal } from '../ledger.mjs'

const first = () => snapshot('09:00')
const sum = xs => xs.reduce((a, b) => a + b, 0n)
const expected = [
  ['10.00', '9.65', '0.25', '10.70'],
  ['10.25', '9.90', '0.00', '10.70'],
  ['14.25', '13.90', '0.00', '14.70']
]

for (const [i, time] of times.entries()) {
  test(time + ' • independent counts for both wallets and their union', () => {
    const snap = snapshot(time)
    const {total: p, complete} = reconcile(snap)
    assert.equal(complete, true)
    assert.deepEqual([p.work, p.net, p.unassigned, p.movement].map(decimal), expected[i])
    assert.equal(p.sweep, 0n)
    const wallets = Object.keys(balances.open).map(w => {
      const {total: t} = reconcile(snap, w)
      assert.equal(t.movement, BigInt(balances[time][w]) - BigInt(balances.open[w]))
      assert.equal(t.net + t.refund + t.unassigned + t.sweep, t.movement)
      return t
    })
    for (const field of Object.keys(p)) assert.equal(sum(wallets.map(w => w[field])), p[field], field)
  })
}
test('only the match changes at 09:30', () => {
  assert.deepEqual(first().events, snapshot('09:30').events)
  assert.deepEqual(snapshot('09:30').documents, snapshot('10:00').documents)
  assert.deepEqual(reconcile(first()).lines.map(x => x.reason),
    ['work', 'work', 'duplicate', 'sweep', 'refund', 'cost', 'unassigned', 'pending',
      'other asset', 'other asset', 'removed'])
})
test('changing the ticker alone cannot change an amount', () => {
  const s = first()
  s.events.forEach(e => { e.symbol = 'OTHER' })
  assert.deepEqual(reconcile(s), reconcile(first()))
})
test('same transaction and log on another network is independent', () => {
  const {lines} = reconcile(first())
  assert.notEqual(lines[0].id, lines[9].id)
  assert.equal(lines[0].id, lines[2].id)
  assert.notEqual(lines[0].id, lines[1].id)
})
test('different reports for one key withhold both copies in either order', () => {
  const s = first()
  s.events[2].atoms = '7250001'
  const r = reconcile(s)
  assert.equal(r.complete, false)
  assert.equal(r.lines.filter(x => x.reason === 'conflict').length, 2)
  assert.equal(r.total.work, 2750000n)
  s.events.reverse()
  assert.deepEqual(reconcile(s).total, r.total)
})
test('a repeated evidence document makes attribution ambiguous, not movement', () => {
  const s = first()
  s.documents.push({...s.documents[1]})
  const {total} = reconcile(s)
  assert.equal(total.work, 7250000n)
  assert.equal(total.movement, 10700000n)
})
test('match each field, including the individual recipient and one atom', () => {
  for (const key of ['network', 'contract', 'tx', 'log', 'from', 'to', 'atoms', 'kind']) {
    const s = first()
    s.documents[1][key] = key === 'atoms' ? '2750001' : key === 'kind' ? 'cost' : 'changed'
    const {total} = reconcile(s)
    assert.equal(total.work, 7250000n, key)
    assert.equal(total.unassigned, 3000000n, key)
  }
})
test('no-document debit, self transfer and third-party payment', () => {
  const s = first()
  s.documents = []
  s.events = [s.events[5], {...s.events[3], to:'Desk'}, {...s.events[0], to:'Visitor'}]
  const {total, lines} = reconcile(s)
  assert.deepEqual(lines.map(x => x.reason), ['unassigned', 'sweep', 'outside'])
  assert.equal(total.unassigned, -350000n)
  assert.equal(total.net, 0n)
})
test('all rotations, repeated imports and reversed order conserve the result', () => {
  for (const t of times) {
    const s = snapshot(t), baseline = reconcile(s).total
    const a = s.events.slice()
    for (let i = 0; i < a.length; i++) {
      a.push(a.shift())
      s.events = [...a, ...a.slice().reverse()]
      assert.deepEqual(reconcile(s).total, baseline)
    }
  }
})
test('atom arithmetic is exact beyond the safe number range', () => {
  const e = {...first().events[0], atoms:'9007199254740993123456'}
  const r = reconcile({events:[e], documents:[]})
  assert.equal(decimal(r.total.movement), '9007199254740993.123456')
  assert.equal(decimal(-1n), '-0.000001')
  for (const atoms of [5, '', '1.2', '3e1', '-17']) {
    assert.throws(() => reconcile({events:[{...e,atoms}],documents:[]}), /atom string/)
  }
})
test('each saved query is relevant to exactly one rule', () => {
  const files = Object.keys(queries)
  const receipts = files.map(f => JSON.parse(readFileSync(
    new URL('../pack/receipts/' + f + '.json', import.meta.url))).receipt)
  for (const [i, name] of files.entries()) {
    const id = receipts[i].returned[0].objectId
    for (const [j, r] of receipts.entries()) {
      if (i === j) requireRule(name, r, id)
      else {
        assert.throws(() => requireRule(name, r, id), /different rule query/)
        assert.throws(() => requireRule(name, receipts[i], r.returned[0].objectId), /different rule object/)
      }
    }
  }
})
