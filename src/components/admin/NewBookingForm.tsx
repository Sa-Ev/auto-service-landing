'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'

type Day = { date: string; available: boolean }

const FIELDS = [
  { name: 'firstName', label: 'Vorname', type: 'text', required: true },
  { name: 'lastName', label: 'Nachname', type: 'text', required: true },
  { name: 'phone', label: 'Telefon', type: 'tel', required: true },
  { name: 'email', label: 'E-Mail (optional)', type: 'email', required: false },
] as const

const dayLabel = (date: string) =>
  new Date(`${date}T10:00:00.000Z`).toLocaleDateString('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  })

export default function NewBookingForm() {
  const router = useRouter()
  const [days, setDays] = useState<Day[] | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const [form, setForm] = useState({ firstName: '', lastName: '', phone: '', email: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadDays = useCallback(async () => {
    try {
      const res = await fetch('/api/bookings/available-dates')
      if (!res.ok) throw new Error()
      setDays(await res.json())
    } catch {
      setError('Termine konnten nicht geladen werden. Bitte Seite neu laden.')
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after await
    loadDays()
  }, [loadDays])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/admin/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, date }),
      })
      if (res.ok) {
        router.push('/admin/dashboard')
        router.refresh()
        return
      }
      const body = await res.json().catch(() => null)
      setError(body?.error ?? 'Termin konnte nicht gespeichert werden.')
      // The date was taken meanwhile: show the current calendar.
      if (res.status === 409) {
        setDate(null)
        await loadDays()
      }
    } catch {
      setError('Netzwerkfehler. Bitte erneut versuchen.')
    }
    setSaving(false)
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-sm p-6">
        <h2 className="text-base font-semibold text-slate-700 mb-4">Datum wählen</h2>
        {!days ? (
          <p className="text-sm text-slate-400">Wird geladen…</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {days.map((d) => (
              <button
                key={d.date}
                type="button"
                disabled={!d.available}
                aria-pressed={date === d.date}
                onClick={() => {
                  setDate(d.date)
                  setSaving(false)
                  setError('')
                }}
                className={`rounded-lg border px-3 py-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${
                  date === d.date
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-300 text-slate-700 hover:border-blue-500'
                }`}
              >
                {dayLabel(d.date)}
                {!d.available && <span className="block text-xs font-normal">Belegt</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {date && (
        <form onSubmit={submit} className="bg-white rounded-xl shadow-sm p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-700">Kontaktdaten</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FIELDS.map((f) => (
              <label key={f.name} className="block text-xs font-medium text-slate-500">
                {f.label}
                <input
                  type={f.type}
                  name={f.name}
                  required={f.required}
                  // Staff type a customer's data, not their own.
                  autoComplete="off"
                  value={form[f.name]}
                  onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </label>
            ))}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium px-6 py-2 rounded-lg transition text-sm"
          >
            {saving ? 'Speichern…' : 'Termin speichern'}
          </button>
        </form>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
