import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { sendClientConfirmation } from '@/lib/email'
import { parseAdminBooking } from '@/lib/newBooking'

// Booking entered by staff for a phone customer. No Telegram message: the
// service created it itself. E-mail goes to the client only, if one was given.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = parseAdminBooking(await req.json().catch(() => null))
  if (!data) return NextResponse.json({ error }, { status: 400 })

  let id: string
  try {
    const booking = await prisma.booking.create({
      data: { ...data, date: new Date(`${data.date}T10:00:00.000Z`), locale: 'de' },
    })
    id = booking.id
  } catch (err) {
    // Booking.date is unique.
    if ((err as { code?: string }).code === 'P2002') {
      return NextResponse.json({ error: 'Dieser Termin ist bereits vergeben' }, { status: 409 })
    }
    console.error('[admin/bookings]', err)
    return NextResponse.json({ error: 'Interner Serverfehler' }, { status: 500 })
  }

  if (data.email) {
    await sendClientConfirmation({ ...data, locale: 'de' }).catch((err) =>
      console.error('Email error:', err)
    )
  }

  return NextResponse.json({ id }, { status: 201 })
}
