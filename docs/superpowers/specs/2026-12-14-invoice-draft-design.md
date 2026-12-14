# Invoice draft before issuing, and a second invoice per booking

Status: approved in conversation, 2026-12-14.

## Why
An issued invoice is frozen, so staff must be able to check it first. After an
invoice, a new fault can be repaired and needs its own invoice.

## Behaviour
1. "Rechnungsentwurf erstellen" (replaces "Rechnung vorbereiten") saves the card
   and opens a PDF marked ENTWURF, without an invoice number. Repeatable. The
   draft is never stored.
2. "Rechnung erstellen" is enabled only after a draft. Any card edit disables it
   again until a new draft is created.
3. Issuing asks for confirmation (the invoice cannot be changed afterwards).
4. After issuing: "PDF öffnen" and the existing warning; no draft.
5. After issuing: "Neue Reparaturkarte" (with confirmation) clears work and part
   items, keeps name and licence plate, sets status IN_ARBEIT.
6. All issued invoices of a booking are listed with number, date, gross and PDF
   link. Each stays openable.
7. Once a booking has any invoice, status cannot go back to NEU (server enforced).
8. Invoice numbers are derived from the Invoice table, never reused.

## Constraints
- Invoice.bookingId stops being unique (migration; existing rows unchanged).
- Three invoices exist already (RE-2026-0001..0003). Their repair cards were
  wiped by a status test; the snapshots must keep opening.
- Admin UI texts are German, as today.
- Local and production may share the Neon database.

## Non-goals
Storno or correction of an issued invoice; storing drafts or PDF files; keeping
old repair cards (the snapshot holds their content).

## Approaches
- Block NEU only: smallest, but no invoice for a later repair.
- Status NEU opens a new card: NEU means "not started" and a stray click would
  start a new invoice.
- **Chosen:** explicit "Neue Reparaturkarte" button, NEU blocked after invoicing.

## Left to the builder
Endpoint shapes, watermark styling, confirmation dialog implementation.
