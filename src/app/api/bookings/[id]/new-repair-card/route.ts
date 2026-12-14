import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { ensureFrozen } from '@/lib/invoiceStore'

// Starts an empty repair card after an invoice, for a later repair. The old
// card's content stays available in the invoice snapshot.
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  await ensureFrozen(id)

  const card = await prisma.repairCard.findUnique({ where: { bookingId: id } })
  // Never clear a card whose invoice is not safely stored.
  const invoice = card?.invoiceNumber
    ? await prisma.invoice.findFirst({ where: { number: card.invoiceNumber, bookingId: id } })
    : null
  if (!card || !invoice) {
    return NextResponse.json({ error: 'Für diese Karte gibt es keine Rechnung' }, { status: 409 })
  }

  await prisma.$transaction([
    prisma.workItem.deleteMany({ where: { repairCardId: card.id } }),
    prisma.partItem.deleteMany({ where: { repairCardId: card.id } }),
    prisma.repairCard.update({
      where: { id: card.id },
      data: { invoiceNumber: null, invoicedAt: null },
    }),
    prisma.booking.update({ where: { id }, data: { status: 'IN_ARBEIT' } }),
  ])

  return NextResponse.json({ ok: true })
}
