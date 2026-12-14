import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { buildSnapshot, nextInvoiceNumber } from '@/lib/invoice'
import { cardWithItems } from '@/lib/invoiceStore'
import { issueRefusal } from '@/lib/invoiceRules'

// Issues the invoice for the current repair card: assigns a number and stores a
// frozen snapshot. An already issued or empty card is refused (409 / 422).
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { id } = await params

    // Retry if another request took the same number (it is unique).
    for (let attempt = 0; attempt < 5; attempt++) {
      const booking = await prisma.booking.findUnique({
        where: { id },
        include: { repairCard: { include: cardWithItems } },
      })
      const card = booking?.repairCard
      if (!booking || !card) return NextResponse.json({ error: 'RepairCard not found' }, { status: 404 })
      const refusal = issueRefusal(card.invoiceNumber, card.workItems.length + card.partItems.length)
      if (refusal) {
        return NextResponse.json({ error: refusal }, { status: refusal === 'empty' ? 422 : 409 })
      }

      const [invoices, cards] = await Promise.all([
        prisma.invoice.findMany({ select: { number: true } }),
        prisma.repairCard.findMany({
          where: { invoiceNumber: { not: null } },
          select: { invoiceNumber: true },
        }),
      ])
      const issuedAt = new Date()
      const number = nextInvoiceNumber(
        [...invoices.map((i) => i.number), ...cards.map((c) => c.invoiceNumber!)],
        issuedAt.getFullYear()
      )
      const snapshot = buildSnapshot(booking, card, number, issuedAt)

      try {
        const claimedCount = await prisma.$transaction(async (tx) => {
          // Claims the card: a double click finds it already numbered.
          const claimed = await tx.repairCard.updateMany({
            where: { id: card.id, invoiceNumber: null },
            data: { invoiceNumber: number, invoicedAt: issuedAt },
          })
          if (claimed.count === 1) {
            await tx.invoice.create({ data: { number, bookingId: id, issuedAt, snapshot } })
          }
          return claimed.count
        })
        if (claimedCount === 1) return NextResponse.json({ invoiceNumber: number })
        return NextResponse.json({ error: 'already-issued' }, { status: 409 })
      } catch (err) {
        if ((err as { code?: string }).code !== 'P2002') throw err
      }
      // The number was taken meanwhile: next pass picks another one.
    }
    return NextResponse.json({ error: 'Could not allocate invoice number' }, { status: 409 })
  } catch (err) {
    console.error('[prepare-invoice]', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    )
  }
}
