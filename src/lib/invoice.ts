import PDFDocument from 'pdfkit'

// ── Auto-service data (edit here) ─────────────────────────────────────────
export const COMPANY = {
  name: 'Auto Service Muster GmbH',
  owner: 'Hans Muster',
  street: 'Musterstraße 12',
  city: '80331 München',
  phone: '+49 89 123456',
  email: 'info@autoservice-muster.de',
  taxId: 'DE123456789',
}
// ──────────────────────────────────────────────────────────────────────────

type Company = typeof COMPANY

export type InvoiceSnapshot = {
  version: 1
  company: Company
  number: string | null // null = draft
  issuedAt: string // ISO
  customer: { firstName: string; lastName: string; email: string; phone: string }
  licensePlate: string
  appointmentDate: string // ISO
  workItems: { description: string; price: number | null }[]
  partItems: { description: string; quantity: number; price: number | null }[]
  vatPercent: number
  net: number
  vatAmount: number
  gross: number
}

type CardInput = {
  ownerFirst: string
  ownerLast: string
  licensePlate: string
  vatPercent: number
  workItems: { description: string; price: number | null }[]
  partItems: { description: string; quantity: number; price: number | null }[]
}

export function buildSnapshot(
  booking: { email: string; phone: string; date: Date },
  card: CardInput,
  number: string | null,
  issuedAt: Date
): InvoiceSnapshot {
  const workNet = card.workItems.reduce((s, w) => s + (w.price ?? 0), 0)
  const partNet = card.partItems.reduce((s, p) => s + (p.price ?? 0) * p.quantity, 0)
  const net = workNet + partNet
  const vatAmount = net * (card.vatPercent / 100)
  return {
    version: 1,
    company: COMPANY,
    number,
    issuedAt: issuedAt.toISOString(),
    customer: {
      firstName: card.ownerFirst,
      lastName: card.ownerLast,
      email: booking.email,
      phone: booking.phone,
    },
    licensePlate: card.licensePlate,
    appointmentDate: booking.date.toISOString(),
    workItems: card.workItems.map((w) => ({ description: w.description, price: w.price })),
    partItems: card.partItems.map((p) => ({
      description: p.description,
      quantity: p.quantity,
      price: p.price,
    })),
    vatPercent: card.vatPercent,
    net,
    vatAmount,
    gross: net + vatAmount,
  }
}

/** Global sequence: highest issued suffix + 1, so a number is never reused. */
export function nextInvoiceNumber(existing: string[], year: number): string {
  const highest = existing.reduce((max, n) => Math.max(max, Number(n.split('-').pop()) || 0), 0)
  return `RE-${year}-${String(highest + 1).padStart(4, '0')}`
}

function fmt(n: number) {
  return n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
}

const de = (iso: string) => new Date(iso).toLocaleDateString('de-DE')

/** Renders the PDF purely from a snapshot — no DB access. */
export async function renderInvoicePdf(
  s: InvoiceSnapshot,
  displayNumber: string,
  opts: { draft?: boolean; compress?: boolean } = {}
): Promise<Buffer> {
  const COMPANY = s.company
  // bufferPages: footer and draft mark are stamped on every page at the end.
  const doc = new PDFDocument({
    margin: 55,
    size: 'A4',
    bufferPages: true,
    compress: opts.compress ?? true,
  })
  const chunks: Buffer[] = []

  await new Promise<void>((resolve) => {
    doc.on('data', (c: Buffer) => chunks.push(c))
    doc.on('end', resolve)

    const pageW = doc.page.width - 110
    const gray = '#6b7280'
    const dark = '#1e293b'
    const line = '#e2e8f0'
    const contentBottom = doc.page.height - 85 // keep clear of the footer

    doc.fontSize(18).font('Helvetica-Bold').fillColor(dark).text(COMPANY.name, 55, 55)
    doc.fontSize(9).font('Helvetica').fillColor(gray)
      .text(COMPANY.owner, 55, 80)
      .text(`${COMPANY.street}  |  ${COMPANY.city}`, 55, 91)
      .text(`Tel: ${COMPANY.phone}  |  ${COMPANY.email}  |  USt-IdNr: ${COMPANY.taxId}`, 55, 102)

    const rightX = 55 + pageW - 150
    doc.fontSize(10).font('Helvetica-Bold').fillColor(dark)
      .text('RECHNUNG', rightX, 55, { width: 150, align: 'right' })
    doc.fontSize(9).font('Helvetica').fillColor(gray)
      .text(`Nr. ${displayNumber}`, rightX, 70, { width: 150, align: 'right' })
      .text(`Datum: ${de(s.issuedAt)}`, rightX, 83, { width: 150, align: 'right' })

    doc.moveTo(55, 120).lineTo(55 + pageW, 120).strokeColor(line).lineWidth(1).stroke()

    doc.y = 132
    doc.fontSize(9).font('Helvetica-Bold').fillColor(gray).text('KUNDE', 55)
    doc.fontSize(10).font('Helvetica').fillColor(dark)
      .text(`${s.customer.firstName} ${s.customer.lastName}`, 55)
      .text(s.customer.email, 55)
      .text(s.customer.phone, 55)
    doc.moveDown(0.4)
    doc.fontSize(9).font('Helvetica-Bold').fillColor(gray).text('KENNZEICHEN', 55)
    doc.fontSize(10).font('Helvetica').fillColor(dark).text(s.licensePlate || '—', 55)
    doc.moveDown(0.4)
    doc.fontSize(9).font('Helvetica-Bold').fillColor(gray).text('TERMINDATUM', 55)
    doc.fontSize(10).font('Helvetica').fillColor(dark).text(de(s.appointmentDate), 55)

    function tableHeader(y: number) {
      doc.rect(55, y, pageW, 20).fill('#f1f5f9')
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#475569')
      doc.text('Pos.', 60, y + 5, { width: 28 })
      doc.text('Bezeichnung', 92, y + 5, { width: pageW - 160 })
      doc.text('Menge', 55 + pageW - 140, y + 5, { width: 45, align: 'right' })
      doc.text('Preis (€)', 55 + pageW - 90, y + 5, { width: 85, align: 'right' })
    }

    function tableRow(y: number, pos: number, desc: string, qty: string, price: string, shade: boolean) {
      if (shade) doc.rect(55, y, pageW, 18).fill('#f8fafc')
      doc.fontSize(9).font('Helvetica').fillColor(dark)
      doc.text(String(pos), 60, y + 4, { width: 28 })
      doc.text(desc, 92, y + 4, { width: pageW - 160 })
      doc.text(qty, 55 + pageW - 140, y + 4, { width: 45, align: 'right' })
      doc.text(price, 55 + pageW - 90, y + 4, { width: 85, align: 'right' })
    }

    doc.moveDown(1)
    let y = doc.y

    // Rows are positioned by hand, so page breaks are too.
    function ensureSpace(height: number, repeatHeader = false) {
      if (y + height <= contentBottom) return
      doc.addPage()
      y = 55
      if (repeatHeader) {
        tableHeader(y)
        y += 20
      }
    }

    if (s.workItems.length > 0) {
      doc.fontSize(10).font('Helvetica-Bold').fillColor(dark).text('Arbeiten', 55, y)
      y = doc.y + 4
      tableHeader(y)
      y += 20
      s.workItems.forEach((w, i) => {
        ensureSpace(18, true)
        tableRow(y, i + 1, w.description, '1', w.price != null ? fmt(w.price) : '—', i % 2 === 0)
        y += 18
      })
      doc.moveTo(55, y).lineTo(55 + pageW, y).strokeColor(line).lineWidth(0.5).stroke()
      y += 8
    }

    if (s.partItems.length > 0) {
      ensureSpace(60) // heading + table header + first row
      doc.fontSize(10).font('Helvetica-Bold').fillColor(dark).text('Ersatzteile', 55, y)
      y = doc.y + 4
      tableHeader(y)
      y += 20
      s.partItems.forEach((p, i) => {
        ensureSpace(18, true)
        tableRow(y, i + 1, p.description, String(p.quantity), p.price != null ? fmt(p.price) : '—', i % 2 === 0)
        y += 18
      })
      doc.moveTo(55, y).lineTo(55 + pageW, y).strokeColor(line).lineWidth(0.5).stroke()
      y += 8
    }

    const totalsX = 55 + pageW - 200
    ensureSpace(80)

    y += 8
    doc.fontSize(9).font('Helvetica').fillColor(gray).text('Nettobetrag', totalsX, y, { width: 115 })
    doc.fillColor(dark).text(fmt(s.net), totalsX + 115, y, { width: 85, align: 'right' })

    y += 16
    doc.fillColor(gray).text(`MwSt. ${s.vatPercent} %`, totalsX, y, { width: 115 })
    doc.fillColor(dark).text(fmt(s.vatAmount), totalsX + 115, y, { width: 85, align: 'right' })

    y += 4
    doc.moveTo(totalsX, y + 12).lineTo(55 + pageW, y + 12).strokeColor(dark).lineWidth(0.8).stroke()
    y += 16

    doc.fontSize(11).font('Helvetica-Bold').fillColor(dark)
      .text('Gesamtbetrag', totalsX, y, { width: 115 })
    doc.text(fmt(s.gross), totalsX + 115, y, { width: 85, align: 'right' })

    const pages = doc.bufferedPageRange()
    for (let i = pages.start; i < pages.start + pages.count; i++) {
      doc.switchToPage(i)
      doc.page.margins.bottom = 0 // otherwise footer text opens a new page

      const footerY = doc.page.height - 60
      doc.moveTo(55, footerY - 10).lineTo(55 + pageW, footerY - 10).strokeColor(line).lineWidth(0.5).stroke()
      doc.fontSize(8).font('Helvetica').fillColor(gray)
        .text(`${COMPANY.name}  ·  ${COMPANY.owner}  ·  ${COMPANY.street}, ${COMPANY.city}`, 55, footerY, { align: 'center', width: pageW })
        .text(`${COMPANY.phone}  ·  ${COMPANY.email}`, 55, footerY + 12, { align: 'center', width: pageW })

      if (opts.draft) {
        const cx = doc.page.width / 2
        const cy = doc.page.height / 2
        doc.save()
        doc.rotate(-45, { origin: [cx, cy] })
        doc.fontSize(100).font('Helvetica-Bold').fillColor('#dc2626').fillOpacity(0.18)
        doc.text('ENTWURF', cx - doc.widthOfString('ENTWURF') / 2, cy - 50, { lineBreak: false })
        doc.restore()
      }
    }

    doc.end()
  })

  return Buffer.concat(chunks)
}
