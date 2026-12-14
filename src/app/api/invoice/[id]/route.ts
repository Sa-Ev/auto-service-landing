import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { buildSnapshot, renderInvoicePdf, type InvoiceSnapshot } from '@/lib/invoice'

function pdfResponse(buffer: Buffer, number: string) {
  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="Rechnung-${number}.pdf"`,
    },
  })
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { id } = await params

    // 1. Issued invoice → always render from the frozen snapshot.
    const invoice = await prisma.invoice.findUnique({ where: { bookingId: id } })
    if (invoice) {
      const buffer = await renderInvoicePdf(invoice.snapshot as unknown as InvoiceSnapshot, invoice.number)
      return pdfResponse(buffer, invoice.number)
    }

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
    if (!booking || !card) {
      return NextResponse.json({ error: 'Keine Reparaturkarte gefunden' }, { status: 404 })
    }

    // 2. Legacy: number was issued before snapshots existed → freeze it now
    //    from the current data (best possible state), then render.
    if (card.invoiceNumber) {
      const issuedAt = card.invoicedAt ?? new Date()
      const snapshot = buildSnapshot(booking, card, card.invoiceNumber, issuedAt)
      try {
        await prisma.invoice.create({
          data: { number: card.invoiceNumber, bookingId: id, issuedAt, snapshot },
        })
      } catch (err) {
        if ((err as { code?: string }).code !== 'P2002') throw err
      }
      const buffer = await renderInvoicePdf(snapshot, card.invoiceNumber)
      return pdfResponse(buffer, card.invoiceNumber)
    }

    // 3. Not issued yet → draft preview from live data (not stored).
    const draftNumber = `RE-ENTWURF-${id.slice(-6).toUpperCase()}`
    const snapshot = buildSnapshot(booking, card, null, new Date())
    const buffer = await renderInvoicePdf(snapshot, draftNumber)
    return pdfResponse(buffer, draftNumber)
  } catch (err) {
    console.error('[invoice/pdf]', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    )
  }
}
