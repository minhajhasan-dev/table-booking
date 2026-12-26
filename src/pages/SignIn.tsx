import { useState } from 'react'
import type { Role } from '../../shared/restaurant'
import { resetPassword, signIn, signInWithGoogle, signUp } from '../lib/firebase'
import { message } from '../lib/store'
import { GoogleMark, toast } from '../ui/bits'
import { Link } from '../ui/router'

export type Mode = 'signup' | 'signin'

const pitch: Record<Role, { title: string; text: string }> = {
  customer: { title: 'Book a table', text: 'Choose your own table, follow your booking live and change it whenever you need to. The restaurant sees your name, never your email.' },
  owner: { title: 'Run your restaurant', text: 'Set up your hours, tables and style, share your booking link and watch the floor plan fill up.' },
}

export function SignIn({ role, invited, mode, onMode }: { role: Role; invited: boolean; mode: Mode; onMode: (m: Mode) => void }) {
  const [busy, setBusy] = useState(false)
  const run = async (work: Promise<unknown>, done?: string) => {
    setBusy(true)
    try { await work; if (done) toast(done) } catch (e) { toast(message(e)) } finally { setBusy(false) }
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const [name, email, password] = ['name', 'email', 'password'].map((k) => String(f.get(k) ?? ''))
    void run(mode === 'signup' ? signUp(name, email.trim(), password) : signIn(email.trim(), password))
  }
  function reset(e: React.MouseEvent<HTMLButtonElement>) {
    const email = e.currentTarget.form!.elements.namedItem('email') as HTMLInputElement
    if (!email.value.trim() || !email.validity.valid) { email.focus(); return toast('Type your email address first, then choose reset.') }
    void run(resetPassword(email.value.trim()), 'If that email has an account, a reset link is on its way.')
  }
  return (
    <section className="guest mx-auto max-w-[460px] p-6! sm:mt-4 sm:p-8!">
      {!invited && (
        <nav aria-label="Join as" className="mb-6 grid grid-cols-2 gap-2">
          {(['customer', 'owner'] as Role[]).map((r) => (
            <Link key={r} to={`/${mode}/${r}`} aria-current={r === role ? 'page' : undefined} className="side">{r === 'customer' ? 'Customer' : 'Owner'}</Link>
          ))}
        </nav>
      )}
      {/* Everything that can swap is laid out in the same spot, so the card never changes size. */}
      <div className="grid">
        {(['customer', 'owner'] as Role[]).map((r) => {
          const Title = r === role ? 'h1' : 'p'
          return (
            <div key={r} className={`col-start-1 row-start-1 ${r === role ? '' : 'invisible'}`} aria-hidden={r !== role}>
              <Title className="display mb-2">{pitch[r].title}</Title>
              <p>{pitch[r].text}</p>
            </div>
          )
        })}
      </div>
      <button className="btn-google mt-6" disabled={busy} onClick={() => run(signInWithGoogle())}><GoogleMark />Continue with Google</button>
      <p className="my-4 flex items-center gap-3 before:h-px before:flex-1 before:bg-current/50 after:h-px after:flex-1 after:bg-current/50">or use your email</p>
      <div className="grid">
        {(['signup', 'signin'] as Mode[]).map((m) => (
          <form key={m} onSubmit={submit} inert={m !== mode} className={`col-start-1 row-start-1 flex flex-col gap-3 ${m === mode ? '' : 'invisible'}`} aria-label={m === 'signup' ? 'Create an account' : 'Sign in'}>
            {m === 'signup' && <label><span className="legend mb-1!">Name</span><input className="field" name="name" required maxLength={40} autoComplete="name" /></label>}
            <label><span className="legend mb-1!">Email</span><input className="field" name="email" type="email" required autoComplete="email" /></label>
            <label><span className="legend mb-1!">{m === 'signup' ? 'Password, at least 8 characters' : 'Password'}</span>
              <input className="field" name="password" type="password" required minLength={m === 'signup' ? 8 : undefined} autoComplete={m === 'signup' ? 'new-password' : 'current-password'} /></label>
            <button className="btn-go mt-2 w-full" disabled={busy}>{m === 'signup' ? 'Create account' : 'Sign in'}</button>
            {m === 'signin' && <button type="button" className="min-h-11 underline" disabled={busy} onClick={reset}>Reset your password</button>}
          </form>
        ))}
      </div>
      <button className="mt-2 min-h-11 w-full underline" onClick={() => onMode(mode === 'signup' ? 'signin' : 'signup')}>
        {mode === 'signup' ? 'Already have an account? Sign in' : 'New here? Create an account'}
      </button>
    </section>
  )
}
