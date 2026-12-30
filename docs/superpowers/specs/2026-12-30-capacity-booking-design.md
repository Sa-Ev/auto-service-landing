# Booking by service, workplace and time

Status: approved in conversation, 2026-12-30.

## Why
`Booking.date` is unique, so one customer blocks the whole service for a day.
A real service has several workplaces working in parallel.

## Goals
- Several bookings per day, limited by workplace capacity.
- Services, workplaces and opening hours are data, so another auto service can
  be configured without code changes.

## Behaviour
- The client never diagnoses. Choices: Reifenservice, Achsvermessung,
  Klimaservice, Inspektion, HU/AU, "Reparatur / etwas stimmt nicht". An optional
  text field says what was noticed (noise, overheating, pulling to one side).
- Client picks service, date, free start time, then contacts. A second service
  is a second booking. Waiting on site or leaving the car is up to the client.
- A repair reserves 2 h on a lift. The mechanic finds the cause; the admin then
  sets the real duration.
- A booking is confirmed immediately.
- Booking window: the next 14 calendar days, starting tomorrow.
- Hours: Mon-Fri 08:00-17:00, Sat 09:00-13:00, Sun closed. Times are
  Europe/Berlin. Start times in 60-minute steps; a job must end by closing.
- One list of bookings is the only source: dashboard and free times are both
  computed from it.

## Start configuration
| Workplace type | Units | Services (default duration) |
|---|---|---|
| Hebebühne | 2 | Inspektion (2 h), HU/AU (2 h), Reparatur (2 h) |
| Reifen | 1 | Reifenservice (1 h) |
| Achsvermessung | 1 | Achsvermessung (1 h) |
| Klima/Diagnose (one device) | 1 | Klimaservice (1 h) |

Service names exist in DE, RU, EN. All of this is data.

## Data
- `WorkplaceType`, `Workplace` (one row per physical unit, `active`).
- `Service`: type, duration, names, `active`, order.
- `OpeningHours` per weekday.
- `Booking`: keeps `date` as start (no longer unique), adds `endsAt`,
  `serviceId`, `workplaceId`, `note`.
- Stage 3 adds cancellation and `Block`.

## Admin
Stage 2: day view per workplace with load; change duration (+1 h / +1 day or
exact), mark FERTIG (frees the rest at once). On overlap show the next client's
name and phone with: shift by N hours, move manually, keep. Nothing moves
without the admin's click. If a shift does not fit the day, the admin picks
another date.
Stage 3: move, cancel, block a workplace. Client e-mail only if the admin ticks
"Kunden benachrichtigen".

## Constraints
- The database is shared with the live site and `dev` deploys on push:
  migrations must keep the deployed code working until the new code is live.
- Existing bookings are kept, as full-day Hebebühne bookings.
- Invoices and repair cards keep working.

## Approaches
- Daily count per service: simple, ignores duration.
- Hours per workplace, date only: client cannot choose a time.
- Client picks the exact repair job with its duration: clients cannot diagnose.
- **Chosen:** time slots per service; repairs are one entry with a 2 h
  reservation the admin adjusts.
- Double booking: a database exclusion constraint would also forbid the admin's
  deliberate overlap, so client bookings are checked and inserted in one
  transaction under a per-day advisory lock.

## Stages
1. Data model, start configuration, client and phone booking with service and
   time.
2. Dashboard day view; duration, shift, FERTIG.
3. Move, cancel, block.
4. Later: settings pages. Until then a service is configured in the database.

## Non-goals
Picking a mechanic, online payment, two services in one booking, reminders.
