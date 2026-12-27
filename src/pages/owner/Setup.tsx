import { useEffect, useState } from 'react'
import { blankRestaurant, timezones } from '../../../shared/restaurant'
import { db } from '../../lib/firebase'
import { message, saveRestaurant } from '../../lib/store'
import { toast } from '../../ui/bits'
import { guardLeaving, navigate } from '../../ui/router'
import { Details, Hours, Look, problem, Rules, type Edit } from './Editors'
import { RoomEditor } from './RoomEditor'

const steps = [
  { title: 'Your restaurant', note: 'Guests see these on your booking page. Only the name is required.' },
  { title: 'Opening hours', note: 'You can change any of this later.' },
  { title: 'Your room', note: 'We’ve laid out ten tables. Move them, add areas and fixtures, or leave it for later.' },
  { title: 'Pick a style', note: 'This is how your booking page will look. You can change its colours later.' },
]

function start() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  return { ...blankRestaurant(), timezone: timezones.includes(zone) ? zone : 'Europe/London', hour12: !zone.startsWith('Europe/') || zone === 'Europe/London' }
}

export function Setup({ rid }: { rid: string }) {
  const [draft, setDraft] = useState(start)
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const edit: Edit = { draft, set: (c) => setDraft((d) => ({ ...d, ...c })) }
  const last = step === steps.length - 1
  useEffect(() => { guardLeaving(!!draft.name.trim()); return () => guardLeaving(false) }, [!!draft.name.trim()])

  async function next(e: React.FormEvent) {
    e.preventDefault()
    const wrong = step === 0 ? (draft.name.trim() ? undefined : 'Give your restaurant a name.') : problem(draft)
    if (wrong) return toast(wrong)
    if (!last) { setStep(step + 1); return scrollTo(0, 0) }
    setSaving(true)
    try {
      await saveRestaurant(db, rid, draft)
      toast('Your restaurant is ready. Share your booking link to get your first guest.')
      navigate('/dashboard/share', true)
    } catch (e) {
      toast(message(e))
      setSaving(false)
    }
  }
  return (
    <form onSubmit={next} className={`mx-auto ${last ? 'max-w-[1100px]' : 'max-w-[860px]'}`}>
      <ol className="mb-6 flex gap-2" aria-label="Setup progress">
        {steps.map((s, i) => (
          <li key={s.title} className="flex-1" aria-current={i === step ? 'step' : undefined}>
            <span className={`block h-1.5 rounded-full ${i <= step ? 'bg-ink' : 'bg-line'}`} />
            <span className={`mt-1 block text-[15px] max-sm:sr-only ${i === step ? 'font-bold' : ''}`}>{s.title}</span>
          </li>
        ))}
      </ol>
      <h1 className="display mb-1">{steps[step].title}</h1>
      <p className="mb-6">{steps[step].note}</p>
      <section className={last ? '' : 'card p-5 sm:p-7'}>
        {step === 0 && <Details {...edit} />}
        {step === 1 && <><Hours {...edit} /><h2 className="brand mt-8 mb-4">Booking rules</h2><Rules {...edit} /></>}
        {step === 2 && <RoomEditor {...edit} />}
        {step === 3 && <Look {...edit} />}
      </section>
      <div className="savebar mt-6 max-md:bottom-0!">
        <button type="button" className={`btn-quiet ${step ? '' : 'invisible'}`} onClick={() => setStep(step - 1)}>Back</button>
        <button className="btn-go ml-auto min-h-11! px-6" disabled={saving}>{saving ? 'Creating…' : last ? 'Create restaurant' : 'Continue'}</button>
      </div>
    </form>
  )
}
