import { useState } from 'react'
import { freeTables } from '../../shared/booking'
import { areaOf, tableList, tableName, type Booking, type Restaurant } from '../../shared/restaurant'
import { addDays, blockKeys, bookableDates, slotStarts, slotsPerStay, today } from '../../shared/time'
import { clock, fmtDate, fmtMonth, fmtNumber, fmtShort } from '../lib/format'
import { message } from '../lib/store'
import { Dialog } from './bits'
import { FloorPlan, planOf, type Mark } from './FloorPlan'
import { useMedia } from './useLive'

type Answers = { party: number; start: string; table?: number; name: string; phone: string; note: string }

type Props = {
  restaurant: Restaurant
  /** Records already claimed. Undefined until known. */
  taken: Set<string> | undefined
  /** The booking being changed. */
  booking?: Booking
  /** Owners can book today, past times included, record a phone number and go past the party limit. */
  staff?: boolean
  name?: string
  date?: string
  /** Shows the floor plan to pick from, beside the form where there is room. */
  plan?: boolean
  action: string
  onSubmit: (answers: Answers) => Promise<void>
}

/** Party, day, time and table. Used by guests booking and changing, and by owners taking bookings. */
export function BookingForm({ restaurant: r, taken, booking, staff, name: known = '', date: start, plan, action, onSubmit }: Props) {
  const { time, dateOf } = clock(r)
  const wide = useMedia('(min-width: 1024px)')
  const [picked, setPicked] = useState<{ date?: string; start?: string; table?: number }>(
    booking ? { date: dateOf(booking.start), start: booking.start, table: booking.table } : { date: start })
  const [party, setParty] = useState(booking?.party ?? 2)
  const [name, setName] = useState(booking?.name ?? known)
  const [phone, setPhone] = useState(booking?.phone ?? '')
  const [note, setNote] = useState(booking?.note ?? '')
  const [choosing, setChoosing] = useState(false)
  const [where, setWhere] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const slots = booking?.slots ?? slotsPerStay(r)
  const mine = booking ? blockKeys(booking.table, new Date(booking.start), booking.slots) : []
  const from = today(r)
  // A booking being changed keeps its own day and time on offer, even if the hours or rules have changed since.
  const own = booking && { date: dateOf(booking.start), start: booking.start, table: tableList(r).find((t) => t.no === booking.table) }
  const usual = staff ? Array.from({ length: 60 }, (_, i) => addDays(from, i)) : bookableDates(r)
  const extra = own?.date ?? (staff ? picked.date : undefined)
  const dates = extra && !usual.includes(extra) && (own || extra < from) ? [...usual, extra].sort() : usual
  const open = dates.filter((d) => d === own?.date || slotStarts(d, r).some((s) => staff || s > new Date()))
  // Guests are offered tomorrow first; staff are usually booking for today.
  const date = picked.date && open.includes(picked.date) ? picked.date : (open.find((d) => staff || d !== from) ?? open[0])
  // Areas that hold at least one table.
  const areas = [...new Set(tableList(r).map((t) => areaOf(r, t.no)).filter((a) => a !== undefined))]
  const area = areas.includes(where) ? where : ''
  const offered = date ? slotStarts(date, r).map((s) => s.toISOString()) : []
  /** Tables that could be had at a time. */
  function freeAt(start: string) {
    if (!taken) return []
    const theirs = start === own?.start
    const when = new Date(start)
    // Guests are held to today's rules for anything new. The restaurant isn't.
    const allowed = staff || (party <= r.maxParty && when > new Date() && offered.includes(start))
    const free = allowed ? freeTables(taken, r, when, party, slots, mine) : []
    // Nothing new is being asked for, so the table already held is always on offer.
    if (theirs && party === booking!.party && own.table && !free.some((t) => t.no === own.table!.no)) free.push(own.table)
    return free.filter((t) => !area || areaOf(r, t.no) === area)
  }
  const starts = own && date === own.date && !offered.includes(own.start) ? [...offered, own.start].sort() : offered
  const times = starts.map((start) => ({ start, free: freeAt(start) }))
  const able = times.filter((t) => t.free.length)
  const slot = able.find((t) => t.start === picked.start) ?? (booking ? undefined : able[Math.min(4, able.length - 1)])
  const table = slot?.free.find((t) => t.no === picked.table)?.no
  const most = Math.max(staff ? Math.max(...tableList(r).map((t) => t.seats)) : r.maxParty, booking?.party ?? 0)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!slot) return
    setBusy(true)
    setError('')
    try {
      // With an area chosen but no table, take the first free one there.
      await onSubmit({ party, start: slot.start, table: table ?? (area ? slot.free[0].no : undefined), name, phone, note })
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }

  const marks = new Map<number, Mark>()
  if (slot) for (const t of tableList(r)) if (!slot.free.some((f) => f.no === t.no))
    marks.set(t.no, { id: 'taken', title: t.label || String(t.no), note: t.seats < party ? `${t.seats} seats` : area && areaOf(r, t.no) !== area ? 'Elsewhere' : 'Taken', state: 'seated' })
  const help = !slot ? 'Choose a time to see free tables.' : table ? `Table ${tableName(r, table)} is yours if you book now.` : 'Tap a free table, or we’ll choose one that fits.'
  const floor = (
    <FloorPlan {...planOf(r)} marks={marks} label="Floor plan. Free tables can be chosen."
      pick={{
        selected: table,
        onPick: (t) => setPicked({ date, start: slot?.start, table: t.no === table ? undefined : t.no }),
        describe: (t) => (slot?.free.some((f) => f.no === t.no) ? `Table ${t.label || t.no}, ${t.seats} seats, free` : undefined),
      }} />
  )

  const form = (
    <form onSubmit={submit} className={plan ? 'guest' : ''} aria-label="Booking">
      <fieldset>
        <legend className="legend">How many guests?</legend>
        <div className={`party gap-1.5 ${most > 6 ? 'grid grid-cols-6' : 'flex'}`}>
          {Array.from({ length: most }, (_, i) => i + 1).map((n) => (
            <label key={n} className="opt flex-1"><input type="radio" name="party" className="sr-only" checked={party === n} onChange={() => setParty(n)} />{n}</label>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-5 min-w-0">
        <legend className="legend">Which day?</legend>
        <div className="days">
          {dates.map((d) => (
            <label key={d} className="opt">
              <input type="radio" name="date" className="sr-only" aria-label={fmtDate(d) + (open.includes(d) ? '' : ', closed')} disabled={!open.includes(d)}
                checked={date === d} onChange={() => setPicked({ date: d, start: picked.start })} />
              <span className="text-sm">{fmtShort(d)}</span><span className="text-xl leading-tight font-bold">{fmtNumber(d)}</span><span className="text-sm">{fmtMonth(d)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {areas.length > 0 && (
        <fieldset className="mt-5">
          <legend className="legend">Where would you like to sit?</legend>
          <div className="party flex flex-wrap gap-1.5">
            {['', ...areas].map((a) => (
              <label key={a} className="opt grow px-3"><input type="radio" name="area" className="sr-only" checked={area === a} onChange={() => setWhere(a)} />{a || 'Anywhere'}</label>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset className="mt-5">
        <legend className="legend">What time?</legend>
        {!date ? <p>No bookings are open at the moment.</p> : (
          <div className="times">
            {times.map((t) => (
              <label key={t.start} className="opt">
                <input type="radio" name="time" className="sr-only" disabled={!t.free.length} checked={slot === t} onChange={() => setPicked({ date, start: t.start, table: picked.table })} />
                <span className="t">{time(t.start)}</span>
                <span className={`s ${taken ? '' : 'invisible'}`}>{!taken ? 'Free' : !t.free.length ? 'Full' : slot === t ? 'Yours' : 'Free'}</span>
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {!plan && (
        <label className="mt-5 block"><span className="legend">Table</span>
          <select className="field" value={table ?? ''} disabled={!slot} onChange={(e) => setPicked({ date, start: slot?.start, table: Number(e.target.value) || undefined })}>
            <option value="">{booking ? 'Keep it, or choose for me' : 'Choose for me'}</option>
            {slot?.free.map((t) => <option key={t.no} value={t.no}>Table {t.label || t.no}, {t.seats} seats</option>)}
          </select>
        </label>
      )}
      {plan && !wide && (
        <>
          <button type="button" className="btn-line mt-5 w-full" onClick={() => setChoosing(true)}>{table ? `Table ${tableName(r, table)} chosen` : 'Pick your own table'}</button>
          <Dialog open={choosing} onClose={() => setChoosing(false)} label="Pick your table">
            <p className="mb-3 min-h-13" role="status">{help}</p>
            {floor}
            <button type="button" className="btn-solid sticky bottom-0 mt-4 w-full" onClick={() => setChoosing(false)}>{table ? `Choose table ${tableName(r, table)}` : 'Close'}</button>
          </Dialog>
        </>
      )}
      {(staff || !booking) && (
        <label className="mt-5 block"><span className="legend">Name for the booking</span>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} autoComplete={staff ? 'off' : 'name'} /></label>
      )}
      {staff && (
        <label className="mt-4 block"><span className="legend">Phone, to reach them about this booking</span>
          <input className="field" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={24} autoComplete="off" /></label>
      )}
      <label className="mt-4 block"><span className="legend">{staff ? 'Note' : 'Anything the restaurant should know? Optional'}</span>
        <textarea className="field py-2" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} /></label>
      {error && <p role="alert" className="notice mt-4">{error}</p>}
      <button className="btn-go mt-5 w-full" disabled={!slot || busy}>{busy ? 'Saving…' : !taken ? 'Checking tables…' : slot ? `${action} at ${time(slot.start)}` : 'Choose a time'}</button>
    </form>
  )
  if (!plan) return form
  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[420px_minmax(0,1fr)] xl:gap-12">
      {form}
      {wide && (
        <section aria-label="Choose a table" className="sticky top-6">
          <h2 className="brand">Pick your table</h2>
          <p className="mb-4 truncate" role="status">{help}</p>
          {floor}
        </section>
      )}
    </div>
  )
}
