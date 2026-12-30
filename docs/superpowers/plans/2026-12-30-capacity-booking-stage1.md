# Booking by Service and Time (Stage 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clients and staff book a service at a free time; several bookings per day, limited by workplace capacity.

**Architecture:** Configuration lives in new tables seeded by the migration. A pure module computes free start times; one server module loads data for it and creates bookings under a per-day advisory lock. Both booking APIs use that module.

**Tech Stack:** Next.js 16 App Router, Prisma 7 + Neon, next-intl, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-30-capacity-booking-design.md`

## Global Constraints

- Hours: Mon-Fri 08:00-17:00, Sat 09:00-13:00, Sun closed; Europe/Berlin; 60-minute steps; a job ends by closing.
- Window: 14 calendar days starting tomorrow.
- Units: Hebebühne 2, Reifen 1, Achsvermessung 1, Klima 1. Repair 120 min.
- The migration is applied before any push and must not break the deployed code. **No push until Task 5 is done.**
- No new npm packages. The user runs migrations, commits and pushes.
- Pure modules under test import only packages. Tests: `node --test tests/*.test.mjs`.
- Client texts in `src/messages/{de,ru,en}.json`; admin texts German inline.

## Review Focus

- Two clients submit the last free unit at once: exactly one succeeds, the other sees "taken" and fresh times.
- Old booking (no `endsAt`, no `workplaceId`): blocks one lift from its day's opening to closing and shows no time.
- Summer/winter time change: the chosen 10:00 is shown as 10:00.
- Posted time that was never offered (Sunday, 03:00, past date, unknown or inactive service): rejected.
- A day with no free time: disabled in the calendar, not an empty list.

---

### Task 1: Slot calculation

**Files:** Create `src/lib/slots.ts`, `tests/slots.test.mjs`

**Interfaces — Produces:**
- `type Busy = { unitId: string; from: number; to: number }` (minutes of the local day)
- `type Hours = { open: number; close: number }`
- `freeSlots(hours: Hours | null, durationMin: number, unitIds: string[], busy: Busy[]): { start: number; unitId: string }[]` — one entry per start, first free unit
- `toInstant(day: string, minutes: number): Date` / `toLocal(instant: Date): { day: string; minutes: number }` (Europe/Berlin)
- `formatTime(minutes: number): string` → `'09:00'`
- `bookingDays(now: Date, count = 14): string[]`

- [ ] **Step 1: Failing tests**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { freeSlots, toInstant, toLocal, formatTime, bookingDays } from '../src/lib/slots.ts'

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
```

- [ ] **Step 2:** run → FAIL (module missing). **Step 3:** implement with `Intl.DateTimeFormat`. **Step 4:** PASS, `npx tsc --noEmit` clean.
- [ ] **Step 5: Commit** `feat(booking): slot calculation`

### Task 2: Data model and start configuration

**Files:** Modify `prisma/schema.prisma`; Create `prisma/migrations/20261230000000_capacity_booking/migration.sql`

**Interfaces — Produces:** models `WorkplaceType { id, name }`, `Workplace { id, typeId, name, active }`, `Service { id, typeId, durationMin, name Json /* {de,ru,en} */, sortOrder, active }`, `OpeningHours { weekday Int @id /* 0=Sun */, open Int, close Int /* minutes */ }`; `Booking` gains `endsAt DateTime?`, `serviceId String?`, `workplaceId String?`, `note String?`; `date` loses `@unique`, gains `@@index([date])`.

Fixed ids: types `lift`, `tyres`, `alignment`, `ac`; units `lift-1`, `lift-2`, `tyres-1`, `alignment-1`, `ac-1`; services `inspection`, `hu-au`, `repair` (lift, 120), `tyres` (60), `alignment` (60), `ac` (60).

- [ ] **Step 1:** Edit schema. Write the migration: create tables, add nullable columns, `DROP INDEX "Booking_date_key"`, create index, `INSERT` the configuration with DE/RU/EN names and weekdays 1-5 (480, 1020), 6 (540, 780).
- [ ] **Step 2:** `npx prisma generate`; `npx tsc --noEmit` (expected errors only at `findUnique({ where: { date } })`, fixed in Task 3).
- [ ] **Step 3:** User runs `npx prisma migrate deploy` → "successfully applied"; live site still opens and books.
- [ ] **Step 4: Commit** together with Task 3 (tsc is red in between).

### Task 3: Availability and booking APIs

**Files:** Create `src/lib/availability.ts`, `src/app/api/availability/route.ts`; Modify `src/app/api/bookings/route.ts`, `src/app/api/admin/bookings/route.ts`, `src/lib/newBooking.ts`, `tests/newBooking.test.mjs`

**Interfaces:**
- Consumes: Task 1, Task 2.
- Produces:
  - `listServices(): Promise<{ id: string; name: { de: string; ru: string; en: string } }[]>`
  - `availability(serviceId: string): Promise<{ date: string; times: string[] }[] | null>` (null: unknown or inactive service)
  - `createBooking(input: { serviceId, date, time, firstName, lastName, email, phone, note, locale }): Promise<{ id: string } | { error: 'taken' | 'unknown-service' }>`
  - `GET /api/availability` → `{ services }`; `?service=ID` → `{ days }`, 404 if unknown
  - both POSTs accept `serviceId, date, time, note`; 409 for `taken`
  - `parseAdminBooking` data gains `serviceId`, `time` (`HH:00` required), `note`

- [ ] **Step 1:** Extend `newBooking` tests: missing `serviceId` and `time: '10:30'` give an error; valid input keeps `note`. Run → FAIL. Implement → PASS.
- [ ] **Step 2:** `availability.ts`: busy = bookings of the day whose `workplaceId` is a unit of the type; `workplaceId` null counts on the first lift; `endsAt` null lasts until closing. A day outside `bookingDays` is never free.
- [ ] **Step 3:** `createBooking`: interactive transaction, `SELECT pg_advisory_xact_lock(hashtext(day))`, recompute, insert with the free unit; no free unit → `taken`.
- [ ] **Step 4:** Replace the POST bodies. Delete nothing yet: `available-dates` stays until Task 5.
- [ ] **Step 5:** tests, tsc clean; `curl "localhost:3000/api/availability?service=repair"` shows 14 days, Sundays with `[]`.
- [ ] **Step 6: Commit** `feat(booking): capacity-aware availability and booking`

### Task 4: Client booking form

**Files:** Modify `src/components/BookingForm.tsx`, `src/components/BookingCalendar.tsx`, `src/messages/{de,ru,en}.json`

**Interfaces — Consumes:** `GET /api/availability`, `POST /api/bookings`.

- [ ] **Step 1:** Order: service radios → calendar (day disabled if `times` empty) → time buttons → contacts + optional note (label "Was ist Ihnen aufgefallen?" / ru / en). Changing service clears date and time; 409 reloads times and clears the time.
- [ ] **Step 2:** Browser check in DE, RU, EN and at phone width: book a repair twice at the same time, the third sees it gone.
- [ ] **Step 3: Commit** `feat(booking): client picks service and time`

### Task 5: Admin form, lists and notifications

**Files:** Modify `src/components/admin/NewBookingForm.tsx`, `src/app/admin/dashboard/page.tsx`, `src/app/admin/bookings/[id]/page.tsx`, `src/lib/email.ts`, `src/lib/telegram.ts`; Delete `src/app/api/bookings/available-dates/route.ts`

**Interfaces — Consumes:** Task 3 APIs, `toLocal`, `formatTime`.

- [ ] **Step 1:** Admin form: service, day, time, contacts, note.
- [ ] **Step 2:** Dashboard and detail show service and time (time hidden when `endsAt` is null); detail shows the note. Sort by date stays.
- [ ] **Step 3:** E-mail and Telegram include service and time; format the date with `timeZone: 'Europe/Berlin'`.
- [ ] **Step 4:** Delete the old route; grep shows no `available-dates`; tests, tsc, lint clean.
- [ ] **Step 5:** Browser check: phone booking appears with time; old bookings still open with invoices.
- [ ] **Step 6: Commit** `feat(admin): service and time in bookings` — then push.
