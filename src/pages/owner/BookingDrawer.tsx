import { Check, Pencil, Trash2, UserRoundCheck, UserRoundX, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { areaOf, isActive, tableName, type Booking, type Restaurant, type Status } from '../../../shared/restaurant'
import { blockKeys } from '../../../shared/time'
import { db } from '../../lib/firebase'
import { clock, fmtDate, guests } from '../../lib/format'
import { book, changeBooking, deleteBookings, message, setStatus } from '../../lib/store'
import { Confirm, Drawer, toast } from '../../ui/bits'
import { BookingForm } from '../../ui/BookingForm'

export const statusWords: Record<Status, string> = { booked: 'Booked', seated: 'Seated', done: 'Finished', no_show: 'No-show', cancelled: 'Cancelled' }

/** 'new' takes a booking by phone or at the door; a booking shows its details. */
export type Open = { booking: Booking } | { new: { date?: string } } | undefined

export function BookingDrawer({ open, onClose, rid, restaurant: r, bookings }: { open: Open; onClose: () => void; rid: string; restaurant: Restaurant; bookings: Booking[] }) {
  const [editing, setEditing] = useState(false)
  // The list behind keeps changing, so show the booking as it is now.
  const b = open && 'booking' in open ? bookings.find((x) => x.id === open.booking.id) : undefined
  useEffect(() => setEditing(false), [open])
  const { time, dateOf } = clock(r)
  // Which tables are spoken for. Only worked out while the panel is open.
  const taken = new Set(!open ? [] : bookings.filter((x) => isActive(x.status) && x.id !== b?.id).flatMap((x) => {
    // Someone still seated past their time has the table for the current half-hour too, for half a day at most.
    const since = Date.now() - Date.parse(x.start)
    const stayed = x.status === 'seated' && since < 12 * 3_600_000 ? Math.ceil(since / 1_800_000) : 0
    return blockKeys(x.table, new Date(x.start), Math.max(x.slots, stayed))
  }))

  async function remove() {
    onClose()
    try { await deleteBookings(db, rid, [b!.id]); toast('Booking deleted') } catch (e) { toast(message(e)) }
  }
  async function mark(status: Status) {
    onClose()
    try { await setStatus(db, rid, b!.id, status) } catch (e) { toast(message(e)) }
  }

  const adding = !!open && 'new' in open
  return (
    <Drawer open={!!open} onClose={onClose} title={adding ? 'New booking' : editing ? 'Change booking' : (b?.name ?? 'Booking')}>
      {adding && (
        <BookingForm restaurant={r} taken={taken} staff date={open.new.date} action="Book"
          onSubmit={async (a) => { await book(db, rid, r, { ...a, guest: rid }); onClose(); toast(`Booked ${a.name}`) }} />
      )}
      {b && editing && (
        <BookingForm restaurant={r} taken={taken} booking={b} staff action="Save"
          onSubmit={async (a) => { await changeBooking(db, rid, r, b, a); onClose(); toast('Booking updated') }} />
      )}
      {open && 'booking' in open && !b && <p role="status">This booking has been deleted.</p>}
      {b && !editing && (
        <>
          <dl className="mb-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            <dt>When</dt><dd className="font-bold">{fmtDate(dateOf(b.start))} at {time(b.start)}</dd>
            <dt>Guests</dt><dd className="font-bold">{guests(b.party)}</dd>
            <dt>Table</dt><dd className="font-bold">{tableName(r, b.table)}{areaOf(r, b.table) && `, ${areaOf(r, b.table)}`}</dd>
            <dt>Status</dt><dd className="font-bold">{statusWords[b.status]}</dd>
            <dt>Booked</dt><dd className="font-bold">{b.guest === rid ? 'By the restaurant' : 'Online'}</dd>
            {b.phone && <><dt>Phone</dt><dd className="font-bold"><a className="underline" href={`tel:${b.phone.replace(/[^+\d]/g, '')}`}>{b.phone}</a></dd></>}
            {b.note && <><dt>Note</dt><dd className="font-bold break-words">{b.note}</dd></>}
          </dl>
          {(b.status === 'cancelled' || b.status === 'no_show') && (
            <Confirm question={`Delete ${b.name}’s booking for good?${b.status === 'no_show' ? ' The no-show also leaves their guest history.' : ''}`} yes="Delete booking" onYes={remove}>
              <Trash2 size={18} aria-hidden="true" />Delete booking
            </Confirm>
          )}
          {isActive(b.status) && (
            <div className="grid grid-cols-2 gap-2">
              {b.status === 'seated'
                ? <button className="btn-solid" onClick={() => mark('done')}><Check size={18} aria-hidden="true" />Finish</button>
                : <button className="btn-solid" onClick={() => mark('seated')}><UserRoundCheck size={18} aria-hidden="true" />Seat</button>}
              <button className="btn-quiet" onClick={() => setEditing(true)}><Pencil size={18} aria-hidden="true" />Change</button>
              <button className="btn-quiet" disabled={b.status === 'seated'} onClick={() => mark('no_show')}><UserRoundX size={18} aria-hidden="true" />No-show</button>
              <Confirm disabled={b.status === 'seated'} question={`Cancel ${b.name}’s booking?`} yes="Cancel booking" onYes={() => mark('cancelled')}><X size={18} aria-hidden="true" />Cancel</Confirm>
            </div>
          )}
        </>
      )}
    </Drawer>
  )
}
