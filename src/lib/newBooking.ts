export type AdminBookingInput = {
  firstName: string
  lastName: string
  phone: string
  email: string // '' if the caller gave none
  date: string // YYYY-MM-DD
  time: string // HH:MM
  serviceId: string
  note: string
}

/** Validates a booking that staff enter for a phone customer. */
export function parseAdminBooking(
  body: unknown
): { data: AdminBookingInput; error?: never } | { data?: never; error: string } {
  const b = (body ?? {}) as Record<string, unknown>
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  const data = {
    firstName: text(b.firstName),
    lastName: text(b.lastName),
    phone: text(b.phone),
    email: text(b.email),
    date: text(b.date),
    time: text(b.time),
    serviceId: text(b.serviceId),
    note: text(b.note).slice(0, 500),
  }

  if (!data.firstName || !data.lastName || !data.phone) {
    return { error: 'Vorname, Nachname und Telefon sind erforderlich' }
  }
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    return { error: 'Ungültige E-Mail-Adresse' }
  }
  const day = new Date(`${data.date}T10:00:00.000Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || Number.isNaN(day.getTime())) {
    return { error: 'Bitte ein Datum wählen' }
  }
  if (!data.serviceId) return { error: 'Bitte eine Leistung wählen' }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(data.time)) return { error: 'Bitte eine Uhrzeit wählen' }
  return { data }
}
