# Invoice Draft and Repeat Invoice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Staff check a draft PDF before issuing, and can issue a further invoice for a later repair.

**Architecture:** One RepairCard per booking stays; many Invoice rows per booking. `RepairCard.invoiceNumber` says whether the current card is issued. Drafts are rendered on demand, never stored.

**Tech Stack:** Next.js 16 App Router, Prisma 7 + Neon, pdfkit, `node:test` (Node 22.20, no new dependencies).

**Spec:** `docs/superpowers/specs/2026-12-14-invoice-draft-design.md`

## Global Constraints

- Button texts exactly: `Rechnungsentwurf erstellen`, `Rechnung erstellen`, `Neue Reparaturkarte`, `PDF öffnen`. Draft mark: `ENTWURF`.
- Admin UI is German, strings inline as today.
- RE-2026-0001..0003 must keep opening.
- No new npm packages. The user applies migrations and commits, step by step with explanations.
- Tests are `tests/*.test.mjs` (not type-checked), importing `.ts` files that only import packages.

## Review Focus

- Saving the card fails (expired session, network): no draft or invoice is produced; an error is shown.
- Double click or two tabs on `Rechnung erstellen`: one invoice only.
- Browser popup blocker: the PDF tab still opens (open the tab before the first `await`).
- Card with no work and no parts: `Rechnung erstellen` stays disabled.
- Long card (25+ positions): every draft page carries ENTWURF.

---

### Task 1: Numbering and draft mark

**Files:** Modify `src/lib/invoice.ts`; Create `tests/invoice.test.mjs`

**Interfaces — Produces:**
- `nextInvoiceNumber(existing: string[], year: number): string`
- `renderInvoicePdf(s: InvoiceSnapshot, displayNumber: string, opts?: { draft?: boolean; compress?: boolean }): Promise<Buffer>`

- [ ] **Step 1: Write failing tests**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { nextInvoiceNumber, buildSnapshot, renderInvoicePdf } from '../src/lib/invoice.ts'

test('next number is highest suffix + 1, never reused', () => {
  assert.equal(nextInvoiceNumber([], 2026), 'RE-2026-0001')
  assert.equal(nextInvoiceNumber(['RE-2026-0001', 'RE-2026-0003'], 2026), 'RE-2026-0004')
  assert.equal(nextInvoiceNumber(['RE-2026-0003'], 2027), 'RE-2027-0004')
})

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
```

- [ ] **Step 2:** `node --test tests/*.test.mjs` → FAIL (`nextInvoiceNumber` not exported).
- [ ] **Step 3: Implement.** Sequence is global (not reset per year). Draft mark: large rotated light-red text, drawn on the first page and on `pageAdded`; restore cursor and graphics state.
- [ ] **Step 4:** tests PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5: Commit** `feat(invoice): draft watermark and gap-safe numbering`

### Task 2: Many invoices per booking

**Files:** Modify `prisma/schema.prisma`, `src/app/api/bookings/[id]/prepare-invoice/route.ts`, `src/app/api/invoice/[id]/route.ts`; Create `prisma/migrations/20261214000000_invoice_many_per_booking/migration.sql`, `src/lib/invoiceStore.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces: `ensureFrozen(bookingId: string): Promise<void>` (card has a number but no Invoice row → create it). `POST prepare-invoice` → `{ invoiceNumber }`. `GET /api/invoice/{bookingId}?number=RE-…` → that issued invoice; without `number` → current card: its invoice if issued, else ENTWURF draft.

- [ ] **Step 1:** Schema: `Booking.invoices Invoice[]`; `Invoice.bookingId` without `@unique`, add `@@index([bookingId])`. Migration:

```sql
DROP INDEX "Invoice_bookingId_key";
CREATE INDEX "Invoice_bookingId_idx" ON "Invoice"("bookingId");
```

- [ ] **Step 2:** `npx prisma generate`; user runs `npx prisma migrate deploy` → "successfully applied".
- [ ] **Step 3:** prepare-invoice: return `card.invoiceNumber` if set. Otherwise interactive transaction: `repairCard.updateMany({ where: { id, invoiceNumber: null }, … })`; only if `count === 1` create the Invoice. Number from `nextInvoiceNumber` over Invoice numbers plus card numbers; retry on `P2002`.
- [ ] **Step 4:** GET route per the interface; `?number` must belong to the booking, else 404.
- [ ] **Step 5:** `npx tsc --noEmit` clean; tests PASS; old PDF of RE-2026-0001 opens via `?number=`.
- [ ] **Step 6: Commit** `feat(invoice): allow several invoices per booking`

### Task 3: Draft, then issue (UI)

**Files:** Create `src/lib/invoiceRules.ts`, `tests/invoiceRules.test.mjs`; Modify `src/components/admin/RepairCardEditor.tsx`

**Interfaces — Produces:** `canIssue(draftPayload: string | null, currentPayload: string, itemCount: number): boolean`

- [ ] **Step 1: Failing test**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { canIssue } from '../src/lib/invoiceRules.ts'

test('issue only for the exact card that was drafted', () => {
  assert.equal(canIssue(null, 'a', 1), false)
  assert.equal(canIssue('a', 'b', 1), false)
  assert.equal(canIssue('a', 'a', 0), false)
  assert.equal(canIssue('a', 'a', 1), true)
})
```

- [ ] **Step 2:** run → FAIL. **Step 3:** implement. Run → PASS.
- [ ] **Step 4:** Editor: `saveToServer` throws on `!res.ok`; show the error. Draft button: open tab, save, point tab at `/api/invoice/{id}`, remember payload. Final button: `window.confirm('Rechnung erstellen? Sie kann danach nicht mehr geändert werden.')`, save, POST, open `?number=`. A hint under a disabled final button: `Erst Entwurf erstellen und prüfen.`
- [ ] **Step 5:** Browser check: draft shows ENTWURF; editing a price disables the final button; issuing gives a PDF without the mark.
- [ ] **Step 6: Commit** `feat(admin): review a draft before issuing the invoice`

### Task 4: New repair card, invoice list, NEU lock

**Files:** Create `src/app/api/bookings/[id]/new-repair-card/route.ts`, `src/components/admin/InvoiceList.tsx`; Modify `src/app/api/bookings/[id]/status/route.ts`, `src/components/admin/StatusChanger.tsx`, `src/app/admin/bookings/[id]/page.tsx`, `RepairCardEditor.tsx`

**Interfaces:**
- Consumes: `ensureFrozen`, the `?number=` URL.
- Produces: `POST new-repair-card` → 401 / 409 if the card is not issued / `{ ok: true }`. `StatusChanger` prop `hasInvoice: boolean`.

- [ ] **Step 1:** Endpoint: `ensureFrozen`, then in one transaction delete work and part items, clear `invoiceNumber`/`invoicedAt`, set booking `IN_ARBEIT`. Keep names, plate, VAT.
- [ ] **Step 2:** Status route: `NEU` with any Invoice for the booking → 409, checked before the update. `StatusChanger` hides the NEU button when `hasInvoice`.
- [ ] **Step 3:** Page: list `Rechnungen` (number, date, gross, `[PDF]`) for every status; give the editor `key={card?.invoiceNumber ?? 'open-' + invoices.length}` so its state resets.
- [ ] **Step 4:** Editor: button `Neue Reparaturkarte` when issued, with confirm `Neue Reparaturkarte anlegen? Arbeiten und Ersatzteile werden geleert.`
- [ ] **Step 5:** Browser check: issue → new card → issue again; both PDFs open with their own content; no NEU button; `tsc` and tests clean.
- [ ] **Step 6: Commit** `feat(admin): further invoices per booking, lock NEU after invoicing`
