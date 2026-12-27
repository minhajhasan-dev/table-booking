import { Armchair, CalendarCheck, CalendarDays, Compass, LayoutGrid, LogOut, Menu, Palette, Settings, Share2, User, Users } from 'lucide-react'
import { signOut } from '../pages/Account'
import { Footer } from './bits'
import { NoticeBell } from './Notifications'
import { Link } from './router'

type Item = { to: string; label: string; icon: typeof User }

export const ownerNav: Item[] = [
  { to: '/dashboard', label: 'Today', icon: Armchair },
  { to: '/dashboard/bookings', label: 'Bookings', icon: CalendarDays },
  { to: '/dashboard/guests', label: 'Guests', icon: Users },
  { to: '/dashboard/restaurant', label: 'Restaurant', icon: Settings },
  { to: '/dashboard/tables', label: 'Room', icon: LayoutGrid },
  { to: '/dashboard/style', label: 'Style', icon: Palette },
  { to: '/dashboard/share', label: 'Share', icon: Share2 },
  { to: '/dashboard/account', label: 'Account', icon: User },
]
// A phone has room for five tabs, so the rest sit behind "More".
export const moreNav = ownerNav.slice(4)
const ownerTabs: Item[] = [...ownerNav.slice(0, 4), { to: '/dashboard/more', label: 'More', icon: Menu }]
const customerNav: Item[] = [
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/bookings', label: 'My bookings', icon: CalendarCheck },
  { to: '/account', label: 'Account', icon: User },
]

const Tabs = ({ items, path, className = '' }: { items: Item[]; path: string; className?: string }) => (
  <nav aria-label="Main" className={`tabs ${className}`}>
    {items.map(({ to, label, icon: Icon }) => (
      <Link key={to} to={to} aria-current={path === to ? 'page' : undefined}>
        <Icon size={20} aria-hidden="true" /><span className="word" data-text={label}>{label}</span>
      </Link>
    ))}
  </nav>
)

export function OwnerShell({ name, path, children }: { name: string; path: string; children: React.ReactNode }) {
  const current = moreNav.some((n) => n.to === path) ? '/dashboard/more' : path
  return (
    <div className="max-md:pb-20">
      <a href="#main" className="skip">Skip to content</a>
      <aside className="sidebar">
        <p className="brand mb-4 px-3 break-words">{name}</p>
        <nav aria-label="Dashboard" className="contents">
          {ownerNav.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} aria-current={path === to ? 'page' : undefined}><Icon size={19} aria-hidden="true" />{label}</Link>
          ))}
        </nav>
        <NoticeBell label />
        <button className="mt-auto" onClick={signOut}><LogOut size={19} aria-hidden="true" />Sign out</button>
      </aside>
      <div className="workspace">
        <header className="phone-only flex h-14 items-center gap-3 border-b border-line bg-white px-4"><p className="brand mr-auto truncate">{name}</p><NoticeBell /></header>
        <main id="main" className="mx-auto min-h-dvh w-full max-w-[1240px] px-4 pt-6 pb-8 lg:px-8">{children}</main>
      </div>
      <Tabs items={ownerTabs} path={current} className="phone-only" />
    </div>
  )
}

export function CustomerShell({ path, signedIn, banner, guarded, children }: { path: string; signedIn: boolean; banner?: React.ReactNode; guarded: boolean; children: React.ReactNode }) {
  return (
    <div className={signedIn ? 'max-md:pb-20' : ''}>
      <a href="#main" className="skip">Skip to content</a>
      {banner}
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center gap-6 px-4 sm:px-6">
          <Link to="/" className="brand mr-auto" aria-label="Table booking, home page">Table booking</Link>
          {signedIn && !banner && <Tabs items={customerNav} path={path} />}
          {signedIn && <NoticeBell />}
        </div>
      </header>
      <main id="main" className="mx-auto min-h-dvh w-full max-w-[1360px] px-4 pt-6 sm:px-6 sm:pt-8">{children}</main>
      <Footer>Only you and the restaurant you book with can see your bookings.
        {guarded && <> Protected by reCAPTCHA. Google’s <a className="underline" href="https://policies.google.com/privacy">privacy policy</a> and <a className="underline" href="https://policies.google.com/terms">terms</a> apply.</>}
      </Footer>
    </div>
  )
}
