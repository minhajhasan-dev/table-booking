import { Bell } from 'lucide-react'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { tableName, type Booking, type Restaurant, type Role, type Side } from '../../shared/restaurant'
import { db, type Person } from '../lib/firebase'
import { clock, fmtDate, guests } from '../lib/format'
import { markSeen, watchBookings, watchMine, watchRestaurant, watchSeen, type BookingsView, type MyBooking } from '../lib/store'
import { BookingDrawer, type Open } from '../pages/owner/BookingDrawer'
import { Drawer, toast } from './bits'
import { navigate } from './router'
import { useLive } from './useLive'

type Item = Booking & { restaurant: string; news: NonNullable<Booking['news']> }

/** The latest news from the other side, newest first. */
function inbox(bookings: (Booking & { restaurant: string })[], me: Side) {
  return bookings.filter((b): b is Item => !!b.news && b.news.by !== me).sort((a, b) => b.news.at - a.news.at).slice(0, 30)
}

const headline = (b: Item, me: Side, place?: string) => {
  if (me === 'guest') return `${place ?? 'The restaurant'} ${b.news.kind === 'cancelled' ? 'cancelled' : 'changed'} your booking`
  return b.news.kind === 'new' ? `New booking from ${b.name}` : `${b.name} ${b.news.kind === 'cancelled' ? 'cancelled' : 'changed their booking'}`
}

const soundOn = () => { try { return localStorage.getItem('sound') === 'on' } catch { return false } }
/** Two short notes, made here so there is no sound file to download. */
function chime() {
  try {
    const audio = new AudioContext()
    for (const [i, pitch] of [660, 880].entries()) {
      const tone = audio.createOscillator(), level = audio.createGain(), at = audio.currentTime + i * 0.14
      tone.frequency.value = pitch
      level.gain.setValueAtTime(0.12, at)
      level.gain.exponentialRampToValueAtTime(0.001, at + 0.3)
      tone.connect(level).connect(audio.destination)
      tone.start(at)
      tone.stop(at + 0.3)
    }
    setTimeout(() => void audio.close(), 800)
  } catch { /* the browser wouldn't play it, and the message is still on screen */ }
}

/** A system notification when the tab is in the background. Some phones don't offer this to web pages. */
function alertOutside(text: string) {
  try {
    if (document.hidden && Notification.permission === 'granted') new Notification(text, { tag: text, icon: '/favicon.svg' })
  } catch { /* unsupported here */ }
}

const Context = createContext<{ unread: number; open: () => void } | undefined>(undefined)

/** The bell. It draws nothing until there is an account that can receive news. */
export function NoticeBell({ label }: { label?: boolean }) {
  const inboxState = useContext(Context)
  if (!inboxState) return null
  const { unread, open } = inboxState
  return (
    <button type="button" className={label ? '' : 'bell btn-icon'} onClick={open} aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
      <Bell size={label ? 19 : 20} aria-hidden="true" />
      {label && 'Notifications'}
      {unread > 0 && <span className={`badge ${label ? 'ml-auto' : ''}`} aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
    </button>
  )
}

/** Keeps one live list of news for the whole visit, so nothing is missed while moving between pages. */
export function Notifications({ person, role, children }: { person: Person; role: Role; children: React.ReactNode }) {
  const owner = role === 'owner'
  const me: Side = owner ? 'restaurant' : 'guest'
  const own = useLive<Restaurant | null>((ok, fail) => (owner ? watchRestaurant(db, person.uid, ok, fail) : () => {}), [person.uid])
  const theirs = useLive<BookingsView>((ok, fail) => (owner && own.value ? watchBookings(db, person.uid, ok, fail) : () => {}), [person.uid, !!own.value])
  const mine = useLive<MyBooking[]>((ok, fail) => (owner ? () => {} : watchMine(db, person.uid, ok, fail)), [person.uid])
  const seen = useLive<number>((ok, fail) => watchSeen(db, person.uid, ok, fail), [person.uid])

  const bookings = owner
    ? theirs.value?.connected ? theirs.value.bookings.map((b) => ({ ...b, restaurant: person.uid })) : undefined
    : mine.value
  const items = bookings ? inbox(bookings, me) : []
  const unread = seen.value === undefined ? 0 : items.filter((b) => b.news.at > seen.value!).length

  // What was already there when the page opened is counted, but not announced.
  const known = useRef<Set<string>>(undefined)
  useEffect(() => {
    if (!bookings) return
    const keys = items.map((b) => `${b.restaurant}/${b.id}/${b.news.at}`)
    const fresh = known.current ? items.filter((_, i) => !known.current!.has(keys[i])) : []
    known.current = new Set([...(known.current ?? []), ...keys])
    if (!fresh.length) return
    const text = fresh.length > 1 ? `${fresh.length} new notifications` : headline(fresh[0], me)
    toast(text)
    alertOutside(text)
    if (soundOn()) chime()
  }, [bookings && items.map((b) => b.news.at).join()])

  const [list, setList] = useState<{ since: number }>()
  const [booking, setBooking] = useState<Open>()
  const [sound, setSound] = useState(soundOn)
  const [permission, setPermission] = useState(() => ('Notification' in window ? Notification.permission : undefined))
  const read = () => markSeen(db, person.uid).catch(console.warn)
  // News arriving while the list is open has been seen too.
  useEffect(() => { if (list && unread) void read() }, [!!list, unread])

  const active = !owner || !!own.value
  return (
    <Context value={active ? { unread, open: () => setList({ since: seen.value ?? 0 }) } : undefined}>
      {children}
      <Drawer open={!!list} onClose={() => setList(undefined)} title="Notifications">
        {!bookings ? <p role="status">Loading…</p> : !items.length ? (
          <p>{owner ? 'New, changed and cancelled bookings appear here.' : 'When a restaurant moves, changes or cancels your booking, it appears here.'}</p>
        ) : (
          <ul className="list border-y border-line">
            {items.map((b) => (
              <li key={`${b.restaurant}/${b.id}`}>
                <Entry b={b} me={me} fresh={b.news.at > (list?.since ?? 0)} restaurant={owner ? own.value ?? undefined : undefined}
                  onOpen={() => { setList(undefined); if (owner) setBooking({ booking: b }); else navigate('/bookings') }} />
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 grid gap-3">
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="check" checked={sound} onChange={(e) => {
              setSound(e.target.checked)
              try { localStorage.setItem('sound', e.target.checked ? 'on' : 'off') } catch { /* private browsing */ }
              if (e.target.checked) chime()
            }} />
            Play a sound on this device
          </label>
          {permission === 'default' && <button type="button" className="btn-quiet" onClick={() => Notification.requestPermission().then(setPermission)}>Turn on browser alerts</button>}
          <p className="text-[15px]">
            {permission === 'granted' ? 'Browser alerts are on. ' : permission === 'denied' ? 'Browser alerts are blocked in your browser settings. ' : ''}
            Alerts arrive while this site is open in a tab.
          </p>
        </div>
      </Drawer>
      {owner && own.value && (
        <BookingDrawer open={booking} onClose={() => setBooking(undefined)} rid={person.uid} restaurant={own.value} bookings={theirs.value?.bookings ?? []} />
      )}
    </Context>
  )
}

function Entry({ b, me, fresh, restaurant, onOpen }: { b: Item; me: Side; fresh: boolean; restaurant?: Restaurant; onOpen: () => void }) {
  // A guest's bookings can be anywhere, so each one looks up its own restaurant.
  const found = useLive<Restaurant | null>((ok, fail) => (restaurant ? () => {} : watchRestaurant(db, b.restaurant, ok, fail)), [b.restaurant])
  const r = restaurant ?? found.value ?? undefined
  const { time, dateOf } = clock(r ?? { timezone: 'Europe/London', hour12: true })
  return (
    <button type="button" className="row items-start" onClick={onOpen}>
      <span className={`mt-2 size-2.5 shrink-0 rounded-full ${fresh ? 'bg-ink' : ''}`} aria-hidden="true" />
      <span className="min-w-0 flex-1 text-left">
        <span className="block font-bold break-words">{headline(b, me, r?.name)}{fresh && <span className="sr-only">, unread</span>}</span>
        <span className="block text-[15px]">{r ? `${fmtDate(dateOf(b.start))} at ${time(b.start)}, ${guests(b.party)}, table ${tableName(r, b.table)}` : ' '}</span>
      </span>
    </button>
  )
}
