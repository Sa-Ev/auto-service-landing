// Extra lines of booking notifications (e-mail and Telegram).

export type AppointmentInfo = {
  time?: string
  serviceName?: { de: string; ru: string; en: string }
  note?: string
}

const LABELS = {
  de: { time: 'Uhrzeit', service: 'Leistung', note: 'Notiz' },
  ru: { time: 'Время', service: 'Услуга', note: 'Заметка' },
  en: { time: 'Time', service: 'Service', note: 'Note' },
}

export function appointmentRows(
  d: AppointmentInfo,
  lang: 'de' | 'ru' | 'en',
  withNote = false
): [string, string][] {
  const rows: [string, string | undefined][] = [
    [LABELS[lang].time, d.time],
    [LABELS[lang].service, d.serviceName?.[lang]],
    [LABELS[lang].note, withNote ? d.note : undefined],
  ]
  return rows.filter((r): r is [string, string] => Boolean(r[1]))
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Telegram "Markdown" mode rejects the whole message on a stray _ * ` [ */
export function escapeMarkdown(text: string): string {
  return text.replace(/[_*`[]/g, '\\$&')
}

/** Client-supplied contact data, safe to place into an HTML mail body. */
export function escapeContact<T extends { firstName: string; lastName: string; email: string; phone: string }>(
  d: T
): T {
  return {
    ...d,
    firstName: escapeHtml(d.firstName),
    lastName: escapeHtml(d.lastName),
    email: escapeHtml(d.email),
    phone: escapeHtml(d.phone),
  }
}
