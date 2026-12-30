import test from 'node:test'
import assert from 'node:assert/strict'
import { freeSlots, toInstant, toLocal, formatTime, bookingDays, legacyBusy } from '../src/lib/slots.ts'

const day = { open: 480, close: 1020 } // 08:00-17:00
const starts = (...a) => freeSlots(...a).map((s) => formatTime(s.start))

test('a job must end by closing', () => {
  assert.deepEqual(starts(day, 480, ['a'], []), ['08:00', '09:00'])
  assert.deepEqual(starts(day, 600, ['a'], []), [])
  assert.deepEqual(starts(null, 60, ['a'], []), [])
})

test('a time is taken only when every unit is busy', () => {
  const busy = [{ unitId: 'a', from: 480, to: 1020 }]
  assert.deepEqual(freeSlots(day, 120, ['a', 'b'], busy)[0], { start: 480, unitId: 'b' })
  assert.deepEqual(starts(day, 120, ['a'], busy), [])
})

test('overlap blocks, touching ends do not', () => {
  const busy = [{ unitId: 'a', from: 600, to: 720 }] // 10:00-12:00
  assert.deepEqual(starts(day, 120, ['a'], busy), ['08:00', '12:00', '13:00', '14:00', '15:00'])
})

test('Berlin wall time survives summer and winter', () => {
  assert.equal(toInstant('2027-01-08', 600).toISOString(), '2027-01-08T09:00:00.000Z')
  assert.equal(toInstant('2027-07-08', 600).toISOString(), '2027-07-08T08:00:00.000Z')
  assert.deepEqual(toLocal(toInstant('2027-03-29', 480)), { day: '2027-03-29', minutes: 480 })
})

test('window is 14 calendar days from tomorrow in Berlin', () => {
  const days = bookingDays(new Date('2026-12-30T23:30:00Z')) // already 31.12 in Berlin
  assert.equal(days.length, 14)
  assert.equal(days[0], '2027-01-01')
  assert.equal(days[13], '2027-01-14')
})

test('each old booking takes its own lift, preferably one without timed bookings', () => {
  const units = ['a', 'b']
  const taken = (count, timed = []) => legacyBusy(count, units, timed).map((b) => b.unitId)
  assert.deepEqual(taken(0), [])
  assert.deepEqual(taken(1), ['a'])
  assert.deepEqual(taken(1, [{ unitId: 'a', from: 600, to: 720 }]), ['b'])
  assert.deepEqual(taken(2), ['a', 'b'])
  assert.deepEqual(taken(3), ['a', 'b'])
  assert.deepEqual(legacyBusy(1, ['b'], []), [{ unitId: 'b', from: 0, to: 1440 }])
})
