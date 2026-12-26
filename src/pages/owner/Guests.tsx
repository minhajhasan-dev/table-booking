import { useEffect, useState } from 'react'
import { tableName, type Booking } from '../../../shared/restaurant'
import { clock, fmtDate, guests } from '../../lib/format'
import { Drawer, PageTitle } from '../../ui/bits'
import { statusWords } from './BookingDrawer'
import type { OwnerData } from './types'

type Guest = { key: string; name: string; phone: string; visits: number; missed: number; coming: number; bookings: Booking[] }

/** One row per person: online guests by account, phone and walk-in guests by name and number. */
function people(bookings: Booking[], owner: string) {
  const all = new Map<string, Guest>()
  for (const b of bookings) {
    const key = b.guest === owner ? `${b.name.toLowerCase()}|${b.phone}` : b.guest
    const g = all.get(key) ?? { key, name: b.name, phone: b.phone, visits: 0, missed: 0, coming: 0, bookings: [] }
    g.name = b.name
    g.phone = b.phone || g.phone
    g.bookings.push(b)
    if (b.status === 'done' || b.status === 'seated') g.visits++
    if (b.status === 'no_show') g.missed++
    if (b.status === 'booked' && new Date(b.end) > new Date()) g.coming++
    all.set(key, g)
  }
  return [...all.values()].sort((a, b) => b.visits - a.visits || a.name.localeCompare(b.name))
}

export function Guests({ rid, restaurant: r, view, past }: OwnerData) {
  const [search, setSearch] = useState('')
  const [key, setKey] = useState<string>()
  const { time, dateOf } = clock(r)
  useEffect(() => { past.want() }, [])
  const all = people(view?.bookings ?? [], rid)
  const found = all.filter((g) => `${g.name} ${g.phone}`.toLowerCase().includes(search.trim().toLowerCase()))
  const chosen = all.find((g) => g.key === key)
  const summary = (g: Guest) => [`${g.visits} ${g.visits === 1 ? 'visit' : 'visits'}`, g.coming && `${g.coming} coming up`, g.missed && `${g.missed} missed`].filter(Boolean).join(', ')

  return (
    <div className="max-w-[900px]">
      <PageTitle title="Guests" note="Everyone who has booked in the last six months or ahead." />
      <input className="field mb-5" type="search" placeholder="Search by name or phone" aria-label="Search by name or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
      {!view || past.loading ? <p role="status">Loading guests…</p> : !found.length ? <p className="card p-6">{all.length ? 'No guests match.' : 'Guests appear here after their first booking.'}</p> : (
        <ul className="list card overflow-hidden">
          {found.slice(0, 200).map((g) => (
            <li key={g.key}>
              <button className="row" onClick={() => setKey(g.key)}>
                <span className="min-w-0 flex-1 text-left"><span className="block truncate font-bold">{g.name}</span><span className="block text-[15px]">{g.phone || (g.bookings.some((b) => b.guest !== rid) ? 'Booked online' : 'Added by you')}</span></span>
                <span className="shrink-0 text-right text-[15px]">{summary(g)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Drawer open={!!chosen} onClose={() => setKey(undefined)} title={chosen?.name ?? 'Guest'}>
        {chosen && (
          <>
            <p className="mb-4">{summary(chosen)}{chosen.phone && `. ${chosen.phone}`}</p>
            <ul className="list border-t border-line">
              {[...chosen.bookings].reverse().map((b) => (
                <li key={b.id} className="py-3">
                  <p className="font-bold">{fmtDate(dateOf(b.start))} at {time(b.start)}</p>
                  <p className="text-[15px]">{guests(b.party)}, table {tableName(r, b.table)}. {statusWords[b.status]}.{b.note && ` ${b.note}`}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </Drawer>
    </div>
  )
}
