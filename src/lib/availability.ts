import { prisma } from '@/lib/db'
import type { Prisma } from '@/generated/prisma'
import { bookingDays, formatTime, freeSlots, legacyBusy, toInstant, toLocal } from '@/lib/slots'

export type ServiceName = { de: string; ru: string; en: string }

// Bookings from before workplaces existed occupy a unit of this type all day.
const LEGACY_TYPE = 'lift'

export async function listServices() {
  const services = await prisma.service.findMany({
    where: { active: true },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, name: true },
  })
  return services.map((s) => ({ id: s.id, name: s.name as ServiceName }))
}

/** Free slots per day, or null for an unknown or inactive service. */
async function freeByDay(db: Prisma.TransactionClient, serviceId: string, days: string[]) {
  const service = await db.service.findFirst({ where: { id: serviceId, active: true } })
  if (!service) return null

  const [units, hours, bookings] = await Promise.all([
    db.workplace.findMany({
      where: { typeId: service.typeId, active: true },
      orderBy: { id: 'asc' },
      select: { id: true },
    }),
    db.openingHours.findMany(),
    db.booking.findMany({
      where: {
        date: {
          gte: toInstant(days[0], 0),
          lt: toInstant(days[days.length - 1], 24 * 60),
        },
      },
      select: { date: true, endsAt: true, workplaceId: true },
    }),
  ])

  return days.map((day) => {
    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay()
    const open = hours.find((h) => h.weekday === weekday) ?? null
    const onDay = bookings.filter((x) => toLocal(x.date).day === day)
    const timed = onDay.flatMap((x) =>
      x.endsAt && x.workplaceId
        ? [{ unitId: x.workplaceId, from: toLocal(x.date).minutes, to: toLocal(x.endsAt).minutes }]
        : []
    )
    const unitIds = units.map((u) => u.id)
    const oldCount = service.typeId === LEGACY_TYPE ? onDay.filter((x) => !x.workplaceId).length : 0
    const busy = [...timed, ...legacyBusy(oldCount, unitIds, timed)]
    return {
      day,
      serviceName: service.name as ServiceName,
      durationMin: service.durationMin,
      slots: freeSlots(open, service.durationMin, unitIds, busy),
    }
  })
}

export async function availability(serviceId: string) {
  const free = await freeByDay(prisma, serviceId, bookingDays(new Date()))
  return free && free.map((d) => ({ date: d.day, times: d.slots.map((s) => formatTime(s.start)) }))
}

type NewBooking = {
  serviceId: string
  date: string
  time: string
  firstName: string
  lastName: string
  email: string
  phone: string
  note: string
  locale: string
}

export async function createBooking(
  input: NewBooking
): Promise<{ id: string; serviceName: ServiceName } | { error: 'taken' | 'unknown-service' }> {
  const { date: day, time, note, ...rest } = input
  if (!bookingDays(new Date()).includes(day)) return { error: 'taken' }

  return prisma.$transaction(
    async (tx) => {
      // One booking at a time per day, so two clients cannot get the same unit.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${day}))`

      const free = await freeByDay(tx, input.serviceId, [day])
      if (!free) return { error: 'unknown-service' as const }
      const slot = free[0].slots.find((s) => formatTime(s.start) === time)
      if (!slot) return { error: 'taken' as const }

      const booking = await tx.booking.create({
        data: {
          ...rest,
          note: note || null,
          date: toInstant(day, slot.start),
          endsAt: toInstant(day, slot.start + free[0].durationMin),
          workplaceId: slot.unitId,
        },
      })
      return { id: booking.id, serviceName: free[0].serviceName }
    },
    { maxWait: 10_000, timeout: 10_000 }
  )
}
