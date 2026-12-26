import { useEffect, useState } from 'react'
import type { Booking as Reservation, Restaurant, Role } from '../../shared/restaurant'
import { clockChanges } from '../../shared/time'
import { db, guarded, watchPerson, type Person } from '../lib/firebase'
import { chooseRole, message, updateRestaurant, watchBookings, watchHistory, watchRestaurant, watchRole, type BookingsView } from '../lib/store'
import { Loading, toast, Toasts } from '../ui/bits'
import { Link, navigate, usePath } from '../ui/router'
import { CustomerShell, moreNav, OwnerShell, ownerNav } from '../ui/Shell'
import { setTheme } from '../ui/theme'
import { Notifications } from '../ui/Notifications'
import { useLive } from '../ui/useLive'
import { Account, signOut } from './Account'
import { Explore } from './customer/Explore'
import { MyBookings } from './customer/MyBookings'
import { RestaurantPage } from './customer/RestaurantPage'
import { Bookings } from './owner/Bookings'
import { Guests } from './owner/Guests'
import { RestaurantSettings, StyleSettings, TableSettings } from './owner/Settings'
import { Setup } from './owner/Setup'
import { Share } from './owner/Share'
import { Today } from './owner/Today'
import type { OwnerData } from './owner/types'
import { SignIn, type Mode } from './SignIn'
import { Welcome } from './Welcome'

const home: Record<Role, string> = { customer: '/explore', owner: '/dashboard' }
// Addresses that ask someone signed out to sign in. Anything else doesn't exist.
const signInFirst = ['signin', 'signup', 'welcome', 'r', 'dashboard', 'setup', 'explore', 'bookings', 'account']
const dashboard: Record<string, (d: OwnerData) => React.ReactNode> = {
  '/dashboard': (d) => <Today {...d} />,
  '/dashboard/bookings': (d) => <Bookings {...d} />,
  '/dashboard/guests': (d) => <Guests {...d} />,
  '/dashboard/restaurant': (d) => <RestaurantSettings {...d} />,
  '/dashboard/tables': (d) => <TableSettings {...d} />,
  '/dashboard/style': (d) => <StyleSettings {...d} />,
  '/dashboard/share': (d) => <Share {...d} />,
}

export default function App() {
  const path = usePath()
  const [person, setPerson] = useState<Person | null>()
  const [, page, second] = path.split('/')
  useEffect(() => watchPerson(setPerson), [])
  useEffect(() => {
    const titles: Record<string, string> = { signin: 'Sign in', signup: 'Create an account', explore: 'Explore', bookings: 'My bookings', account: 'Account', r: 'Book a table', setup: 'Set up your restaurant' }
    document.title = `${ownerNav.find((n) => n.to === path)?.label ?? titles[page] ?? 'Table booking'} | Table booking`
  }, [path])

  if (person) return <><SignedIn key={person.uid} person={person} path={path} /><Toasts /></>

  // Signed out. The address says which side someone is joining and whether they are new.
  const joining = page === 'signin' || page === 'signup'
  const role: Role = joining ? (second === 'owner' ? 'owner' : 'customer') : page === 'dashboard' || page === 'setup' ? 'owner' : 'customer'
  const mode: Mode = page === 'signup' ? 'signup' : 'signin'
  return (
    <Plain path={path} signedIn={false}>
      {!signInFirst.includes(page) ? <Missing title="This page doesn’t exist" to="/" />
        : person === undefined ? <Loading /> : <SignIn role={role} invited={page === 'r'} mode={mode} onMode={(m) => navigate(`/${m}/${role}`, !joining)} />}
      <Toasts />
    </Plain>
  )
}

/** The customer layout in the product's own look. */
function Plain({ path, signedIn, children }: { path: string; signedIn: boolean; children: React.ReactNode }) {
  useEffect(() => { void setTheme('app') }, [])
  return <CustomerShell path={path} signedIn={signedIn} guarded={guarded}>{children}</CustomerShell>
}

const Failed = ({ error }: { error: unknown }) => (
  <div role="alert" className="py-12">
    <h1 className="display mb-3">We couldn’t load this</h1>
    <p className="mb-6 max-w-[60ch] text-lg">{message(error)}</p>
    <div className="flex gap-3">
      <button className="btn-go px-6" onClick={() => location.reload()}>Reload</button>
      <button className="btn-quiet" onClick={signOut}>Sign out</button>
    </div>
  </div>
)

const Missing = ({ title, note, to }: { title: string; note?: string; to: string }) => (
  <div className="py-12">
    <h1 className="display mb-3">{title}</h1>
    {note && <p className="mb-6 max-w-[60ch]">{note}</p>}
    <Link to={to} className="btn-go mt-3 inline-flex px-6">Back to the start</Link>
  </div>
)

/** Everything below is remounted when the account changes, so nothing carries over from the last one. */
function SignedIn({ person, path }: { person: Person; path: string }) {
  const [, page, second] = path.split('/')
  const [erasing, setErasing] = useState(false)
  const found = useLive<Role | null>((ok, fail) => (erasing ? () => {} : watchRole(db, person.uid, ok, fail)), [erasing], true)
  const role = found.value

  // Signing up, or following a restaurant's link, already says which kind of account this is.
  const implied: Role | undefined = page === 'r' ? 'customer' : page === 'signup' ? (second === 'owner' ? 'owner' : 'customer') : undefined
  useEffect(() => { if (role === null && implied && !erasing) chooseRole(db, person.uid, implied).catch((e) => toast(message(e))) }, [role, implied])

  const lost = role && (page === 'signin' || page === 'signup' || page === 'welcome'
    || (role === 'owner' ? page === 'explore' || page === 'bookings' || page === 'account' : page === 'dashboard' || page === 'setup'))
  useEffect(() => {
    if (!lost) return
    if ((page === 'signin' || page === 'signup') && second && second !== role) toast(`This account is ${role === 'owner' ? 'a restaurant owner' : 'a customer'} account.`)
    navigate(role === 'owner' && page === 'account' ? '/dashboard/account' : home[role], true)
  }, [lost, role])

  if (erasing) return <Plain path={path} signedIn={false}><Loading text="Deleting your data…" /></Plain>
  if (found.error) return <Plain path={path} signedIn={false}><Failed error={found.error} /></Plain>
  if (role === undefined || lost || (role === null && implied)) return <Plain path={path} signedIn={false}><Loading /></Plain>
  if (role === null) return <Plain path={path} signedIn={false}><Welcome uid={person.uid} /></Plain>
  return (
    <Notifications person={person} role={role}>
      {page === 'r' && second ? <Booking key={second} rid={second} person={person} role={role} />
        : role === 'owner' ? <Owner person={person} path={path} onErasing={setErasing} />
        : (
          <Plain path={path} signedIn>
            {path === '/explore' ? <Explore />
              : path === '/bookings' ? <MyBookings person={person} />
              : path === '/account' ? <Account person={person} role={role} onErasing={setErasing} />
              : <Missing title="This page doesn’t exist" to="/explore" />}
          </Plain>
        )}
    </Notifications>
  )
}

/** A restaurant's page, dressed in its owner's style. */
function Booking({ rid, person, role }: { rid: string; person: Person; role: Role }) {
  const { value: restaurant, error } = useLive<Restaurant | null>((ok, fail) => watchRestaurant(db, rid, ok, fail), [rid])
  const preview = role === 'owner' && rid === person.uid
  const style = restaurant?.style
  // Nothing is drawn until the look is on, so the page doesn't rearrange itself as it arrives.
  const [dressed, setDressed] = useState(false)
  useEffect(() => { if (restaurant !== undefined) void setTheme(style ?? 'app', restaurant?.custom).then(() => setDressed(true)) }, [restaurant === undefined, style, JSON.stringify(restaurant?.custom)])
  const banner = preview && (
    <p className="bg-ink px-4 py-3 text-center text-white">This is your page as guests see it. Bookings made here are real. <Link to="/dashboard/share" className="font-bold underline">Back to your dashboard</Link></p>
  )
  return (
    <CustomerShell path="/explore" signedIn banner={banner || undefined} guarded={guarded}>
      {error ? <Failed error={error} />
        : restaurant === undefined || !dressed ? <Loading />
        : restaurant === null ? <Missing title="This booking link doesn’t work" note="Ask the restaurant for a new one." to={home[role]} />
        : role === 'owner' && !preview ? <Missing title="You’re signed in as an owner" note="To book a table, sign out and use a customer account." to="/dashboard" />
        : <RestaurantPage rid={rid} restaurant={restaurant} person={person} preview={preview} />}
    </CustomerShell>
  )
}

function Owner({ person, path, onErasing }: { person: Person; path: string; onErasing: (on: boolean) => void }) {
  const rid = person.uid
  const own = useLive<Restaurant | null>((ok, fail) => watchRestaurant(db, rid, ok, fail), [rid])
  const restaurant = own.value
  const bookings = useLive<BookingsView>((ok, fail) => (restaurant ? watchBookings(db, rid, ok, fail) : () => {}), [rid, !!restaurant])
  useEffect(() => { void setTheme('app') }, [])
  useEffect(() => {
    if (restaurant === null && path !== '/setup' && path !== '/dashboard/account') navigate('/setup', true)
    if (restaurant && path === '/setup') navigate('/dashboard', true)
  }, [restaurant === null, !!restaurant, path])
  // Keep the stored clock changes current, so opening hours stay right after the clocks move.
  useEffect(() => {
    const next = restaurant?.clocks[1]?.from
    if (next && next < Date.now()) updateRestaurant(db, rid, { clocks: clockChanges(restaurant!.timezone) }).catch(console.warn)
  }, [restaurant?.clocks[1]?.from])
  // Older bookings are fetched once a page needs them, and then kept for the visit.
  const [wanted, setWanted] = useState(false)
  const older = useLive<Reservation[]>((ok, fail) => (wanted && restaurant ? watchHistory(db, rid, ok, fail) : () => {}), [rid, wanted, !!restaurant])
  const failed = bookings.error ?? older.error
  useEffect(() => { if (failed) toast(message(failed)) }, [failed])

  const account = <Account person={person} role="owner" onErasing={onErasing} />
  if (own.error) return <Plain path={path} signedIn={false}><Failed error={own.error} /></Plain>
  if (restaurant === undefined) return <Plain path={path} signedIn={false}><Loading /></Plain>
  if (restaurant === null) return (
    <Plain path={path} signedIn={false}>
      {path === '/dashboard/account' ? account : <><Setup rid={rid} /><p className="mt-6 text-center"><button className="underline" onClick={signOut}>Sign out</button></p></>}
    </Plain>
  )
  const recent = bookings.value
  const view = recent && older.value
    ? { ...recent, bookings: [...older.value.filter((b) => !recent.bookings.some((x) => x.id === b.id)), ...recent.bookings] }
    : recent
  const data: OwnerData = { rid, restaurant, view, past: { loading: wanted && !older.value && !older.error, want: () => setWanted(true) } }
  return (
    <OwnerShell name={restaurant.name} path={path}>
      {dashboard[path]?.(data)
        ?? (path === '/dashboard/account' ? account
          : path === '/dashboard/more' ? (
            <ul className="list card overflow-hidden">
              {moreNav.map(({ to, label, icon: Icon }) => <li key={to}><Link to={to} className="row"><Icon size={20} aria-hidden="true" />{label}</Link></li>)}
              <li><button className="row" onClick={signOut}>Sign out</button></li>
            </ul>
          ) : path === '/setup' ? <Loading /> : <Missing title="This page doesn’t exist" to="/dashboard" />)}
    </OwnerShell>
  )
}
