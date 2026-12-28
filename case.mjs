import { unit } from './ledger.mjs'

export const times = ['09:00', '09:30', '10:00']

// Observation order is intentionally different from the evidence register.
export function snapshot(at) {
  if (!times.includes(at)) throw Error('Unknown cutoff')
  const events = [
    ['batch', 0, 'Studio', 'Desk', '7250000'],
    ['batch', 1, 'Studio', 'Reserve', '2750000'],
    ['batch', 0, 'Studio', 'Desk', '7250000'],
    ['move', 0, 'Desk', 'Reserve', '6000000'],
    ['return', 0, 'Vendor', 'Desk', '800000'],
    ['render', 0, 'Reserve', 'Lab', '350000'],
    ['topup', 0, 'Studio', 'Desk', '250000'],
    ['later', 0, 'Press', 'Desk', '4000000', {status: at === '10:00' ? 'final' : 'pending'}],
    ['copy', 0, 'Club', 'Desk', '50000000', {contract: 'club-credit'}],
    ['batch', 0, 'Studio', 'Desk', '7250000', {network: 'inlet'}],
    ['void', 0, 'Press', 'Desk', '1200000', {status: 'removed'}]
  ].map(([tx, log, from, to, atoms, other]) =>
    ({...unit, symbol: 'QCR', tx, log, from, to, atoms, status: 'final', ...other}))
  const documents = [
    ['render', 0, 'Reserve', 'Lab', '350000', 'cost'],
    ['batch', 1, 'Studio', 'Reserve', '2750000', 'work'],
    ['return', 0, 'Vendor', 'Desk', '800000', 'refund'],
    ['later', 0, 'Press', 'Desk', '4000000', 'work'],
    ['batch', 0, 'Studio', 'Desk', '7250000', 'work']
  ]
  if (at !== '09:00') documents.push(['topup', 0, 'Studio', 'Desk', '250000', 'work'])
  return {events, documents: documents.map(([tx, log, from, to, atoms, kind]) =>
    ({...unit, tx, log, from, to, atoms, kind}))}
}

// A separate count at each cutoff. These are comparison targets, never inputs to classification.
export const balances = {
  open: {Desk: '20000000', Reserve: '8000000'},
  '09:00': {Desk: '22300000', Reserve: '16400000'},
  '09:30': {Desk: '22300000', Reserve: '16400000'},
  '10:00': {Desk: '26300000', Reserve: '16400000'}
}
