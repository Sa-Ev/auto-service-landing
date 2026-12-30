import test from 'node:test'
import assert from 'node:assert/strict'
import { parseAdminBooking } from '../src/lib/newBooking.ts'

const ok = { firstName: ' Max ', lastName: 'Muster', phone: ' +49 1 ', email: '', date: '2027-01-08' }

test('phone booking: e-mail is optional, values are trimmed', () => {
  assert.deepEqual(parseAdminBooking(ok).data,
    { firstName: 'Max', lastName: 'Muster', phone: '+49 1', email: '', date: '2027-01-08' })
})

test('name, phone and a real date are required; a given e-mail must be valid', () => {
  for (const patch of [{ firstName: '  ' }, { lastName: '' }, { phone: '' }, { date: 'morgen' },
    { date: '2027-13-45' }, { email: 'kein-mail' }, { firstName: 5 }]) {
    assert.ok(parseAdminBooking({ ...ok, ...patch }).error, JSON.stringify(patch))
  }
  assert.ok(parseAdminBooking(null).error)
})
