import { NextRequest, NextResponse } from 'next/server'
import { availability, listServices } from '@/lib/availability'

export const dynamic = 'force-dynamic'

// Public: services, or the free times of one service. No customer data.
export async function GET(req: NextRequest) {
  const serviceId = req.nextUrl.searchParams.get('service')
  if (!serviceId) return NextResponse.json({ services: await listServices() })

  const days = await availability(serviceId)
  if (!days) return NextResponse.json({ error: 'Unknown service' }, { status: 404 })
  return NextResponse.json({ days })
}
