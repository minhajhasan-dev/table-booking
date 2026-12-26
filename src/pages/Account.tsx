import { LogOut } from 'lucide-react'
import { useState } from 'react'
import type { Role } from '../../shared/restaurant'
import { eraseAccount, leave, type Person } from '../lib/firebase'
import { message } from '../lib/store'
import { Dialog, PageTitle, toast } from '../ui/bits'
import { mayLeave, navigate } from '../ui/router'

export const signOut = () => { if (mayLeave()) leave().then(() => navigate('/'), (e) => toast(message(e))) }

export function Account({ person, role, onErasing }: { person: Person; role: Role; onErasing: (on: boolean) => void }) {
  const [asking, setAsking] = useState(false)
  async function erase(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const password = String(new FormData(e.currentTarget).get('password') ?? '') || undefined
    try {
      if (await eraseAccount(() => onErasing(true), password)) {
        navigate('/')
        toast('Your account and bookings are deleted')
      }
    } catch (e) {
      toast(message(e))
    } finally {
      onErasing(false)
      setAsking(false)
    }
  }
  return (
    <div className="max-w-[760px]">
      <PageTitle title="Account" />
      <section className="card mb-5 p-5 sm:p-7">
        <p className="brand break-words">{person.name}</p>
        <p className="break-words">{person.email}</p>
        <p className="mb-5">{role === 'owner' ? 'Restaurant owner account' : 'Customer account'}</p>
        <button className="btn-quiet" onClick={signOut}><LogOut size={18} aria-hidden="true" />Sign out</button>
      </section>
      <section className="card p-5 sm:p-7">
        <h2 className="brand mb-2">Delete account</h2>
        <p className="mb-4 max-w-[65ch]">We keep your name, email, {role === 'owner' ? 'restaurant and its bookings' : 'and bookings'} so the app works, and nothing else. Deleting removes them for good.</p>
        <button className="btn-quiet" onClick={() => setAsking(true)}>Delete everything</button>
        <Dialog open={asking} onClose={() => setAsking(false)} label="Delete everything">
          <form onSubmit={erase}>
            <p className="brand mb-2">Delete your account and everything in it?</p>
            <p className="mb-5">This can’t be undone. {person.password ? 'Type your password to confirm.' : 'Google will ask you to confirm it’s you.'}</p>
            {person.password && <label className="mb-5 block"><span className="legend">Password</span><input className="field" type="password" name="password" required autoComplete="current-password" /></label>}
            <div className="flex flex-wrap gap-2">
              <button className="btn-solid">Delete everything</button>
              <button type="button" className="btn-quiet" onClick={() => setAsking(false)}>Go back</button>
            </div>
          </form>
        </Dialog>
      </section>
    </div>
  )
}
