import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { authOptions } from '@/lib/auth'
import NewBookingForm from '@/components/admin/NewBookingForm'

export default async function NewBookingPage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link
          href="/admin/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition"
        >
          ← Zurück zum Dashboard
        </Link>
        <h1 className="text-xl font-bold text-slate-800">Neuer Termin</h1>
        <NewBookingForm />
      </div>
    </div>
  )
}
