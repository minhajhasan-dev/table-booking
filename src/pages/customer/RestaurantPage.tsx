import { CalendarCheck, MapPin, Phone } from 'lucide-react'
import { useState } from 'react'
import { areaOf, tableName, type Booking, type Restaurant } from '../../../shared/restaurant'
import { db, type Person } from '../../lib/firebase'
import { city, clock, fmtDate, fmtDay, guests } from '../../lib/format'
import { book, message, watchTaken } from '../../lib/store'
import { BookingForm } from '../../ui/BookingForm'
import { Link } from '../../ui/router'
import { useLive } from '../../ui/useLive'

/** A restaurant's booking page, in the style its owner chose. */
export function RestaurantPage({ rid, restaurant: r, person, preview }: { rid: string; restaurant: Restaurant; person: Person; preview: boolean }) {
  const { value: taken, error } = useLive<Set<string>>((ok, fail) => watchTaken(db, rid, ok, fail), [rid])
  const [done, setDone] = useState<Booking>()
  const { time, dateOf } = clock(r)
  return (
    <>
      <div className="mb-6">
        <h1 className="display">{r.name}</h1>
        {r.about && <p className="mt-1 max-w-[60ch] text-lg">{r.about}</p>}
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
          {(r.address || r.city) && <span className="flex items-center gap-1.5"><MapPin size={17} aria-hidden="true" />{[r.address, r.city].filter(Boolean).join(', ')}</span>}
          {r.phone && <a className="flex items-center gap-1.5 underline" href={`tel:${r.phone.replace(/[^+\d]/g, '')}`}><Phone size={17} aria-hidden="true" />{r.phone}</a>}
          <span>Times are for {city(r.timezone)}.</span>
        </p>
      </div>
      {error ? <p role="alert" className="notice">{message(error)}</p> : done ? (
        <section className="guest mx-auto max-w-[520px]" aria-label="Your booking">
          <h2 className="display mb-4 break-words">See you {fmtDay(dateOf(done.start))}, {done.name.split(/\s+/)[0]}</h2>
          <p className="text-lg">{fmtDate(dateOf(done.start))} at {time(done.start)}</p>
          <p className="text-lg">Table {tableName(r, done.table)}{areaOf(r, done.table) && ` in the ${areaOf(r, done.table)!.toLowerCase()}`}, {guests(done.party)}</p>
          <div className="mt-6 grid gap-2">
            <Link to={preview ? '/dashboard' : '/bookings'} className="btn-go"><CalendarCheck size={20} aria-hidden="true" />{preview ? 'See it on your floor plan' : 'See or change my booking'}</Link>
            <button className="btn-line" onClick={() => setDone(undefined)}>Book another table</button>
          </div>
        </section>
      ) : (
        <BookingForm restaurant={r} taken={taken} name={person.name} plan action="Book"
          onSubmit={async (a) => { setDone(await book(db, rid, r, { ...a, guest: person.uid })); scrollTo(0, 0) }} />
      )}
    </>
  )
}
