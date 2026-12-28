import assert from 'node:assert/strict'

export const queries = {
  "identity": "duplicate imports log index",
  "asset": "matching symbols issuing contract",
  "finality": "pending final settlement",
  "boundary": "internal sweeps ownership",
  "evidence": "unmatched credits evidence",
  "recovery": "refunds costs work",
  "balance": "reconcile movement net work"
}

// A valid receipt can still be for the wrong question. Bind the actual returned object.
export function requireRule(rule, receipt, objectId) {
  assert.equal(receipt.query, queries[rule], 'different rule query')
  assert.equal(receipt.match, 'all')
  assert.equal(receipt.returned.length, 1)
  assert.equal(receipt.returned[0].objectId, objectId, 'different rule object')
}
