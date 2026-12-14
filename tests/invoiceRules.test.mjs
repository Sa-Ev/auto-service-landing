import test from 'node:test'
import assert from 'node:assert/strict'
import { canIssue } from '../src/lib/invoiceRules.ts'

test('issue only for the exact card that was drafted', () => {
  assert.equal(canIssue(null, 'a', 1), false)
  assert.equal(canIssue('a', 'b', 1), false)
  assert.equal(canIssue('a', 'a', 0), false)
  assert.equal(canIssue('a', 'a', 1), true)
})
