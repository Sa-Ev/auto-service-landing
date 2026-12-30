import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { sendClientConfirmation } from '@/lib/email'
import { createBooking } from '@/lib/availability'
import { parseAdminBooking } from '@/lib/newBooking'

// Booking entered by staff for a phone customer. No Telegram message: the
// service created it itself. E-mail goes to the client only, if one was given.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = parseAdminBooking(await req.json().catch(() => null))
  if (!data) return NextResponse.json({ error }, { status: 400 })

  let result
  try {
    result = await createBooking({ ...data, locale: 'de' })
  } catch (err) {
    console.error('[admin/bookings]', err)
    return NextResponse.json({ error: 'Interner Serverfehler' }, { status: 500 })
  }

  if ('error' in result) {
    return result.error === 'taken'
      ? NextResponse.json({ error: 'Dieser Termin ist bereits vergeben' }, { status: 409 })
      : NextResponse.json({ error: 'Unbekannte Leistung' }, { status: 400 })
  }

  if (data.email) {
    await sendClientConfirmation({ ...data, locale: 'de', serviceName: result.serviceName }).catch((err) =>
      console.error('Email error:', err)
    )
  }

  return NextResponse.json({ id: result.id }, { status: 201 })
}
