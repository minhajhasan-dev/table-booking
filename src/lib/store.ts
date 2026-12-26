import {
  collection, collectionGroup, deleteDoc, doc, getDocs, deleteField, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, Timestamp, updateDoc, where,
  writeBatch, type DocumentSnapshot, type Firestore, type QuerySnapshot,
} from 'firebase/firestore'
import { freeTables } from '../../shared/booking'
import { isActive, tableName, type Booking, type Restaurant, type Role, type Side, type Status } from '../../shared/restaurant'
import { blockKey, blockKeys, blockStarts, clockChanges, dayOf, endOf, slotsPerStay } from '../../shared/time'

/** Something the person can act on, already written for them. */
export class Notice extends Error {}

const code = (e: unknown) => (e as { code?: string })?.code ?? ''
const denied = (e: unknown) => code(e) === 'permission-denied'

export function message(e: unknown) {
  if (e instanceof Notice) return e.message
  switch (code(e)) {
    case 'unavailable':
    case 'auth/network-request-failed':
      return 'Can’t connect. Check your connection and try again.'
    case 'resource-exhausted':
      return 'This site has reached today’s limit. Try again tomorrow.'
    case 'failed-precondition': // Firestore is missing an index, or still building one
      return 'This list isn’t ready yet. Try again in a few minutes.'
    case 'permission-denied':
      return 'That change wasn’t allowed. Reload the page and try again.'
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'That email and password don’t match. Try again or reset your password.'
    case 'auth/email-already-in-use':
      return 'That email already has an account. Sign in instead, or continue with Google.'
    case 'auth/invalid-email':
      return 'That email address doesn’t look right. Check it and try again.'
    case 'auth/weak-password':
      return 'Choose a longer password, with at least 8 characters.'
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes and try again.'
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google window. Allow pop-ups for this site and try again.'
    default:
      return 'Something went wrong. Try again.'
  }
}

type OnError = (e: unknown) => void

/* ---------- People ---------- */

/** Calls back with null for someone who hasn't chosen a role yet. */
export const watchRole = (db: Firestore, uid: string, onChange: (role: Role | null) => void, onError: OnError) =>
  onSnapshot(doc(db, 'users', uid), { includeMetadataChanges: true }, (d) => {
    // Offline, a record we haven't loaded looks missing. Only the server can say that it is.
    if (!d.exists() && d.metadata.fromCache) return
    onChange(d.exists() ? (d.data().role as Role) : null)
  }, onError)
export const chooseRole = (db: Firestore, uid: string, role: Role) => setDoc(doc(db, 'users', uid), { role })
/** When notifications were last read, in milliseconds. Kept with the account, so every device agrees. */
export const watchSeen = (db: Firestore, uid: string, onChange: (at: number) => void, onError: OnError) =>
  onSnapshot(doc(db, 'users', uid), (d) => onChange(d.data({ serverTimestamps: 'estimate' })?.seen?.toMillis() ?? 0), onError)
export const markSeen = (db: Firestore, uid: string) => updateDoc(doc(db, 'users', uid), { seen: serverTimestamp() })

/* ---------- Restaurants ---------- */

/** Calls back with null when there is no such restaurant, or it was never set up. */
export function watchRestaurant(db: Firestore, id: string, onChange: (r: Restaurant | null) => void, onError: OnError) {
  return onSnapshot(doc(db, 'restaurants', id), { includeMetadataChanges: true }, (d) => {
    if (!d.exists() && d.metadata.fromCache) return
    const r = d.data()
    onChange(r?.tables ? (r as Restaurant) : null)
  }, onError)
}

export type Listed = Restaurant & { id: string }
/** Restaurants whose owners chose to appear on Explore. */
export const watchListed = (db: Firestore, onChange: (all: Listed[]) => void, onError: OnError) =>
  onSnapshot(query(collection(db, 'restaurants'), where('listed', '==', true), limit(60)), { includeMetadataChanges: true }, (snap) => {
    if (snap.empty && snap.metadata.fromCache) return // not heard from the server yet
    onChange(snap.docs.map((d) => ({ ...(d.data() as Restaurant), id: d.id })).sort((a, b) => a.name.localeCompare(b.name)))
  }, onError)

/** The database has no "undefined", so optional settings that are unset are left out. */
const clean = <T,>(value: T): T => JSON.parse(JSON.stringify(value))
/** Creates or replaces an owner's restaurant. */
export const saveRestaurant = (db: Firestore, owner: string, r: Restaurant) =>
  setDoc(doc(db, 'restaurants', owner), clean({ ...r, name: r.name.trim(), clocks: clockChanges(r.timezone) }))
/** Changes some settings. One that is present but undefined is removed. */
export const updateRestaurant = (db: Firestore, owner: string, change: Partial<Restaurant>) =>
  updateDoc(doc(db, 'restaurants', owner), Object.fromEntries(Object.entries({ ...change, ...(change.timezone && { clocks: clockChanges(change.timezone) }) })
    .map(([key, value]) => [key, value === undefined ? deleteField() : clean(value)])))

/* ---------- Bookings ---------- */

const read = (d: DocumentSnapshot): Booking => {
  const x = d.data({ serverTimestamps: 'estimate' })!
  const start = (x.start as Timestamp).toDate()
  const slots = x.slots ?? 3
  return {
    id: d.id, name: x.name, party: x.party, table: x.table, slots, status: x.status, guest: x.guest, phone: x.phone ?? '', note: x.note ?? '',
    start: start.toISOString(), end: endOf(start, slots).toISOString(), day: x.day,
    news: x.news && { at: x.news.at.toMillis(), by: x.news.by, kind: x.news.kind }, hidden: x.hidden,
  }
}
const news = (by: Side, kind: 'new' | 'changed' | 'cancelled') => ({ news: { at: serverTimestamp(), by, kind } })
const byTime = (a: Booking, b: Booking) => a.start.localeCompare(b.start) || a.table - b.table
/** Rounded to midnight UTC, so two listeners for the same list share one query and one set of reads. */
const daysAgo = (n: number) => Timestamp.fromMillis((Math.floor(Date.now() / 86_400_000) - n) * 86_400_000)
/** How far back the live list goes. Anything older is fetched only when a page asks for it. */
export const RECENT_DAYS = 14

const bookingRef = (db: Firestore, rid: string, id: string) => doc(db, 'restaurants', rid, 'bookings', id)
const blockRef = (db: Firestore, rid: string, key: string) => doc(db, 'restaurants', rid, 'blocks', key)
const dayRef = (db: Firestore, rid: string, guest: string, day: number) => doc(db, 'restaurants', rid, 'days', `${guest}_${day}`)

/** Guests get one booking a day at each restaurant. The database enforces it; this says why. */
async function oneADay(db: Firestore, rid: string, guest: string, day: number, except?: string) {
  const theirs = await getDocs(query(collection(db, 'restaurants', rid, 'bookings'), where('guest', '==', guest)))
  if (theirs.docs.map(read).some((b) => b.id !== except && b.day === day && isActive(b.status)))
    throw new Notice('You already have a booking here that day. Change that one, or call the restaurant for another table.')
}

const claims = (table: number, start: Date, slots: number) =>
  blockStarts(start, slots).map((at) => ({ key: blockKey(table, at), at: Timestamp.fromDate(at) }))

export type BookingsView = { bookings: Booking[]; connected: boolean; added?: Booking }

/** For the owner: the last two weeks and everything ahead, with names, live. */
export function watchBookings(db: Firestore, rid: string, onChange: (v: BookingsView) => void, onError: OnError) {
  let first = true
  const q = query(collection(db, 'restaurants', rid, 'bookings'), where('start', '>=', daysAgo(RECENT_DAYS)), orderBy('start'), limit(5000))
  return onSnapshot(q, { includeMetadataChanges: true }, (snap: QuerySnapshot) => {
    const added = first ? undefined : snap.docChanges().filter((c) => c.type === 'added').at(-1)
    first = false
    onChange({ bookings: snap.docs.map(read).sort(byTime), connected: !snap.metadata.fromCache, added: added && read(added.doc) })
  }, onError)
}

/** Older bookings, back six months, newest kept first if there are very many. */
export function watchHistory(db: Firestore, rid: string, onChange: (b: Booking[]) => void, onError: OnError) {
  const q = query(collection(db, 'restaurants', rid, 'bookings'),
    where('start', '>=', daysAgo(180)), where('start', '<', daysAgo(RECENT_DAYS)), orderBy('start', 'desc'), limit(2000))
  return onSnapshot(q, { includeMetadataChanges: true }, (snap) => {
    if (snap.empty && snap.metadata.fromCache) return // not heard from the server yet
    onChange(snap.docs.map(read).sort(byTime))
  }, onError)
}

export type MyBooking = Booking & { restaurant: string }
/** A guest's bookings at every restaurant, live. */
export const watchMine = (db: Firestore, guest: string, onChange: (b: MyBooking[]) => void, onError: OnError) =>
  onSnapshot(query(collectionGroup(db, 'bookings'), where('guest', '==', guest)), (snap) =>
    onChange(snap.docs.map((d) => ({ ...read(d), restaurant: d.ref.parent.parent!.id })).filter((b) => !b.hidden).sort(byTime)), onError)

/** Which tables are taken and when, without anyone's name. */
export const watchTaken = (db: Firestore, rid: string, onChange: (taken: Set<string>) => void, onError: OnError) =>
  onSnapshot(query(collection(db, 'restaurants', rid, 'blocks'), where('at', '>=', daysAgo(1))), (snap) =>
    onChange(new Set(snap.docs.map((d) => d.id))), onError)

export type NewBooking = {
  guest: string; name: string; party: number; start: string
  table?: number // if the person picked one
  note?: string; phone?: string
}

/**
 * The transaction reads a table's half-hour records and claims them. If someone else claims one first,
 * Firestore runs it again with fresh data and the next table is tried.
 */
export async function book(db: Firestore, rid: string, r: Restaurant, input: NewBooking): Promise<Booking> {
  const start = new Date(input.start)
  const slots = slotsPerStay(r)
  const ref = doc(collection(db, 'restaurants', rid, 'bookings'))
  const data = {
    name: input.name.trim(), party: input.party, start: Timestamp.fromDate(start), slots, status: 'booked' as const, guest: input.guest,
    phone: input.phone?.trim() ?? '', note: input.note?.trim() ?? '',
  }
  const choices = freeTables(new Set(), r, start, input.party).filter((t) => !input.table || t.no === input.table)
  const day = input.guest === rid ? undefined : dayOf(r, start)
  for (let attempt = 1; ; attempt++) {
    try {
      if (day !== undefined) await oneADay(db, rid, input.guest, day)
      const table = await runTransaction(db, async (tx) => {
        for (const t of choices) {
          const wanted = claims(t.no, start, slots)
          if ((await Promise.all(wanted.map((c) => tx.get(blockRef(db, rid, c.key))))).some((s) => s.exists())) continue
          tx.set(ref, { ...data, table: t.no, ...(day !== undefined && { day }), ...news(input.guest === rid ? 'restaurant' : 'guest', 'new') })
          if (day !== undefined) tx.set(dayRef(db, rid, input.guest, day), { booking: ref.id })
          for (const c of wanted) tx.set(blockRef(db, rid, c.key), { booking: ref.id, at: c.at })
          return t.no
        }
        throw new Notice(input.table ? `Table ${tableName(r, input.table)} was just taken. Choose another table or time.` : 'That time was just taken. Choose another time.')
      }, { maxAttempts: 10 })
      return { ...data, id: ref.id, table, day, start: start.toISOString(), end: endOf(start, slots).toISOString() }
    } catch (e) {
      // Losing a race can also surface as the rules refusing to overwrite a record. Look again.
      if (!denied(e) || attempt === 4) throw e
    }
  }
}

export type Change = Partial<Pick<Booking, 'table' | 'start' | 'party' | 'name' | 'phone' | 'note'>>

/** Moves or edits a booking. Records it keeps stay put; the rest are swapped in one step. */
export async function changeBooking(db: Firestore, rid: string, r: Restaurant, b: Booking, change: Change, by: Side = 'restaurant') {
  if (by === 'guest' && change.start && change.start !== b.start) await oneADay(db, rid, b.guest, dayOf(r, new Date(change.start)), b.id)
  await runTransaction(db, async (tx) => {
    const d = await tx.get(bookingRef(db, rid, b.id))
    const old = d.exists() ? read(d) : undefined
    if (!old || !isActive(old.status)) throw new Notice('This booking was already closed.')
    const next = { ...old, ...change }
    const start = new Date(next.start)
    const before = blockKeys(old.table, new Date(old.start), old.slots)
    const moved = next.table !== old.table || next.start !== old.start || next.party !== old.party
    if (moved) {
      const fits = freeTables(new Set(), r, start, next.party, old.slots)
      // Keep the table if it still fits and wasn't asked to change, otherwise take the one asked for.
      const wanted = change.table ? fits.filter((t) => t.no === change.table) : [...fits].sort((x, y) => Number(y.no === old.table) - Number(x.no === old.table))
      let chosen: number | undefined
      for (const t of wanted) {
        const fresh = claims(t.no, start, old.slots).filter((c) => !before.includes(c.key))
        if ((await Promise.all(fresh.map((c) => tx.get(blockRef(db, rid, c.key))))).some((s) => s.exists())) continue
        chosen = t.no
        break
      }
      if (chosen === undefined) throw new Notice(change.table ? `Table ${tableName(r, change.table)} isn’t free for this booking.` : 'No table is free for that. Try another time.')
      next.table = chosen
    }
    const after = claims(next.table, start, old.slots)
    // A guest's booking moving to another day takes its one-a-day record with it.
    const day = old.guest !== rid && next.start !== old.start && dayOf(r, start) !== old.day ? dayOf(r, start) : undefined
    const oldDay = day !== undefined && old.day !== undefined ? await tx.get(dayRef(db, rid, old.guest, old.day)) : undefined
    if (oldDay?.data()?.booking === b.id) tx.delete(oldDay.ref)
    if (day !== undefined && by === 'guest') tx.set(dayRef(db, rid, old.guest, day), { booking: b.id })
    tx.update(d.ref, {
      ...(day !== undefined && { day }),
      table: next.table, start: Timestamp.fromDate(start), party: next.party,
      name: next.name.trim(), phone: next.phone.trim(), note: next.note.trim(),
      // A guest isn't told about the restaurant's own jottings, only about what changes for them.
      ...(moved || by === 'guest' ? news(by, 'changed') : {}),
    })
    for (const key of before) if (!after.some((c) => c.key === key)) tx.delete(blockRef(db, rid, key))
    for (const c of after) if (!before.includes(c.key)) tx.set(blockRef(db, rid, c.key), { booking: b.id, at: c.at })
  })
}

/** Seat, finish, mark as a no-show or cancel. Closing a booking frees its table. */
export async function setStatus(db: Firestore, rid: string, id: string, status: Status, by: Side = 'restaurant') {
  // A transaction, unlike a plain write, fails straight away when offline.
  await runTransaction(db, async (tx) => {
    const d = await tx.get(bookingRef(db, rid, id))
    const b = d.exists() ? read(d) : undefined
    if (!b || !isActive(b.status)) throw new Notice('This booking was already closed.')
    tx.update(d.ref, { status, ...(status === 'cancelled' ? news(by, 'cancelled') : {}) })
    if (!isActive(status)) for (const key of blockKeys(b.table, new Date(b.start), b.slots)) tx.delete(blockRef(db, rid, key))
  })
}

/** Removes cancelled and no-show bookings for good. */
export const deleteBookings = (db: Firestore, rid: string, ids: string[]) => Promise.all(ids.map((id) => runTransaction(db, async (tx) => {
  const d = await tx.get(bookingRef(db, rid, id))
  if (!d.exists()) return
  const b = read(d)
  const day = b.day === undefined ? undefined : await tx.get(dayRef(db, rid, b.guest, b.day))
  tx.delete(d.ref)
  if (day?.data()?.booking === id) tx.delete(day.ref)
})))
/** Takes a cancelled booking off the guest's own list. */
export const hideBooking = (db: Firestore, rid: string, id: string) => updateDoc(bookingRef(db, rid, id), { hidden: true })

/** Erases a person's restaurant, every booking in it, every booking they made elsewhere and their role. */
export async function eraseEverything(db: Firestore, uid: string) {
  // The restaurant goes first: no new bookings can arrive, and the rules then let its owner delete any of them.
  await deleteDoc(doc(db, 'restaurants', uid))
  const own = await getDocs(collection(db, 'restaurants', uid, 'bookings'))
  const made = await getDocs(query(collectionGroup(db, 'bookings'), where('guest', '==', uid)))
  const seen = new Map([...own.docs, ...made.docs].map((d) => [d.ref.path, d]))
  // One batch per booking: the rules look up related records, and each batch may only look up 20.
  for (const d of seen.values()) {
    const batch = writeBatch(db)
    batch.delete(d.ref)
    const b = read(d)
    if (isActive(b.status)) for (const key of blockKeys(b.table, new Date(b.start), b.slots)) batch.delete(doc(d.ref.parent.parent!, 'blocks', key))
    await batch.commit()
  }
  // Once the bookings are gone, so are the records of which days they held.
  for (const d of seen.values()) {
    const b = read(d)
    if (b.day !== undefined) await deleteDoc(dayRef(db, d.ref.parent.parent!.id, b.guest, b.day))
  }
  await deleteDoc(doc(db, 'users', uid))
}
