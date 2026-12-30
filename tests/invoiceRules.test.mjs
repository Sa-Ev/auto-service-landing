import test from 'node:test'
import assert from 'node:assert/strict'
import { canIssue, isStaleCard, issueRefusal, isUnnamed } from '../src/lib/invoiceRules.ts'

test('issue only for the exact card that was drafted', () => {
  assert.equal(canIssue(null, 'a', 1), false)
  assert.equal(canIssue('a', 'b', 1), false)
  assert.equal(canIssue('a', 'a', 0), false)
  assert.equal(canIssue('a', 'a', 1), true)
})

test('a tab whose card was invoiced or replaced elsewhere is stale', () => {
  assert.equal(isStaleCard(null, null), false)
  assert.equal(isStaleCard('RE-2026-0004', 'RE-2026-0004'), false)
  assert.equal(isStaleCard(null, 'RE-2026-0004'), true)
  assert.equal(isStaleCard('RE-2026-0004', null), true)
})

test('issuing is refused for an issued or empty card', () => {
  assert.equal(issueRefusal(null, 1), null)
  assert.equal(issueRefusal('RE-2026-0004', 1), 'already-issued')
  assert.equal(issueRefusal(null, 0), 'empty')
})

test('a row with a price but no name is detected, an empty row is not', () => {
  assert.equal(isUnnamed({ description: '', price: '' }), false)
  assert.equal(isUnnamed({ description: 'Ölwechsel', price: '100' }), false)
  assert.equal(isUnnamed({ description: '', price: '50' }), true)
  assert.equal(isUnnamed({ description: '   ', price: '0' }), true)
})
