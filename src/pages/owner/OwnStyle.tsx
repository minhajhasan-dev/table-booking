import { useEffect, useState } from 'react'
import { FONT_IDS, type Custom, type Restaurant } from '../../../shared/restaurant'
import { toast } from '../../ui/bits'
import { guardLeaving } from '../../ui/router'
import { typefaces } from '../../ui/theme'
import { Preview } from './Editors'

const colours = [
  ['page', 'Page background'], ['panel', 'Booking panel'], ['button', 'Main button'], ['floor', 'Floor'],
] as const

/** An owner's own colours and typeface, laid over the chosen style. */
export function OwnStyle({ restaurant, save }: { restaurant: Restaurant; save: (custom: Custom) => Promise<unknown> }) {
  const [draft, setDraft] = useState<Custom>()
  const custom = draft ?? restaurant.custom ?? {}
  useEffect(() => { guardLeaving(!!draft); return () => guardLeaving(false) }, [!!draft])
  const set = (change: Custom) => {
    const next = { ...custom, ...change }
    for (const key of Object.keys(next) as (keyof Custom)[]) if (!next[key]) delete next[key]
    setDraft(next)
  }
  const apply = (next: Custom, done: string) => save(next).then(() => { setDraft(undefined); toast(done) })

  return (
    <section className="card mt-6 grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_360px]" aria-label="Make it your own">
      <div>
        <h2 className="brand mb-1">Make it your own</h2>
        <p className="mb-4">Change the colours and heading typeface of the style you picked. Text colours adjust so they stay readable, and page backgrounds are kept pale.</p>
        <ul className="list mb-4">
          {colours.map(([key, label]) => (
            <li key={key} className="flex min-h-14 items-center gap-3 py-2">
              <label className="flex flex-1 items-center gap-3 font-bold">
                <input type="color" className="h-11 w-14 shrink-0 cursor-pointer rounded border border-line bg-white p-1" value={custom[key] ?? '#ffffff'} onChange={(e) => set({ [key]: e.target.value })} />
                {label}
              </label>
              {custom[key]
                ? <button type="button" className="btn-quiet" onClick={() => set({ [key]: undefined })} aria-label={`Use the style’s ${label.toLowerCase()} colour`}>Reset</button>
                : <span className="text-[15px]">From the style</span>}
            </li>
          ))}
        </ul>
        <label className="mb-5 block max-w-64"><span className="legend">Heading typeface</span>
          <select className="field" value={custom.font ?? ''} onChange={(e) => set({ font: (e.target.value || undefined) as never })}>
            <option value="">From the style</option>{FONT_IDS.map((f) => <option key={f} value={f}>{typefaces[f].label}</option>)}</select></label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-go min-h-11! px-5" disabled={!draft} onClick={() => apply(custom, 'Your style is saved')}>Save my style</button>
          <button type="button" className="btn-quiet" disabled={!draft} onClick={() => setDraft(undefined)}>Discard</button>
          <button type="button" className="btn-quiet" disabled={!Object.keys(restaurant.custom ?? {}).length} onClick={() => apply({}, 'Back to the style as it comes')}>Remove all changes</button>
        </div>
      </div>
      <div>
        <p className="legend">Preview</p>
        <Preview look={restaurant.style} draft={{ ...restaurant, custom }} />
      </div>
    </section>
  )
}
