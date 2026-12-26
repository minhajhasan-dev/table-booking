import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { isActive, tableName, type Booking } from '../../../shared/restaurant'
import { addDays, today } from '../../../shared/time'
import { clock, fmtDate, guests } from '../../lib/format'
import { db } from '../../lib/firebase'
import { deleteBookings, message, RECENT_DAYS } from '../../lib/store'
import { Confirm, PageTitle, toast } from '../../ui/bits'
import { BookingDrawer, statusWords, type Open } from './BookingDrawer'
import type { OwnerData } from './types'

const tabs = {
  upcoming: { label: 'Upcoming', keep: (b: Booking) => isActive(b.status) && new Date(b.end) > new Date() },
  past: { label: 'Past', keep: (b: Booking) => b.status === 'done' || (isActive(b.status) && new Date(b.end) <= new Date()) },
  missed: { label: 'Cancelled and no-show', keep: (b: Booking) => b.status === 'cancelled' || b.status === 'no_show' },
}
const SHOWN = 100

export function Bookings({ rid, restaurant: r, view, past }: OwnerData) {
  const [tab, setTab] = useState<keyof typeof tabs>('upcoming')
  const [search, setSearch] = useState('')
  const [date, setDate] = useState('')
  const [open, setOpen] = useState<Open>()
  const { time, dateOf } = clock(r)
  const older = tab !== 'upcoming' || (!!date && date < addDays(today(r), 1 - RECENT_DAYS))
  useEffect(() => { if (older) past.want() }, [older])
  const loading = !view || (older && past.loading)
  const all = view?.bookings ?? []
  const text = search.trim().toLowerCase()
  const found = all.filter((b) => tabs[tab].keep(b) && (!date || dateOf(b.start) === date) && (!text || `${b.name} ${b.phone}`.toLowerCase().includes(text)))
  const ordered = tab === 'upcoming' ? found : [...found].reverse()
  const days = new Map<string, Booking[]>()
  for (const b of ordered.slice(0, SHOWN)) days.set(dateOf(b.start), [...(days.get(dateOf(b.start)) ?? []), b])

  return (
    <div className="max-w-[900px]">
      <PageTitle title="Bookings">
        <button className="btn-go min-h-11! px-4" onClick={() => setOpen({ new: {} })}><Plus size={18} aria-hidden="true" />New booking</button>
      </PageTitle>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Show">
        {Object.entries(tabs).map(([id, t]) => (
          <button key={id} className={id === tab ? 'btn-solid' : 'btn-quiet'} aria-pressed={id === tab} onClick={() => setTab(id as keyof typeof tabs)}>{t.label}</button>
        ))}
      </div>
      <div className="mb-5 grid gap-2 sm:grid-cols-[1fr_200px]">
        <input className="field" type="search" placeholder="Search by name or phone" aria-label="Search by name or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
        <input className="field" type="date" aria-label="Only this date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      {tab === 'missed' && !loading && found.length > 0 && (
        <div className="mb-5">
          <Confirm question={`Delete ${found.length === 1 ? 'this booking' : `these ${found.length} bookings`} for good? No-shows also leave guest history.`} yes="Delete"
            onYes={() => deleteBookings(db, rid, found.map((b) => b.id)).then(() => toast('Deleted'), (e) => toast(message(e)))}>
            {found.length === 1 ? 'Delete 1 booking' : `Delete all ${found.length}`}
          </Confirm>
        </div>
      )}
      {loading ? <p role="status">Loading bookings…</p> : !found.length ? <p className="card p-6">No bookings match.</p> : (
        <div className="grid grid-cols-1 gap-6">
          {[...days].map(([day, list]) => (
            <section key={day} aria-label={fmtDate(day)}>
              <h2 className="mb-2 font-bold">{fmtDate(day)}</h2>
              <ul className="list card overflow-hidden">
                {list.map((b) => (
                  <li key={b.id}>
                    <button className="row" onClick={() => setOpen({ booking: b })}>
                      <span className="w-18 shrink-0 text-left font-bold">{time(b.start)}</span>
                      <span className="min-w-0 flex-1 text-left">
                        <span className="block truncate font-bold">{b.name}</span>
                        <span className="block truncate text-[15px]">{guests(b.party)}, table {tableName(r, b.table)}{b.note && `. ${b.note}`}</span>
                      </span>
                      <span className={`tag tag-${b.status} shrink-0`}>{statusWords[b.status]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {found.length > SHOWN && <p>Showing {SHOWN} of {found.length}. Search or pick a date to narrow it down.</p>}
        </div>
      )}
      <BookingDrawer open={open} onClose={() => setOpen(undefined)} rid={rid} restaurant={r} bookings={all} />
    </div>
  )
}
