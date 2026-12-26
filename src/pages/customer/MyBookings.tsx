import { useState } from 'react'
import { isActive, tableName, type Restaurant } from '../../../shared/restaurant'
import { db, type Person } from '../../lib/firebase'
import { clock, fmtDate, guests } from '../../lib/format'
import { changeBooking, hideBooking, message, setStatus, watchMine, watchRestaurant, watchTaken, type MyBooking } from '../../lib/store'
import { Confirm, Drawer, PageTitle, toast } from '../../ui/bits'
import { BookingForm } from '../../ui/BookingForm'
import { Link } from '../../ui/router'
import { useLive } from '../../ui/useLive'

const words = { booked: 'Booked', seated: 'You’re seated', done: 'Finished', no_show: 'Missed', cancelled: 'Cancelled' }

export function MyBookings({ person }: { person: Person }) {
  const { value: all, error } = useLive<MyBooking[]>((ok, fail) => watchMine(db, person.uid, ok, fail), [person.uid])
  // Sorted by time alone, so a booking stays where it is when its status changes.
  const current = (b: MyBooking) => new Date(b.end) > new Date()
  const next = all?.filter(current)
  const past = all?.filter((b) => !current(b)).reverse()
  return (
    <div className="max-w-[760px]">
      <PageTitle title="My bookings" />
      {!all && !error && <p role="status">Finding your bookings…</p>}
      {error ? <p role="alert" className="notice">{message(error)}</p> : null}
      {next?.length === 0 && (
        <div className="card p-6">
          <p className="mb-4 text-lg">Nothing coming up. Book a table and it appears here.</p>
          <Link to="/explore" className="btn-go inline-flex px-6">Explore restaurants</Link>
        </div>
      )}
      <ul className="grid grid-cols-1 gap-3">{next?.map((b) => <Row key={b.id} b={b} />)}</ul>
      {!!past?.length && <><h2 className="brand mt-10 mb-3">Earlier</h2><ul className="grid grid-cols-1 gap-3">{past.map((b) => <Row key={b.id} b={b} />)}</ul></>}
    </div>
  )
}

function Row({ b }: { b: MyBooking }) {
  const { value: r } = useLive<Restaurant | null>((ok, fail) => watchRestaurant(db, b.restaurant, ok, fail), [b.restaurant])
  const [changing, setChanging] = useState(false)
  const { time, dateOf } = clock(r ?? { timezone: 'Europe/London', hour12: true })
  const open = b.status === 'booked' && new Date(b.start) > new Date()
  return (
    <li className="card flex flex-wrap items-center gap-x-6 gap-y-3 p-5">
      <div className="min-w-0 flex-1 basis-60">
        <p className="brand break-words">{r ? <Link to={`/r/${b.restaurant}`} className="underline">{r.name}</Link> : r === null ? 'Closed restaurant' : '…'}</p>
        <p className="text-lg">{fmtDate(dateOf(b.start))} at {time(b.start)}</p>
        <p>Table {tableName(r ?? undefined, b.table)}, {guests(b.party)}, booked as {b.name}</p>
      </div>
      <p className={`tag tag-${b.status} min-w-32 text-center`}>{words[b.status]}</p>
      {b.status === 'cancelled' ? (
        <div className="flex min-w-44 sm:justify-end">
          <Confirm question="Remove this cancelled booking from your list?" yes="Remove"
            onYes={() => hideBooking(db, b.restaurant, b.id).then(() => toast('Removed from your list'), (e) => toast(message(e)))}>Remove</Confirm>
        </div>
      ) : (
      /* Always takes its space, so the row keeps its shape when the booking changes. */
      <div className={`flex min-w-44 sm:justify-end gap-2 ${isActive(b.status) && open ? '' : 'invisible'}`}>
        <button className="btn-quiet" disabled={!r} onClick={() => setChanging(true)}>Change</button>
        <Confirm question="Cancel this booking?" yes="Cancel booking"
          onYes={() => setStatus(db, b.restaurant, b.id, 'cancelled', 'guest').then(() => toast('Booking cancelled'), (e) => toast(message(e)))}>Cancel</Confirm>
      </div>
      )}
      <Drawer open={changing} onClose={() => setChanging(false)} title="Change booking">
        {r && changing && <Changer b={b} r={r} done={() => { setChanging(false); toast('Booking updated') }} />}
      </Drawer>
    </li>
  )
}

function Changer({ b, r, done }: { b: MyBooking; r: Restaurant; done: () => void }) {
  const { value: taken } = useLive<Set<string>>((ok, fail) => watchTaken(db, b.restaurant, ok, fail), [b.restaurant])
  return <BookingForm restaurant={r} taken={taken} booking={b} action="Change"
    onSubmit={async (a) => { await changeBooking(db, b.restaurant, r, b, { party: a.party, start: a.start, table: a.table, note: a.note }, 'guest'); done() }} />
}
