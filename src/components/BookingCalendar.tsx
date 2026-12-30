'use client'

import { useTranslations, useLocale } from 'next-intl'

export interface DaySlots {
  date: string
  times: string[]
}

interface Props {
  days: DaySlots[]
  selectedDate: string | null
  onDateSelect: (date: string) => void
}

export default function BookingCalendar({ days, selectedDate, onDateSelect }: Props) {
  const t = useTranslations('booking')
  const locale = useLocale()

  return (
    <div className="bg-[#000111] grid grid-cols-2 sm:grid-cols-5 gap-2">
      {days.map((day) => {
        const date = new Date(day.date + 'T12:00:00')
        const available = day.times.length > 0
        const isSelected = selectedDate === day.date

        return (
          <button
            key={day.date}
            type="button"
            aria-pressed={available ? isSelected : undefined}
            disabled={!available}
            onClick={() => onDateSelect(day.date)}
            className={`
              px-1 py-2 rounded-lg text-sm font-medium transition border
              ${!available
                ? 'bg-zinc-800 text-slate-500 cursor-not-allowed border-zinc-700'
                : isSelected
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-[#000111] text-slate-300 border border-slate-400 hover:border-blue-200 hover:border-2 cursor-pointer'
              }
            `}
          >
            <div className="font-semibold">
              {date.toLocaleDateString(locale, { weekday: 'short' })}
            </div>
            <div>
              {date.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })}
            </div>
            {!available && <div className="text-xs mt-1">{t('noSlots')}</div>}
          </button>
        )
      })}
    </div>
  )
}
