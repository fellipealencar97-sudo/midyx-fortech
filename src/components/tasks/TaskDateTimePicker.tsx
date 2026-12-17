'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react'

function localInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function parseValue(value: string) {
  const [datePart, timePart = '10:00'] = value.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  const [hours, minutes] = timePart.split(':').map(Number)
  const date = new Date(year || new Date().getFullYear(), (month || 1) - 1, day || 1, hours || 0, minutes || 0)
  return Number.isNaN(date.getTime()) ? new Date() : date
}

export function TaskDateTimePicker({ value, onChange, disabled = false }: { value: string; onChange: (nextValue: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const selected = parseValue(value)
  const [viewMonth, setViewMonth] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1))
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const outside = (event: MouseEvent) => { if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', outside)
    window.addEventListener('keydown', escape)
    return () => { document.removeEventListener('mousedown', outside); window.removeEventListener('keydown', escape) }
  }, [open])

  const days = useMemo(() => {
    const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1)
    const start = new Date(first)
    start.setDate(1 - first.getDay())
    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(start)
      day.setDate(start.getDate() + index)
      return day
    })
  }, [viewMonth])

  function updateDate(day: Date) {
    const next = new Date(day.getFullYear(), day.getMonth(), day.getDate(), selected.getHours(), selected.getMinutes())
    onChange(localInputValue(next))
  }
  function updateTime(time: string) {
    const [hours, minutes] = time.split(':').map(Number)
    const next = new Date(selected.getFullYear(), selected.getMonth(), selected.getDate(), hours || 0, minutes || 0)
    onChange(localInputValue(next))
  }
  function shortcut(offset: number) {
    const day = new Date(); day.setDate(day.getDate() + offset)
    const next = new Date(day.getFullYear(), day.getMonth(), day.getDate(), selected.getHours(), selected.getMinutes())
    onChange(localInputValue(next)); setViewMonth(new Date(day.getFullYear(), day.getMonth(), 1))
  }

  return <div className="relative" ref={rootRef}>
    <button type="button" disabled={disabled} onClick={() => { setViewMonth(new Date(selected.getFullYear(), selected.getMonth(), 1)); setOpen((current) => !current) }} className="flex h-10 w-full items-center gap-2 rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-3.5 text-left text-sm text-slate-900 dark:text-white disabled:opacity-50">
      <CalendarDays className="h-4 w-4 shrink-0 text-[#A78BFA]" />
      <span className="truncate">{selected.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
    </button>
    {open && <div className="absolute left-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-[#1E1C2E] bg-white dark:bg-[#13121D] p-4 shadow-2xl shadow-black/50">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" aria-label="Mês anterior" onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))} className="rounded-lg p-2 text-[#94A3B8] hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-[#1E1C2E] dark:hover:text-white dark:text-white cursor-pointer"><ChevronLeft className="h-4 w-4" /></button>
        <span className="text-sm font-semibold capitalize text-slate-900 dark:text-white">{viewMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</span>
        <button type="button" aria-label="Próximo mês" onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))} className="rounded-lg p-2 text-[#94A3B8] hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-[#1E1C2E] dark:hover:text-white dark:text-white cursor-pointer"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] font-medium text-[#94A3B8]">{['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((day) => <span key={day} className="py-2">{day}</span>)}</div>
      <div className="grid grid-cols-7 gap-1">{days.map((day) => {
        const same = day.toDateString() === selected.toDateString()
        const today = day.toDateString() === new Date().toDateString()
        return <button key={day.toISOString()} type="button" onClick={() => updateDate(day)} className={`h-9 rounded-lg text-sm transition ${same ? 'bg-[#7C3AED] text-white' : today ? 'border border-[#A78BFA] text-violet-700 dark:text-[#C4B5FD]' : day.getMonth() === viewMonth.getMonth() ? 'text-slate-200 hover:bg-[#1E1C2E]' : 'text-slate-600 hover:bg-[#1E1C2E]'}`}>{day.getDate()}</button>
      })}</div>
      <div className="mt-4 flex gap-2">{[['Hoje', 0], ['Amanhã', 1], ['+7 dias', 7]].map(([label, offset]) => <button key={label} type="button" onClick={() => shortcut(Number(offset))} className="flex-1 rounded-lg border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-2 py-2 text-xs text-violet-700 dark:text-[#C4B5FD] hover:border-[#7C3AED]">{label}</button>)}</div>
      <div className="mt-4 border-t border-[#1E1C2E] pt-4">
        <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#94A3B8]"><Clock className="h-3.5 w-3.5" />Horários comerciais</div>
        <div className="grid grid-cols-4 gap-1.5">{['08:30', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'].map((time) => <button key={time} type="button" onClick={() => updateTime(time)} className={`rounded-lg border px-1 py-2 text-xs ${`${String(selected.getHours()).padStart(2, '0')}:${String(selected.getMinutes()).padStart(2, '0')}` === time ? 'border-[#7C3AED] bg-[#7C3AED]/20 text-slate-900 dark:text-white' : 'border-[#1E1C2E] text-slate-700 dark:text-slate-300 hover:bg-[#1E1C2E]'}`}>{time}</button>)}</div>
        <label className="mt-3 flex items-center justify-between text-xs text-[#94A3B8]">Ajustar horário<input type="time" value={`${String(selected.getHours()).padStart(2, '0')}:${String(selected.getMinutes()).padStart(2, '0')}`} onChange={(event) => updateTime(event.target.value)} className="rounded-lg border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-2 py-1.5 text-sm text-slate-900 dark:text-white" /></label>
      </div>
      <button type="button" onClick={() => setOpen(false)} className="mt-4 w-full rounded-xl bg-[#7C3AED] py-2.5 text-sm font-semibold text-slate-900 dark:text-white hover:bg-[#6D28D9]">Confirmar</button>
    </div>}
  </div>
}
