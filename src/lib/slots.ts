// Free start times. All "minutes" are minutes of a local (Europe/Berlin) day.

export type Busy = { unitId: string; from: number; to: number }
export type Hours = { open: number; close: number }

const STEP = 60
const TIME_ZONE = 'Europe/Berlin'

/** One entry per possible start, with the first unit free for the whole job. */
export function freeSlots(
  hours: Hours | null,
  durationMin: number,
  unitIds: string[],
  busy: Busy[]
): { start: number; unitId: string }[] {
  if (!hours) return []
  const slots: { start: number; unitId: string }[] = []
  for (let start = hours.open; start + durationMin <= hours.close; start += STEP) {
    const end = start + durationMin
    const unitId = unitIds.find(
      (id) => !busy.some((b) => b.unitId === id && b.from < end && start < b.to)
    )
    if (unitId) slots.push({ start, unitId })
  }
  return slots
}

const berlin = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function toLocal(instant: Date): { day: string; minutes: number } {
  const p = Object.fromEntries(berlin.formatToParts(instant).map((x) => [x.type, x.value]))
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) }
}

/** Instant of a Berlin wall-clock time (business hours, never in the DST gap). */
export function toInstant(day: string, minutes: number): Date {
  const asUtc = Date.parse(`${day}T00:00:00Z`) + minutes * 60_000
  const shown = toLocal(new Date(asUtc))
  const offset = Date.parse(`${shown.day}T00:00:00Z`) + shown.minutes * 60_000 - asUtc
  return new Date(asUtc - offset)
}

export function formatTime(minutes: number): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`
}

/** Calendar days open for booking, starting tomorrow. */
export function bookingDays(now: Date, count = 14): string[] {
  const today = Date.parse(`${toLocal(now).day}T00:00:00Z`)
  return Array.from({ length: count }, (_, i) =>
    new Date(today + (i + 1) * 86_400_000).toISOString().slice(0, 10)
  )
}

/**
 * Bookings from before workplaces existed: each one occupies its own unit the
 * whole day, preferably a unit without timed bookings.
 */
export function legacyBusy(count: number, unitIds: string[], timed: Busy[]): Busy[] {
  const used = (id: string) => Number(timed.some((b) => b.unitId === id))
  return [...unitIds]
    .sort((a, b) => used(a) - used(b))
    .slice(0, count)
    .map((unitId) => ({ unitId, from: 0, to: 24 * 60 }))
}
