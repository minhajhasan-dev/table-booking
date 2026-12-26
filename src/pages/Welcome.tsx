import { CalendarCheck, Store } from 'lucide-react'
import { useState } from 'react'
import type { Role } from '../../shared/restaurant'
import { db } from '../lib/firebase'
import { chooseRole, message } from '../lib/store'
import { toast } from '../ui/bits'

const choices = [
  { role: 'customer' as Role, icon: CalendarCheck, title: 'I want to book tables', text: 'Find a table, pick your seat and manage your bookings.' },
  { role: 'owner' as Role, icon: Store, title: 'I run a restaurant', text: 'Set up your restaurant and manage its floor plan and bookings.' },
]

/** Asked once, of someone who signed in without saying which they are. */
export function Welcome({ uid }: { uid: string }) {
  const [busy, setBusy] = useState(false)
  return (
    <div className="mx-auto max-w-[760px] py-6">
      <h1 className="display mb-2">How will you use this account?</h1>
      <p className="mb-6">This can’t be changed later. To do both, use two accounts.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {choices.map(({ role, icon: Icon, title, text }) => (
          <button key={role} className="card p-6 text-left" disabled={busy}
            onClick={() => { setBusy(true); chooseRole(db, uid, role).catch((e) => { toast(message(e)); setBusy(false) }) }}>
            <Icon size={28} aria-hidden="true" />
            <span className="brand mt-3 block">{title}</span>
            <span className="mt-1 block">{text}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
