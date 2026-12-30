import test from 'node:test'
import assert from 'node:assert/strict'
import { parseAdminBooking } from '../src/lib/newBooking.ts'

const ok = { firstName: ' Max ', lastName: 'Muster', phone: ' +49 1 ', email: '', date: '2027-01-08', time: '10:00', serviceId: 'repair', note: '' }

test('phone booking: e-mail is optional, values are trimmed', () => {
  assert.deepEqual(parseAdminBooking(ok).data,
    { firstName: 'Max', lastName: 'Muster', phone: '+49 1', email: '', date: '2027-01-08',
      time: '10:00', serviceId: 'repair', note: '' })
})

test('name, phone and a real date are required; a given e-mail must be valid', () => {
  for (const patch of [{ firstName: '  ' }, { lastName: '' }, { phone: '' }, { date: 'morgen' },
    { date: '2027-13-45' }, { email: 'kein-mail' }, { firstName: 5 }]) {
    assert.ok(parseAdminBooking({ ...ok, ...patch }).error, JSON.stringify(patch))
  }
  assert.ok(parseAdminBooking(null).error)
})

test('service and a valid time are required, the note is kept', () => {
  assert.ok(parseAdminBooking({ ...ok, serviceId: '' }).error)
  assert.ok(parseAdminBooking({ ...ok, time: '10:75' }).error)
  assert.ok(parseAdminBooking({ ...ok, time: '25:00' }).error)
  assert.equal(parseAdminBooking({ ...ok, time: '07:30' }).data.time, '07:30')
  assert.ok(parseAdminBooking({ ...ok, time: '' }).error)
  assert.equal(parseAdminBooking({ ...ok, note: ' klappert ' }).data.note, 'klappert')
})
