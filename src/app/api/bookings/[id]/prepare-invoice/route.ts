import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { buildSnapshot } from '@/lib/invoice'

// Issues the invoice: assigns a number and stores a frozen snapshot (Invoice
// table). Idempotent — an already issued invoice is never regenerated.
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { id } = await params

    const existing = await prisma.invoice.findUnique({ where: { bookingId: id } })
    if (existing) return NextResponse.json({ invoiceNumber: existing.number })

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        repairCard: {
          include: {
            workItems: { orderBy: { position: 'asc' } },
            partItems: { orderBy: { position: 'asc' } },
          },
        },
      },
    })
    const card = booking?.repairCard
    if (!booking || !card) return NextResponse.json({ error: 'RepairCard not found' }, { status: 404 })

    // Sequential number RE-YYYY-NNNN; retry if a concurrent request took it
    // (invoiceNumber / Invoice.number are unique).
    for (let attempt = 0; attempt < 5; attempt++) {
      const issuedAt = new Date()
      const count = await prisma.repairCard.count({ where: { invoiceNumber: { not: null } } })
      const number = `RE-${issuedAt.getFullYear()}-${String(count + 1 + attempt).padStart(4, '0')}`
      const snapshot = buildSnapshot(booking, card, number, issuedAt)

      try {
        await prisma.$transaction([
          prisma.invoice.create({
            data: { number, bookingId: id, issuedAt, snapshot },
          }),
          prisma.repairCard.update({
            where: { id: card.id },
            data: { invoiceNumber: number, invoicedAt: issuedAt },
          }),
        ])
        return NextResponse.json({ invoiceNumber: number })
      } catch (err) {
        if ((err as { code?: string }).code === 'P2002') {
          // Same booking invoiced concurrently → return that one.
          const now = await prisma.invoice.findUnique({ where: { bookingId: id } })
          if (now) return NextResponse.json({ invoiceNumber: now.number })
          continue
        }
        throw err
      }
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
