import { formatTime, toLocal } from '@/lib/slots'

/** "07.01.2027, 10:00"; old bookings have no time (no endsAt). */
export function appointment(b: { date: Date; endsAt: Date | null }): string {
  const day = b.date.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Europe/Berlin',
  })
  return b.endsAt ? `${day}, ${formatTime(toLocal(b.date).minutes)}` : day
}

export function serviceName(service: { name: unknown } | null): string {
  return (service?.name as { de: string } | undefined)?.de ?? ''
}
