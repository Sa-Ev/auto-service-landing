import test from 'node:test'
import assert from 'node:assert/strict'
import { appointmentRows, escapeHtml, escapeMarkdown, escapeContact } from '../src/lib/appointmentText.ts'

const d = { time: '10:00', serviceName: { de: 'Reparatur', ru: 'Ремонт', en: 'Repair' }, note: 'klappert' }

test('time and service in the client language; note only on request', () => {
  assert.deepEqual(appointmentRows(d, 'ru'), [['Время', '10:00'], ['Услуга', 'Ремонт']])
  assert.deepEqual(appointmentRows(d, 'de', true).at(-1), ['Notiz', 'klappert'])
  assert.deepEqual(appointmentRows({}, 'de', true), [])
})

test('client text cannot break the mail or the Telegram message', () => {
  assert.equal(escapeHtml('<a href="x">&'), '&lt;a href=&quot;x&quot;&gt;&amp;')
  assert.equal(escapeMarkdown('max_muster*[`'), 'max\\_muster\\*\\[\\`')
})

test('contact fields are escaped for HTML mail', () => {
  const out = escapeContact({ firstName: '<a>', lastName: '"x"', email: 'a&b@c.de', phone: '<1>', date: 'd' })
  assert.deepEqual(out, { firstName: '&lt;a&gt;', lastName: '&quot;x&quot;', email: 'a&amp;b@c.de', phone: '&lt;1&gt;', date: 'd' })
})
