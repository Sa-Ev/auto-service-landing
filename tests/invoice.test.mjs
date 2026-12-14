import test from 'node:test'
import assert from 'node:assert/strict'
import { nextInvoiceNumber, buildSnapshot, renderInvoicePdf } from '../src/lib/invoice.ts'

test('next number is highest suffix + 1, never reused', () => {
  assert.equal(nextInvoiceNumber([], 2026), 'RE-2026-0001')
  assert.equal(nextInvoiceNumber(['RE-2026-0001', 'RE-2026-0003'], 2026), 'RE-2026-0004')
  assert.equal(nextInvoiceNumber(['RE-2026-0003'], 2027), 'RE-2027-0004')
})

// Uncompressed pdfkit output stores text as hex glyph runs; join and decode them.
const text = (pdf) => (pdf.toString('latin1').match(/<[0-9a-f]+>/g) ?? [])
  .map((h) => Buffer.from(h.slice(1, -1), 'hex').toString('latin1')).join('')

const snap = (rows) => buildSnapshot(
  { email: 'a@b.de', phone: '1', date: new Date('2026-12-23') },
  { ownerFirst: 'A', ownerLast: 'B', licensePlate: 'M', vatPercent: 19, partItems: [],
    workItems: Array.from({ length: rows }, () => ({ description: 'x', price: 1 })) },
  null, new Date('2026-12-14'))

test('draft carries ENTWURF on every page, final does not', async () => {
  const draft = await renderInvoicePdf(snap(40), '—', { draft: true, compress: false })
  const pages = draft.toString('latin1').match(/\/Type \/Page\b/g).length
  assert.equal(text(draft).split('ENTWURF').length - 1, pages)
  const final = await renderInvoicePdf(snap(1), 'RE-2026-0001', { compress: false })
  assert.ok(!text(final).includes('ENTWURF'))
})

const pageCount = (pdf) => pdf.toString('latin1').match(/\/Type \/Page\b/g).length

test('short invoice fits one page, a long one flows onto a second', async () => {
  assert.equal(pageCount(await renderInvoicePdf(snap(1), 'x', { compress: false })), 1)
  assert.equal(pageCount(await renderInvoicePdf(snap(40), 'x', { compress: false })), 2)
})
