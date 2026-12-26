import { useEffect, useState } from 'react'
import { isActive } from '../../../shared/restaurant'
import { db } from '../../lib/firebase'
import { message, updateRestaurant } from '../../lib/store'
import { PageTitle, toast } from '../../ui/bits'
import { guardLeaving } from '../../ui/router'
import { Details, Hours, Look, problem, Rules, type Edit } from './Editors'
import { OwnStyle } from './OwnStyle'
import { RoomEditor } from './RoomEditor'
import type { OwnerData } from './types'

/** Edits a copy of the restaurant and saves it in one go. */
function useDraft({ rid, restaurant }: OwnerData, keys: (keyof OwnerData['restaurant'])[]) {
  const [changes, setChanges] = useState<Partial<OwnerData['restaurant']>>({})
  const [saving, setSaving] = useState(false)
  const draft = { ...restaurant, ...changes }
  const dirty = keys.some((k) => JSON.stringify(draft[k]) !== JSON.stringify(restaurant[k]))
  useEffect(() => { guardLeaving(dirty); return () => guardLeaving(false) }, [dirty])
  async function save(e: React.FormEvent) {
    e.preventDefault()
    const wrong = problem(draft)
    if (wrong) return toast(wrong)
    setSaving(true)
    try {
      await updateRestaurant(db, rid, Object.fromEntries(keys.map((k) => [k, k === 'name' ? draft.name.trim() : k === 'listed' ? !!draft.listed : draft[k]])))
      setChanges({})
      toast('Changes saved')
    } catch (e) {
      toast(message(e))
    } finally {
      setSaving(false)
    }
  }
  const bar = (
    <div className="savebar mt-6">
      <button className="btn-go min-h-11! w-44" disabled={!dirty || saving}>{saving ? 'Saving…' : 'Save changes'}</button>
      <button type="button" className="btn-quiet" disabled={!dirty} onClick={() => setChanges({})}>Discard</button>
      <span>{dirty ? 'You have unsaved changes.' : 'Everything is saved.'}</span>
    </div>
  )
  const edit: Edit = { draft, set: (c) => setChanges((old) => ({ ...old, ...c })) }
  return { edit, bar, save }
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="card mb-5 p-5 sm:p-6" aria-label={title}><h2 className="brand mb-4">{title}</h2>{children}</section>
)

export function RestaurantSettings(data: OwnerData) {
  const { edit, bar, save } = useDraft(data, ['name', 'about', 'address', 'city', 'phone', 'timezone', 'hour12', 'listed', 'hours', 'holidays', 'stay', 'maxParty', 'ahead'])
  return (
    <form onSubmit={save} className="max-w-[900px]">
      <PageTitle title="Restaurant" note="What guests see, when you’re open and how booking works." />
      <Section title="Details"><Details {...edit} /></Section>
      <Section title="Opening hours"><Hours {...edit} /></Section>
      <Section title="Booking rules"><Rules {...edit} /><p className="mt-3 text-[15px]">Bookings already made keep their time and length.</p></Section>
      {bar}
    </form>
  )
}

export function TableSettings(data: OwnerData) {
  const { edit, bar, save } = useDraft(data, ['tables', 'room'])
  const busy = new Set(data.view?.bookings.filter((b) => isActive(b.status) && new Date(b.end) > new Date()).map((b) => b.table))
  return (
    <form onSubmit={save} className="max-w-[900px]">
      <PageTitle title="Room" note="Set out your tables, areas and fixtures the way your room really is." />
      <section className="card p-4 sm:p-6"><RoomEditor {...edit} busy={busy} /></section>
      {bar}
    </form>
  )
}

export function StyleSettings({ rid, restaurant }: OwnerData) {
  return (
    <div className="max-w-[1100px]">
      <PageTitle title="Style" note="How your booking page looks to guests. Only you can change it, and it saves as soon as you pick." />
      <Look draft={restaurant} set={({ style }) => updateRestaurant(db, rid, { style }).then(() => toast('Style saved'), (e) => toast(message(e)))} />
      <OwnStyle restaurant={restaurant} save={(custom) => updateRestaurant(db, rid, { custom }).catch((e) => { toast(message(e)); throw e })} />
    </div>
  )
}
