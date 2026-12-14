import { prisma } from '@/lib/db'
import { buildSnapshot } from '@/lib/invoice'

export const cardWithItems = {
  workItems: { orderBy: { position: 'asc' as const } },
  partItems: { orderBy: { position: 'asc' as const } },
}

/**
 * Cards numbered before snapshots existed have no Invoice row yet. Create it
 * from the current data, so the number stays openable.
 */
export async function ensureFrozen(bookingId: string): Promise<void> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { repairCard: { include: cardWithItems } },
  })
  const card = booking?.repairCard
  if (!booking || !card?.invoiceNumber) return

  const number = card.invoiceNumber
  if (await prisma.invoice.findUnique({ where: { number } })) return

  const issuedAt = card.invoicedAt ?? new Date()
  try {
    await prisma.invoice.create({
      data: { number, bookingId, issuedAt, snapshot: buildSnapshot(booking, card, number, issuedAt) },
    })
  } catch (err) {
    if ((err as { code?: string }).code !== 'P2002') throw err // created concurrently
  }
}
