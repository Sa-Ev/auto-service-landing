'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import BookingCalendar, { type DaySlots } from './BookingCalendar'

interface Props {
  onSuccess: () => void
}

type Service = { id: string; name: Record<string, string> }

const EMPTY = { firstName: '', lastName: '', email: '', phone: '', note: '' }

const INPUT =
  'bg-transparent border border-slate-500 text-slate-200 placeholder-slate-500 rounded-lg px-4 py-2 text-sm focus:border-yellow-400 focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-yellow-400 transition-colors duration-200'

const HEADING = 'text-lg font-semibold text-slate-300 mb-3'

const choice = (selected: boolean) =>
  `rounded-lg border px-3 py-2 text-sm font-medium transition cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-yellow-400 ${
    selected ? 'bg-blue-600 text-white border-blue-600' : 'text-slate-300 border-slate-500 hover:border-blue-200'
  }`

export default function BookingForm({ onSuccess }: Props) {
  const t = useTranslations('booking')
  const tc = useTranslations('common')
  const locale = useLocale()

  const [services, setServices] = useState<Service[] | null>(null)
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [days, setDays] = useState<DaySlots[] | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const [time, setTime] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  // Ignore a late answer for a service that is no longer selected.
  const wanted = useRef<string | null>(null)

  useEffect(() => {
    fetch('/api/availability')
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => setServices(data.services))
      .catch(() => setError(tc('networkError')))
  }, [tc])

  const loadDays = useCallback(
    async (id: string) => {
      wanted.current = id
      try {
        const res = await fetch(`/api/availability?service=${encodeURIComponent(id)}`)
        if (!res.ok) throw new Error()
        const data = await res.json()
        if (wanted.current === id) setDays(data.days)
      } catch {
        setError(tc('networkError'))
      }
    },
    [tc]
  )

  const chooseService = (id: string) => {
    setServiceId(id)
    setDays(null)
    setDate(null)
    setTime(null)
    setError('')
    loadDays(id)
  }

  const times = days?.find((d) => d.date === date)?.times ?? []

  const isValid =
    serviceId && date && time && form.firstName && form.lastName && form.email && form.phone

  const handleReset = () => {
    wanted.current = null
    setForm(EMPTY)
    setServiceId(null)
    setDays(null)
    setDate(null)
    setTime(null)
    setError('')
  }

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!isValid) return
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, serviceId, date, time, locale }),
      })

      if (res.status === 409) {
        setTime(null)
        setError(t('taken'))
        await loadDays(serviceId)
        return
      }
      if (!res.ok) {
        setError(t('error'))
        return
      }

      onSuccess()
    } catch {
      setError(tc('networkError'))
    } finally {
      setLoading(false)
    }
  }

  const field = (name: 'firstName' | 'lastName' | 'email' | 'phone', type: string, autoComplete: string) => (
    <>
      <label htmlFor={`booking-${name}`} className="sr-only">{t(name)}</label>
      <input
        id={`booking-${name}`}
        required
        name={name}
        type={type}
        autoComplete={autoComplete}
        placeholder={t(name)}
        value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
        className={INPUT}
      />
    </>
  )

  return (
    <div className="flex flex-col gap-6 dark-form">
      <fieldset>
        <legend className={HEADING}>{t('selectService')}</legend>
        {!services ? (
          !error && <div role="status" className="text-slate-400 py-2">{tc('loading')}</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {services.map((s) => (
              <label key={s.id} className={choice(serviceId === s.id)}>
                <input
                  type="radio"
                  name="service"
                  value={s.id}
                  checked={serviceId === s.id}
                  onChange={() => chooseService(s.id)}
                  className="sr-only"
                />
                {s.name[locale] ?? s.name.de}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {serviceId && (
        <div>
          <h3 className={HEADING}>{t('selectDate')}</h3>
          {!days ? (
            <div role="status" className="text-slate-400 text-center py-4">{tc('loading')}</div>
          ) : (
            <BookingCalendar
              days={days}
              selectedDate={date}
              onDateSelect={(d) => {
                setDate(d)
                setTime(null)
                setError('')
              }}
            />
          )}
        </div>
      )}

      {times.length > 0 && (
        <div>
          <h3 className={HEADING}>{t('selectTime')}</h3>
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
        </div>
      )}

      {time && (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            {field('firstName', 'text', 'given-name')}
            {field('lastName', 'text', 'family-name')}
          </div>
          {field('email', 'email', 'email')}
          {field('phone', 'tel', 'tel')}
          <label htmlFor="booking-note" className="sr-only">{t('noteLabel')}</label>
          <textarea
            id="booking-note"
            name="note"
            rows={3}
            maxLength={500}
            placeholder={t('noteLabel')}
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            className={INPUT}
          />

          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="flex-1 border border-slate-500 text-slate-300 font-medium py-2 px-4 rounded-lg hover:border-slate-300 hover:text-slate-100 transition-colors"
            >
              {t('reset')}
            </button>
            <button
              type="submit"
              disabled={!isValid || loading}
              className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 disabled:text-slate-400 text-white font-bold py-2 px-4 rounded-lg transition"
            >
              {loading ? tc('loading') : t('submit')}
            </button>
          </div>
        </form>
      )}

      {error && <div role="alert" className="text-red-500 text-sm">{error}</div>}
    </div>
  )
}
