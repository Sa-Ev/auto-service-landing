import { NextRequest, NextResponse } from 'next/server'
import { sendBookingEmails } from '@/lib/email'
import { sendTelegramNotification } from '@/lib/telegram'
import { createBooking } from '@/lib/availability'
import { parseAdminBooking } from '@/lib/newBooking'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null)
    const { data } = parseAdminBooking(body)

    // Online bookings need an e-mail; staff bookings may omit it.
    if (!data || !data.email) {
      return NextResponse.json({ error: 'Alle Felder sind erforderlich' }, { status: 400 })
    }

    const locale = ['de', 'ru', 'en'].includes(body.locale) ? body.locale : 'de'
    const result = await createBooking({ ...data, locale })

    if ('error' in result) {
      return result.error === 'taken'
        ? NextResponse.json({ error: 'Dieser Termin ist bereits vergeben' }, { status: 409 })
        : NextResponse.json({ error: 'Unbekannte Leistung' }, { status: 400 })
    }

    const notification = { ...data, locale, serviceName: result.serviceName }
    await Promise.all([
      sendBookingEmails(notification).catch((err) => console.error('Email error:', err)),
      sendTelegramNotification(notification).catch((err) => console.error('Telegram error:', err)),
    ])

    return NextResponse.json({ id: result.id }, { status: 201 })
  } catch (error) {
    console.error('Booking error:', error)
    return NextResponse.json({ error: 'Interner Serverfehler' }, { status: 500 })
  }
}
