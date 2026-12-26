import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, GoogleAuthProvider, inMemoryPersistence, initializeAuth, signInAnonymously, signInWithCredential } from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, deleteDoc, disableNetwork, doc, enableNetwork, getDoc, getDocs, getFirestore, setDoc, setLogLevel,
  Timestamp, updateDoc, writeBatch, serverTimestamp, type Firestore, limit, query, where
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { blankRestaurant, defaultRoom, STYLE_IDS, type Booking, type Restaurant, type Role } from '../shared/restaurant'
import { addDays, blockKey, blockStarts, clockChanges, dayOf, slotStarts, today } from '../shared/time'
import {
  book, changeBooking, chooseRole, deleteBookings, hideBooking, markSeen, eraseEverything, Notice, saveRestaurant, setStatus, updateRestaurant, watchBookings,
  watchHistory, watchMine, watchRestaurant, watchRole, type BookingsView, type MyBooking, type NewBooking,
} from '../src/lib/store'

// Real browser clients against the Firebase emulators, with the real security rules.
type Client = { app: FirebaseApp; db: Firestore; uid: string }
let owner: Client, ann: Client, ben: Client
let n = 0

async function client(role?: Role, kind: 'google' | 'email' | 'anonymous' = 'google'): Promise<Client> {
  const app = initializeApp({ apiKey: 'local', projectId: 'demo-table-booking' }, `c${n++}`)
  const auth = initializeAuth(app, { persistence: inMemoryPersistence })
  connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true })
  const db = getFirestore(app)
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST!.split(':')
  connectFirestoreEmulator(db, host, Number(port))
  const id = crypto.randomUUID()
  // The emulator accepts a made-up Google identity.
  const { user } = kind === 'anonymous' ? await signInAnonymously(getAuth(app))
    : kind === 'email' ? await createUserWithEmailAndPassword(auth, `${id}@example.com`, 'long enough')
    : await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: id, email: `${id}@example.com`, email_verified: true })))
  if (role) await chooseRole(db, user.uid, role)
  return { app, db, uid: user.uid }
}

const place: Restaurant = { ...blankRestaurant(), name: 'Harbour Room', clocks: clockChanges('Europe/London') }
const day = (ahead: number) => addDays(today(place), ahead)
const at = (i: number, ahead = 2, r = place) => slotStarts(day(ahead), r)[i]
const slot = (i: number, ahead = 2) => at(i, ahead).toISOString()
const denied = { code: 'permission-denied' }
const make = (c: Client, party: number, i: number, more: Partial<NewBooking> = {}, r = place) =>
  book(c.db, owner.uid, r, { guest: c.uid, name: 'Emma', party, start: slot(i), ...more })

beforeAll(async () => {
  setLogLevel('silent')
  ;[ann, ben] = await Promise.all([client('customer'), client('customer')])
})
beforeEach(async () => {
  owner = await client('owner') // a new account, so every test has its own restaurant
  await saveRestaurant(owner.db, owner.uid, place)
  return () => deleteApp(owner.app)
})
afterAll(() => Promise.all([ann, ben].map((c) => deleteApp(c.app))))

/** Writes a booking by hand, the way an attacker would, skipping the app's own checks. */
function raw(c: Client, change: Record<string, unknown> = {}, skip = 0, rid = owner.uid) {
  const id: string = crypto.randomUUID()
  const b: Record<string, unknown> = { name: 'Raw', party: 2, table: 5, start: Timestamp.fromDate(at(0)), slots: 3, status: 'booked', guest: c.uid, phone: '', note: '', ...change }
  if (b.guest !== rid && !('day' in change)) b.day = dayOf(place, (b.start as Timestamp).toDate())
  const batch = writeBatch(c.db)
  if (b.day === undefined) delete b.day
  if (typeof b.day === 'number') batch.set(doc(c.db, 'restaurants', rid, 'days', `${b.guest}_${b.day}`), { booking: id })
  batch.set(doc(c.db, 'restaurants', rid, 'bookings', id), b)
  for (const x of blockStarts((b.start as Timestamp).toDate(), Math.min(Number(b.slots) || 1, 6)).slice(skip))
    batch.set(doc(c.db, 'restaurants', rid, 'blocks', blockKey(b.table as number, x)), { booking: id, at: Timestamp.fromDate(x) })
  return batch.commit().then(() => id)
}
const bookingRef = (c: Client, id: string) => doc(c.db, 'restaurants', owner.uid, 'bookings', id)
const blockRef = (c: Client, table: number, i = 0) => doc(c.db, 'restaurants', owner.uid, 'blocks', blockKey(table, at(i)))
const stored = async (id: string) => (await getDoc(bookingRef(owner, id))).data()!
const blockCount = async () => (await getDocs(collection(owner.db, 'restaurants', owner.uid, 'blocks'))).size

test('two guests racing for the last table: one gets it, one is told it is taken', async () => {
  for (let round = 0; round < 4; round++) {
    const results = await Promise.allSettled([make(ann, 6, 0), make(ben, 6, 0)])
    const lost = results.filter((r) => r.status === 'rejected')
    expect(lost).toHaveLength(1)
    expect(lost[0].reason).toBeInstanceOf(Notice)
    const won = results.findIndex((r) => r.status === 'fulfilled')
    await setStatus([ann, ben][won].db, owner.uid, (results[won] as PromiseFulfilledResult<Booking>).value.id, 'cancelled', 'guest')
  }
})

test('simultaneous overlapping bookings never share a table', async () => {
  const crowd = await Promise.all(Array.from({ length: 14 }, () => client('customer')))
  const results = await Promise.allSettled(crowd.map((c, i) => make(c, 2, i % 3)))
  const made = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
  expect(made.length).toBeGreaterThanOrEqual(10)
  for (let table = 1; table <= 10; table++) {
    const own = made.filter((b) => b.table === table).sort((a, b) => a.start.localeCompare(b.start))
    for (let i = 1; i < own.length; i++) expect(own[i].start >= own[i - 1].end).toBe(true)
  }
  await Promise.all(crowd.map((c) => deleteApp(c.app)))
})

test('the rules refuse a double booking even when the app is bypassed', async () => {
  await raw(ann)
  await expect(raw(ben)).rejects.toMatchObject(denied) // same time
  await expect(raw(ben, { start: Timestamp.fromDate(at(2)) })).rejects.toMatchObject(denied) // overlapping
  await raw(ben, { start: Timestamp.fromDate(at(3)) }) // straight after is fine
})

test('the rules refuse incomplete or bad bookings', async () => {
  await expect(raw(ann, {}, 1)).rejects.toMatchObject(denied) // does not reserve all its records
  const bad = [
    { name: ' ' }, { name: 'x'.repeat(41) }, { party: 0 }, { party: 5 }, { table: 11 }, { slots: 1 }, { slots: 6 }, { phone: '0700' },
    { note: 'x'.repeat(201) }, { start: Timestamp.fromDate(new Date('2020-01-01T18:00Z')) }, { status: 'seated' }, { guest: ben.uid }, { extra: true },
  ]
  for (const change of bad) await expect(raw(ann, change), JSON.stringify(change)).rejects.toMatchObject(denied)
})

test('the database enforces opening hours, closed days and how far ahead', async () => {
  const early = new Date(at(0).getTime() - 30 * 60_000), late = new Date(at(8).getTime() + 30 * 60_000)
  for (const start of [early, late, new Date(at(0, 2).getTime() + 20 * 86_400_000)])
    await expect(raw(ann, { start: Timestamp.fromDate(start) }), start.toISOString()).rejects.toMatchObject(denied)
  await raw(ann, { start: Timestamp.fromDate(at(8)) }) // the last booking time is allowed

  const weekday = new Date(`${day(3)}T12:00Z`).getUTCDay() || 7
  const hours = { ...place.hours }
  delete hours[weekday]
  await updateRestaurant(owner.db, owner.uid, { hours })
  await expect(raw(ann, { start: Timestamp.fromDate(at(0, 3)) })).rejects.toMatchObject(denied) // that weekday is closed
  await updateRestaurant(owner.db, owner.uid, { holidays: [Math.round(Date.parse(day(4)) / 86_400_000)] })
  await expect(raw(ann, { start: Timestamp.fromDate(at(0, 4)) })).rejects.toMatchObject(denied) // closed date
})

test('opening hours hold on the restaurant’s own clock, far from UTC', async () => {
  for (const [timezone, guest] of [['Australia/Sydney', ann], ['America/Los_Angeles', ben]] as const) {
    const r = { ...place, timezone, ahead: 60 }
    await saveRestaurant(owner.db, owner.uid, r)
    for (const ahead of [2, 45]) await make(guest, 2, 0, { start: slotStarts(addDays(today(r), ahead), r)[0].toISOString() }, r)
  }
})

test('a guest can pick a table, and hears if it is gone', async () => {
  expect((await make(ann, 2, 0, { table: 9 })).table).toBe(9)
  await expect(make(ben, 2, 1, { table: 9 })).rejects.toThrow('Table 9 was just taken')
})

test('only the owner and the guest can see a booking', async () => {
  const b = await make(ann, 2, 0)
  expect((await stored(b.id)).name).toBe('Emma')
  expect((await getDoc(bookingRef(ann, b.id))).exists()).toBe(true)
  await expect(getDoc(bookingRef(ben, b.id))).rejects.toMatchObject(denied)
  await expect(getDocs(collection(ben.db, 'restaurants', owner.uid, 'bookings'))).rejects.toMatchObject(denied)
  await expect(getDocs(collection(ben.db, 'restaurants'))).rejects.toMatchObject(denied)
  const taken = await getDocs(collection(ben.db, 'restaurants', owner.uid, 'blocks')) // what guests see instead
  expect(taken.size).toBe(3)
  expect(JSON.stringify(taken.docs.map((d) => d.data()))).not.toContain('Emma')
})

test('guests can change or cancel their own booking and no one else’s', async () => {
  const b = await make(ann, 2, 0, { table: 1 })
  await changeBooking(ann.db, owner.uid, place, b, { start: slot(1), note: 'Late' }, 'guest') // overlaps the old time
  expect(await stored(b.id)).toMatchObject({ table: 1, note: 'Late' })
  expect(await blockCount()).toBe(3)
  await changeBooking(ann.db, owner.uid, place, b, { party: 4 }, 'guest') // needs a bigger table
  expect((await stored(b.id)).table).not.toBe(1)
  expect(await blockCount()).toBe(3)
  await expect(changeBooking(ben.db, owner.uid, place, b, { party: 2 })).rejects.toMatchObject(denied)
  await expect(setStatus(ann.db, owner.uid, b.id, 'seated')).rejects.toMatchObject(denied)
  await expect(updateDoc(bookingRef(ann, b.id), { name: 'Other' })).rejects.toMatchObject(denied)
  await expect(changeBooking(ann.db, owner.uid, place, b, { start: new Date(at(0).getTime() - 3_600_000).toISOString() })).rejects.toMatchObject(denied)
  await setStatus(ann.db, owner.uid, b.id, 'cancelled', 'guest')
  expect(await blockCount()).toBe(0)
})

test('nobody can free or steal a table without closing its booking', async () => {
  const id = await raw(ann)
  for (const c of [ann, ben, owner]) {
    await expect(deleteDoc(blockRef(c, 5))).rejects.toMatchObject(denied)
    await expect(setDoc(blockRef(c, 5), { booking: 'other', at: Timestamp.fromDate(at(0)) })).rejects.toMatchObject(denied)
  }
  await expect(updateDoc(bookingRef(owner, id), { status: 'cancelled' })).rejects.toMatchObject(denied) // records still held
  await expect(updateDoc(bookingRef(owner, id), { table: 2 })).rejects.toMatchObject(denied) // moved without them
})

test('the owner can seat, move and finish a booking, and take one by phone', async () => {
  const b = await make(ann, 4, 0, { table: 5 })
  await setStatus(owner.db, owner.uid, b.id, 'seated')
  await changeBooking(owner.db, owner.uid, place, b, { table: 7 })
  expect(await stored(b.id)).toMatchObject({ status: 'seated', table: 7 })
  expect((await make(ben, 4, 0, { table: 5 })).table).toBe(5) // the old table is free
  await expect(changeBooking(owner.db, owner.uid, place, b, { table: 5 })).rejects.toBeInstanceOf(Notice)
  await expect(changeBooking(owner.db, owner.uid, place, b, { table: 1 })).rejects.toBeInstanceOf(Notice) // too small
  await setStatus(owner.db, owner.uid, b.id, 'done')
  await expect(setStatus(owner.db, owner.uid, b.id, 'seated')).rejects.toBeInstanceOf(Notice) // closed is final
  const call = await make(owner, 2, 0, { guest: owner.uid, phone: '+44 7700 900123', name: 'Phone guest' })
  expect((await stored(call.id)).phone).toBe('+44 7700 900123')
})

test('longer stays hold more of the evening', async () => {
  const long = { ...place, stay: 180 }
  await updateRestaurant(owner.db, owner.uid, { stay: 180 })
  const b = await make(ann, 6, 0, {}, long)
  expect(b.slots).toBe(6)
  await expect(make(ben, 6, 5, {}, long)).rejects.toBeInstanceOf(Notice)
  await changeBooking(ann.db, owner.uid, long, b, { start: slot(2) }, 'guest')
  expect(await blockCount()).toBe(6)
  await changeBooking(owner.db, owner.uid, long, b, { start: slot(0), table: 7 }) // the owner moves it too
})

test('roles decide who can run a restaurant and who can book', async () => {
  await expect(saveRestaurant(ann.db, ann.uid, place)).rejects.toMatchObject(denied) // customers can't open one
  await expect(chooseRole(ann.db, ann.uid, 'owner')).rejects.toMatchObject(denied) // the role is permanent
  const other = await client('owner')
  await expect(make(other, 2, 0)).rejects.toMatchObject(denied) // owners don't book elsewhere
  await expect(saveRestaurant(other.db, owner.uid, place)).rejects.toMatchObject(denied)
  const nobody = await client()
  await expect(make(nobody, 2, 0)).rejects.toMatchObject(denied) // no role yet
  await Promise.all([other, nobody].map((c) => deleteApp(c.app)))
})

test('nothing opens without a real account, and email accounts work', async () => {
  const stranger = await client(undefined, 'anonymous')
  await expect(getDoc(doc(stranger.db, 'restaurants', owner.uid))).rejects.toMatchObject(denied)
  await expect(chooseRole(stranger.db, stranger.uid, 'customer')).rejects.toMatchObject(denied)
  await expect(raw(stranger)).rejects.toMatchObject(denied)
  const mail = await client('customer', 'email')
  expect((await make(mail, 2, 0)).table).toBeGreaterThan(0)
  await Promise.all([stranger, mail].map((c) => deleteApp(c.app)))
})

test('only restaurants that asked to be listed appear on Explore', async () => {
  const listedOnes = () => getDocs(query(collection(ann.db, 'restaurants'), where('listed', '==', true), limit(60)))
  expect((await listedOnes()).size).toBe(0)
  await expect(getDocs(query(collection(ann.db, 'restaurants'), limit(60)))).rejects.toMatchObject(denied)
  await updateRestaurant(owner.db, owner.uid, { listed: true })
  expect((await listedOnes()).docs.map((d) => d.id)).toEqual([owner.uid])
  await expect(updateRestaurant(owner.db, owner.uid, { listed: 'yes' as never })).rejects.toMatchObject(denied)
})

test('restaurant details are checked', async () => {
  await updateRestaurant(owner.db, owner.uid, { name: 'New name', style: 'paper' })
  await expect(updateRestaurant(ann.db, owner.uid, { name: 'Hacked' })).rejects.toMatchObject(denied)
  await expect(updateDoc(doc(owner.db, 'restaurants', owner.uid), { timezone: 'Mars/Base' })).rejects.toMatchObject(denied)
  for (const bad of [{ name: ' ' }, { stay: 45 }, { maxParty: 13 }, { tables: {} }, { style: 'neon' as never }, { hours: { 8: [0, 1] } as never }])
    await expect(updateRestaurant(owner.db, owner.uid, bad), JSON.stringify(bad)).rejects.toMatchObject(denied)
})

test('only closed bookings can be deleted, and a guest only hides their own copy', async () => {
  const b = await make(ann, 2, 0)
  await expect(deleteBookings(owner.db, owner.uid, [b.id])).rejects.toMatchObject(denied) // still booked
  await expect(hideBooking(ann.db, owner.uid, b.id)).rejects.toMatchObject(denied)
  await setStatus(ann.db, owner.uid, b.id, 'cancelled', 'guest')
  await expect(hideBooking(ben.db, owner.uid, b.id)).rejects.toMatchObject(denied)
  await hideBooking(ann.db, owner.uid, b.id)
  expect((await stored(b.id)).status).toBe('cancelled') // the restaurant still has it
  await deleteBookings(owner.db, owner.uid, [b.id])
  expect((await getDocs(collection(owner.db, 'restaurants', owner.uid, 'bookings'))).size).toBe(0)
  const done = await make(ann, 2, 0)
  await setStatus(owner.db, owner.uid, done.id, 'done')
  await expect(deleteBookings(owner.db, owner.uid, [done.id])).rejects.toMatchObject(denied) // visits are history
})

test('each side hears about the other, and nobody can speak for someone else', async () => {
  const b = await make(ann, 2, 0)
  expect((await stored(b.id)).news).toMatchObject({ by: 'guest', kind: 'new' })
  await changeBooking(owner.db, owner.uid, place, b, { table: 4 })
  expect((await stored(b.id)).news).toMatchObject({ by: 'restaurant', kind: 'changed' })
  await setStatus(owner.db, owner.uid, b.id, 'seated')
  expect((await stored(b.id)).news.kind).toBe('changed') // seating isn't news
  const news = (by: string, at: unknown = serverTimestamp()) => updateDoc(bookingRef(ann, b.id), { status: 'cancelled', news: { at, by, kind: 'cancelled' } })
  await expect(news('restaurant')).rejects.toMatchObject(denied)
  await expect(news('guest', Timestamp.fromMillis(0))).rejects.toMatchObject(denied)
  await setStatus(ann.db, owner.uid, b.id, 'cancelled', 'guest')
  expect((await stored(b.id)).news).toMatchObject({ by: 'guest', kind: 'cancelled' })
})

test('notification read time is private and the role stays fixed', async () => {
  await markSeen(ann.db, ann.uid)
  await expect(markSeen(ben.db, ann.uid)).rejects.toMatchObject(denied)
  await expect(updateDoc(doc(ann.db, 'users', ann.uid), { role: 'owner', seen: serverTimestamp() })).rejects.toMatchObject(denied)
})

test('every style, a custom room and own colours save; anything odd is refused', async () => {
  for (const style of STYLE_IDS) await updateRestaurant(owner.db, owner.uid, { style })
  const room = { ...defaultRoom('deck'), areas: [{ name: 'Terrace', x: 200, y: 105, w: 340, h: 170 }] }
  await updateRestaurant(owner.db, owner.uid, { room, custom: { page: '#112233', floor: '#abcdef', font: 'bodoni' } })
  expect((await getDoc(doc(owner.db, 'restaurants', owner.uid))).data()!.room.areas[0].name).toBe('Terrace')
  for (const bad of [{ custom: { page: 'red; x' } }, { custom: { font: 'comic' } }, { custom: { extra: 1 } }, { room: { ...room, shape: 'star' } },
    { room: { ...room, areas: Array(7).fill(room.areas[0]) } }, { maxParty: 13 }])
    await expect(updateRestaurant(owner.db, owner.uid, bad as never), JSON.stringify(bad)).rejects.toMatchObject(denied)
  await updateRestaurant(owner.db, owner.uid, { room: undefined }) // back to the style's own room
  expect((await getDoc(doc(owner.db, 'restaurants', owner.uid))).data()!.room).toBeUndefined()
})

test('large tables take large parties', async () => {
  const big = { ...place, maxParty: 12, tables: { ...place.tables, 7: { ...place.tables[7], seats: 12, shape: 'long' as const, turn: 15 } } }
  await updateRestaurant(owner.db, owner.uid, { maxParty: 12, tables: big.tables })
  expect((await make(ann, 12, 0, {}, big)).table).toBe(7)
  await expect(raw(ben, { party: 13, table: 7 })).rejects.toMatchObject(denied)
})

const until = async (ready: () => boolean) => { for (let i = 0; i < 100 && !ready(); i++) await new Promise((ok) => setTimeout(ok, 50)) }

test('changes appear live for the owner and in the guest’s own list', async () => {
  let view: BookingsView | undefined, added = '', mine: MyBooking[] = []
  const guest = await client('customer')
  const stop = [
    watchBookings(owner.db, owner.uid, (v) => { view = v; if (v.added) added = v.added.name }, (e) => { throw e }),
    watchMine(guest.db, guest.uid, (m) => { mine = m }, (e) => { throw e }),
  ]
  await until(() => !!view)
  const b = await make(guest, 4, 0)
  await until(() => added === 'Emma')
  expect(added).toBe('Emma')
  await setStatus(owner.db, owner.uid, b.id, 'seated')
  await until(() => mine[0]?.status === 'seated')
  expect(mine[0]).toMatchObject({ status: 'seated', restaurant: owner.uid })
  stop.forEach((s) => s())
  await deleteApp(guest.app)
})

test('erasing an account removes everything and frees tables', async () => {
  const guest = await client('owner')
  await saveRestaurant(guest.db, guest.uid, place)
  await book(guest.db, guest.uid, place, { guest: guest.uid, name: 'Walk in', party: 2, start: slot(0) })
  const person = await client('customer')
  await make(person, 6, 0)
  await setStatus(person.db, owner.uid, (await make(person, 2, 0, { start: slot(4, 3) })).id, 'cancelled', 'guest')
  await eraseEverything(person.db, person.uid)
  await eraseEverything(guest.db, guest.uid)
  expect((await getDoc(doc(owner.db, 'restaurants', guest.uid))).exists()).toBe(false)
  expect((await getDocs(collection(owner.db, 'restaurants', owner.uid, 'bookings'))).size).toBe(0)
  expect((await make(ann, 6, 0)).table).toBe(7)
  await Promise.all([guest, person].map((c) => deleteApp(c.app)))
})

test('being offline never looks like having no restaurant or no role', async () => {
  const other = await client()
  await disableNetwork(other.db)
  const seen: unknown[] = []
  const stop = [
    watchRestaurant(other.db, owner.uid, (r) => seen.push(r?.name), () => {}),
    watchRole(other.db, other.uid, (r) => seen.push(r), () => {}),
  ]
  await new Promise((ok) => setTimeout(ok, 800))
  expect(seen).toEqual([])
  await enableNetwork(other.db)
  await until(() => seen.length > 1)
  stop.forEach((s) => s())
  expect(seen).toContain('Harbour Room')
  await deleteApp(other.app)
})

test('a guest holds one booking a day at a restaurant, and the database insists', async () => {
  const b = await make(ann, 2, 0)
  await expect(make(ann, 2, 5)).rejects.toThrow('You already have a booking here that day')
  await expect(raw(ann, { table: 1 })).rejects.toMatchObject(denied) // the day is already claimed
  await expect(raw(ann, { table: 1, day: undefined, phone: '' })).rejects.toBeDefined() // nor can the claim be left out
  await expect(raw(ann, { table: 1, day: dayOf(place, at(0)) + 1 })).rejects.toMatchObject(denied) // or aimed at another day
  const record = doc(ann.db, 'restaurants', owner.uid, 'days', `${ann.uid}_${dayOf(place, at(0))}`)
  await expect(deleteDoc(record)).rejects.toMatchObject(denied) // or thrown away
  await expect(getDoc(doc(ben.db, record.path))).rejects.toMatchObject(denied)

  const other = await make(ann, 2, 0, { start: slot(0, 3) }) // another day is fine
  await expect(changeBooking(ann.db, owner.uid, place, other, { start: slot(1) }, 'guest')).rejects.toThrow('You already have a booking')
  await changeBooking(ann.db, owner.uid, place, other, { start: slot(0, 4) }, 'guest')
  await make(ann, 2, 0, { start: slot(0, 3) }) // the day it left is free again

  await setStatus(ann.db, owner.uid, b.id, 'cancelled', 'guest')
  await make(ann, 2, 0) // and so is a cancelled one
  await make(owner, 2, 0, { guest: owner.uid })
  await make(owner, 2, 0, { guest: owner.uid }) // the restaurant's own bookings have no limit
})

test('two tabs can’t slip past the one-a-day limit', async () => {
  const results = await Promise.allSettled([make(ann, 2, 0), make(ann, 2, 5)])
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
})

test('shrinking the room or the rules leaves existing bookings workable', async () => {
  const b = await make(ann, 6, 0)
  const tables = { ...place.tables, 7: { ...place.tables[7], seats: 2 } }
  const hours = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => [d, [19 * 60, 21 * 60] as [number, number]]))
  await updateRestaurant(owner.db, owner.uid, { tables, maxParty: 4, hours })
  const now = { ...place, tables, maxParty: 4, hours }
  await changeBooking(ann.db, owner.uid, now, b, { note: 'By the window' }, 'guest')
  await expect(changeBooking(ann.db, owner.uid, now, b, { start: slot(1) }, 'guest')).rejects.toBeDefined()
  await changeBooking(owner.db, owner.uid, now, b, { note: 'Regular' })
  await setStatus(owner.db, owner.uid, b.id, 'seated')
  expect(await stored(b.id)).toMatchObject({ status: 'seated', table: 7, party: 6, note: 'Regular' })
})

test('older bookings stay out of the live list until asked for', async () => {
  const start = new Date(Date.now() - 40 * 86_400_000).toISOString()
  const res = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-table-booking/databases/(default)/documents/restaurants/${owner.uid}/bookings/old`, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { name: { stringValue: 'Long ago' }, party: { integerValue: 2 }, table: { integerValue: 5 }, start: { timestampValue: start }, slots: { integerValue: 3 },
      status: { stringValue: 'done' }, guest: { stringValue: owner.uid }, phone: { stringValue: '' }, note: { stringValue: '' } } }),
  })
  expect(res.ok).toBe(true)
  await make(owner, 2, 0, { guest: owner.uid })
  let live: BookingsView | undefined, past: Booking[] | undefined
  const stop = [
    watchBookings(owner.db, owner.uid, (v) => { if (v.connected) live = v }, (e) => { throw e }),
    watchHistory(owner.db, owner.uid, (b) => { past = b }, (e) => { throw e }),
  ]
  await until(() => !!live && !!past)
  stop.forEach((s) => s())
  expect(live!.bookings.map((b) => b.name)).toEqual(['Emma'])
  expect(past!.map((b) => b.name)).toEqual(['Long ago'])
})

test('a deleted booking or account leaves no day records behind', async () => {
  const guest = await client('customer')
  const record = (ahead: number) => getDoc(doc(owner.db, 'restaurants', owner.uid, 'days', `${guest.uid}_${dayOf(place, at(0, ahead))}`))
  const first = await make(guest, 2, 0)
  await setStatus(owner.db, owner.uid, first.id, 'cancelled')
  await deleteBookings(owner.db, owner.uid, [first.id])
  expect((await record(2)).exists()).toBe(false)
  await make(guest, 2, 0, { start: slot(0, 3) })
  await eraseEverything(guest.db, guest.uid)
  expect((await record(3)).exists()).toBe(false)
  await deleteApp(guest.app)
})

test('the heaviest changes stay within what a database rule can evaluate', async () => {
  const long = { ...place, stay: 180 }
  await updateRestaurant(owner.db, owner.uid, { stay: 180 })
  const b = await make(ann, 2, 0, { note: 'x'.repeat(200) }, long)
  // Guest: another day, another table, more people, a new note.
  await changeBooking(ann.db, owner.uid, long, b, { start: slot(2, 3), party: 6, note: 'Late' }, 'guest')
  const moved = (await stored(b.id)) as { table: number; day: number }
  expect(moved).toMatchObject({ table: 7, day: dayOf(long, at(2, 3)) })
  const now: Booking = { ...b, table: 7, party: 6, start: slot(2, 3), day: moved.day }
  // Owner: the same all over again.
  await changeBooking(owner.db, owner.uid, long, now, { start: slot(0, 4), party: 4, table: 2, name: 'Renamed', phone: '0700', note: 'Moved' })
  expect(await stored(b.id)).toMatchObject({ table: 2, day: dayOf(long, at(0, 4)) })
  await setStatus(owner.db, owner.uid, b.id, 'cancelled')
  expect(await blockCount()).toBe(0)
})
