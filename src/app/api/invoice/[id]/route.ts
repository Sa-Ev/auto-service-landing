import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { buildSnapshot, renderInvoicePdf, type InvoiceSnapshot } from '@/lib/invoice'
import { cardWithItems, ensureFrozen } from '@/lib/invoiceStore'

function pdfResponse(buffer: Buffer, filename: string) {
  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}.pdf"`,
    },
  })
}

// [id] is the booking id.
//   ?number=RE-…  → that issued invoice of the booking
//   ?draft=1      → draft of the current card; 409 if it is already issued
//   neither       → current repair card: its invoice if issued, else a draft
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { id } = await params
    await ensureFrozen(id)

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { repairCard: { include: cardWithItems } },
    })
    const card = booking?.repairCard
    const wantsDraft = req.nextUrl.searchParams.has('draft')
    if (wantsDraft && card?.invoiceNumber) {
      return NextResponse.json({ error: 'Rechnung bereits ausgestellt' }, { status: 409 })
    }
    const number = req.nextUrl.searchParams.get('number') ?? card?.invoiceNumber

    if (number) {
      const invoice = await prisma.invoice.findFirst({ where: { number, bookingId: id } })
      if (!invoice) return NextResponse.json({ error: 'Rechnung nicht gefunden' }, { status: 404 })
      const buffer = await renderInvoicePdf(invoice.snapshot as unknown as InvoiceSnapshot, number)
      return pdfResponse(buffer, `Rechnung-${number}`)
    }

    if (!booking || !card) {
      return NextResponse.json({ error: 'Keine Reparaturkarte gefunden' }, { status: 404 })
    }
    // Draft preview from live data, never stored.
    const snapshot = buildSnapshot(booking, card, null, new Date())
    const buffer = await renderInvoicePdf(snapshot, 'ENTWURF', { draft: true })
    return pdfResponse(buffer, 'Rechnungsentwurf')
  } catch (err) {
    console.error('[invoice/pdf]', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    )
  }
}
