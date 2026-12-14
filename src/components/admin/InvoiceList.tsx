import type { InvoiceSnapshot } from '@/lib/invoice'

type Props = {
  bookingId: string
  invoices: { number: string; issuedAt: Date; snapshot: unknown }[]
}

export default function InvoiceList({ bookingId, invoices }: Props) {
  if (invoices.length === 0) return null

  return (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <h2 className="text-base font-semibold text-slate-700 mb-3">Rechnungen</h2>
      <ul className="divide-y divide-slate-100 text-sm">
        {invoices.map((i) => (
          <li key={i.number} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
            <span className="font-medium text-slate-700">{i.number}</span>
            <span className="text-slate-500">{i.issuedAt.toLocaleDateString('de-DE')}</span>
            <span className="ml-auto text-slate-700">
              {(i.snapshot as InvoiceSnapshot).gross.toLocaleString('de-DE', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })} €
            </span>
            <a
              href={`/api/invoice/${bookingId}?number=${i.number}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:text-blue-800 transition"
              aria-label={`PDF ${i.number} öffnen`}
            >
              PDF
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
