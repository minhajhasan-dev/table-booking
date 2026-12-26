import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { isActive, tableList, tableName, type Booking } from '../../../shared/restaurant'
import { addDays, slotStarts, today } from '../../../shared/time'
import { clock, fmtDate, fmtDay, guests } from '../../lib/format'
import { PageTitle } from '../../ui/bits'
import { FloorPlan, planOf, type Mark } from '../../ui/FloorPlan'
import { Link } from '../../ui/router'
import { useNow } from '../../ui/useLive'
import { RECENT_DAYS } from '../../lib/store'
import { BookingDrawer, statusWords, type Open } from './BookingDrawer'
import type { OwnerData } from './types'

// New bookings already announced, so the message doesn't come back after changing page.
const announced = new Set<string>()

export function Today({ rid, restaurant: r, view, past }: OwnerData) {
  const { time, dateOf } = clock(r)
  const clockNow = useNow()
  const now = today(r, new Date(clockNow))
  // Until a day is chosen, the screen stays on today, past midnight too.
  const [chosen, setChosen] = useState<string>()
  const date = chosen ?? now
  const setDate = (d: string) => setChosen(d === now ? undefined : d)
  const [at, setAt] = useState<number>()
  useEffect(() => { if (!chosen) setAt(undefined) }, [now])
  const [open, setOpen] = useState<Open>()
  const [freshId, setFresh] = useState<string>()
  useEffect(() => {
    if (!view?.added || announced.has(view.added.id)) return
    announced.add(view.added.id)
    setFresh(view.added.id)
  }, [view])
  const older = date < addDays(now, 1 - RECENT_DAYS)
  useEffect(() => { if (older) past.want() }, [older])

  // Closed days still show the usual times, so stepping through the week never changes the layout.
  const usual = Object.values(r.hours)[0] ?? [1020, 1260]
  const times = (d: string) => slotStarts(d, { ...r, holidays: [], hours: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [n, r.hours[n] ?? usual])) }).map((s) => s.toISOString())
  const slots = times(date)
  // Today opens on the current time, other days in the middle of the evening.
  const current = slots.findIndex((t) => new Date(t).getTime() + 30 * 60_000 > clockNow)
  const resting = date !== now ? Math.min(4, slots.length - 1) : current >= 0 ? current : slots.length - 1
  const slot = Math.min(at ?? resting, slots.length - 1)
  const moment = slots[slot]

  const bookings = view?.bookings ?? []
  const listed = bookings.filter((b) => dateOf(b.start) === date)
  const active = listed.filter((b) => isActive(b.status))
  // People still seated past their time keep the table until it's marked finished.
  const nowIso = new Date(clockNow).toISOString()
  const over = (b: Booking) => date === now && b.status === 'seated' && b.end <= nowIso
  const during = (t: string) => active.filter((b) => b.start <= t && (t < b.end || (over(b) && t <= nowIso)))
    // Whoever is really at the table is drawn over whoever is due there.
    .sort((a, b) => Number(over(a)) - Number(over(b)))
  const present = during(moment)
  const tables = tableList(r)
  const soon = new Date(clockNow + 30 * 60_000).toISOString()
  const waiting = active.filter(over).flatMap((b) => {
    const next = active.find((x) => x.table === b.table && x.status === 'booked' && x.start <= soon)
    return next ? [{ next, here: b }] : []
  })[0]
  const note = (b: Booking) => (over(b) ? (waiting?.here === b ? 'Next due' : 'Over time') : b.status === 'seated' ? 'Seated' : time(b.start))
  const marks = new Map<number, Mark>(present.map((b) => [b.table, { id: b.id, title: b.name, note: note(b), state: b.status as 'booked' | 'seated' }]))

  const fresh = bookings.find((b) => b.id === freshId && isActive(b.status))
  const show = (b: Booking) => { setDate(dateOf(b.start)); setAt(Math.max(0, times(dateOf(b.start)).indexOf(b.start))); setFresh(undefined) }
  const step = (n: number) => { setDate(addDays(date, n)); setAt(undefined) }
  const shut = slotStarts(date, r).length === 0
  const news = !view || (older && past.loading) ? 'Loading bookings…' : !view.connected ? 'Reconnecting to live updates…'
    : waiting ? `${waiting.next.name} is due at table ${tableName(r, waiting.next.table)}. ${waiting.here.name} is still there.`
    : fresh ? `New: ${fresh.name}, ${guests(fresh.party)}, ${fmtDay(dateOf(fresh.start))} at ${time(fresh.start)}`
    : shut ? 'Closed on this day.' : 'Live. New bookings appear by themselves.'
  const covers = active.reduce((n, b) => n + b.party, 0)

  return (
    <>
      <PageTitle title={date === now ? 'Today' : fmtDay(date)} note={<>{fmtDate(date)}. {view ? `${guests(covers)} in ${active.length} ${active.length === 1 ? 'booking' : 'bookings'}.` : '…'}</>}>
        <div className="flex gap-2">
          <button className="btn-icon" onClick={() => step(-1)} aria-label="Previous day"><ChevronLeft aria-hidden="true" /></button>
          <button className="btn-quiet" onClick={() => { setChosen(undefined); setAt(undefined) }}>Today</button>
          <button className="btn-icon" onClick={() => step(1)} aria-label="Next day"><ChevronRight aria-hidden="true" /></button>
        </div>
        <button className="btn-go min-h-11! px-4 max-sm:w-full" onClick={() => setOpen({ new: { date: date < now ? now : date } })}><Plus size={18} aria-hidden="true" />New booking</button>
      </PageTitle>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <section aria-label="Floor plan" className="card min-w-0 p-3 sm:p-4">
          <fieldset>
            <legend className="sr-only">Time shown on the plan. Taller bars mean more tables taken.</legend>
            <div className="evening overflow-x-auto">
              {slots.map((t, i) => {
                const n = new Set(during(t).map((b) => b.table)).size
                return (
                  <label key={t}>
                    <input type="radio" name="evening" className="sr-only" checked={i === slot} onChange={() => setAt(i)} aria-label={`${time(t)}, ${n} of ${tables.length} tables taken`} />
                    <span className="bar" aria-hidden="true"><i style={{ height: `${(n / tables.length) * 100}%` }} /></span>
                    <span className="when" aria-hidden="true">{time(t).replace(/ [ap]m/, '')}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
          <div className="my-2 flex h-14 items-center gap-4">
            <p role="status" className="line-clamp-2 min-w-0 flex-1 leading-snug font-bold">{news}</p>
            <button className={`min-h-11 shrink-0 underline ${fresh && !waiting ? '' : 'invisible'}`} onClick={() => show(fresh!)}>Show</button>
          </div>
          <FloorPlan {...planOf(r, 'app')} marks={marks} fresh={fresh?.id}
            label={`Floor plan at ${time(moment)}. ${marks.size} of ${tables.length} tables taken.`}
            pick={{
              selected: undefined,
              describe: (t) => {
                const b = present.findLast((x) => x.table === t.no)
                return b ? `Table ${t.label || t.no}, ${b.name}, ${guests(b.party)}, ${b.status}` : `Table ${t.label || t.no}, ${t.seats} seats, free`
              },
              onPick: (t) => { const b = present.findLast((x) => x.table === t.no); setOpen(b ? { booking: b } : { new: { date: date < now ? now : date } }) },
            }} />
        </section>

        <section className="card overflow-hidden" aria-label="Bookings on this day">
          <h2 className="brand px-5 pt-4 pb-3">Bookings</h2>
          <ul className="list h-[440px] overflow-y-auto border-t border-line" tabIndex={0} aria-label="Bookings on this day">
            {view && listed.length === 0 && (
              <li className="p-5">
                <p className="mb-4">No bookings on this day.</p>
                {bookings.length === 0 && <p><Link to="/dashboard/share" className="underline">Share your booking link</Link>, or take one yourself with New booking.</p>}
              </li>
            )}
            {listed.map((b) => (
              <li key={b.id}>
                <button className="row" onClick={() => { if (isActive(b.status)) show(b); setOpen({ booking: b }) }}>
                  <span className="w-16 shrink-0 text-left font-bold sm:w-18">{time(b.start)}</span>
                  <span className="min-w-0 flex-1 text-left"><span className="block truncate font-bold">{b.name}</span><span className="block text-[15px]">{guests(b.party)}, table&nbsp;{tableName(r, b.table)}</span></span>
                  <span className={`tag tag-${b.status} shrink-0 text-center sm:min-w-22`}>{statusWords[b.status]}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <BookingDrawer open={open} onClose={() => setOpen(undefined)} rid={rid} restaurant={r} bookings={bookings} />
    </>
  )
}
