'use client'

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'

type Service = { id: string; name: { de: string } }
type Day = { date: string; times: string[] }

const FIELDS = [
  { name: 'firstName', label: 'Vorname', type: 'text', required: true },
  { name: 'lastName', label: 'Nachname', type: 'text', required: true },
  { name: 'phone', label: 'Telefon', type: 'tel', required: true },
  { name: 'email', label: 'E-Mail (optional)', type: 'email', required: false },
] as const

const INPUT =
  'mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400'

const choice = (selected: boolean) =>
  `rounded-lg border px-3 py-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${
    selected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 text-slate-700 hover:border-blue-500'
  }`

const dayLabel = (date: string) =>
  new Date(`${date}T12:00:00.000Z`).toLocaleDateString('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  })

export default function NewBookingForm() {
  const router = useRouter()
  const [services, setServices] = useState<Service[] | null>(null)
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [days, setDays] = useState<Day[] | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const [time, setTime] = useState<string | null>(null)
  const [form, setForm] = useState({ firstName: '', lastName: '', phone: '', email: '', note: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  // Ignore a late answer for a service that is no longer selected.
  const wanted = useRef<string | null>(null)

  const failed = 'Termine konnten nicht geladen werden. Bitte Seite neu laden.'

  useEffect(() => {
    fetch('/api/availability')
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => setServices(data.services))
      .catch(() => setError(failed))
  }, [])

  const loadDays = useCallback(async (id: string) => {
    wanted.current = id
    try {
      const res = await fetch(`/api/availability?service=${encodeURIComponent(id)}`)
      if (!res.ok) throw new Error()
      const data = await res.json()
      if (wanted.current === id) setDays(data.days)
    } catch {
      setError(failed)
    }
  }, [])

  const chooseService = (id: string) => {
    setServiceId(id)
    setDays(null)
    setDate(null)
    setTime(null)
    setError('')
    loadDays(id)
  }

  const times = days?.find((d) => d.date === date)?.times ?? []

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!serviceId) return
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/admin/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, serviceId, date, time }),
      })
      if (res.ok) {
        router.push('/admin/dashboard')
        router.refresh()
        return
      }
      const body = await res.json().catch(() => null)
      setError(body?.error ?? 'Termin konnte nicht gespeichert werden.')
      // The time was taken meanwhile: show the current free times.
      if (res.status === 409) {
        setTime(null)
        await loadDays(serviceId)
      }
    } catch {
      setError('Netzwerkfehler. Bitte erneut versuchen.')
    }
    setSaving(false)
  }

  const card = 'bg-white rounded-xl shadow-sm p-6'
  const heading = 'text-base font-semibold text-slate-700 mb-4'

  return (
    <div className="space-y-6">
      <div className={card}>
        <h2 className={heading}>Leistung wählen</h2>
        {!services ? (
          <p className="text-sm text-slate-400">Wird geladen…</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {services.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={serviceId === s.id}
                onClick={() => chooseService(s.id)}
                className={choice(serviceId === s.id)}
              >
                {s.name.de}
              </button>
            ))}
          </div>
        )}
      </div>

      {serviceId && (
        <div className={card}>
          <h2 className={heading}>Datum wählen</h2>
          {!days ? (
            <p className="text-sm text-slate-400">Wird geladen…</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {days.map((d) => (
                <button
                  key={d.date}
                  type="button"
                  disabled={d.times.length === 0}
                  aria-pressed={date === d.date}
                  onClick={() => {
                    setDate(d.date)
                    setTime(null)
                    setError('')
                  }}
                  className={choice(date === d.date)}
                >
                  {dayLabel(d.date)}
                  {d.times.length === 0 && <span className="block text-xs font-normal">Nicht frei</span>}
                </button>
              ))}
            </div>
          )}

          {times.length > 0 && (
            <>
              <h2 className={`${heading} mt-6`}>Uhrzeit wählen</h2>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {times.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={time === value}
                    onClick={() => {
                      setTime(value)
                      setError('')
                    }}
                    className={choice(time === value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {time && (
        <form onSubmit={submit} className={`${card} space-y-4`}>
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
                  className={INPUT}
                />
              </label>
            ))}
          </div>
          <label className="block text-xs font-medium text-slate-500">
            Notiz (optional)
            <textarea
              name="note"
              rows={3}
              maxLength={500}
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              className={INPUT}
            />
          </label>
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
