import { X } from 'lucide-react'
import { useState } from 'react'
import { AHEAD, MAX_PARTY, STAYS, STYLE_IDS, timezones, type Restaurant, type StyleId } from '../../../shared/restaurant'
import { dayDate, dayNumber, today } from '../../../shared/time'
import { city, fmtDate } from '../../lib/format'
import { FloorPlan, planOf } from '../../ui/FloorPlan'
import { ownLook, styles } from '../../ui/theme'

// The same editors serve first-time setup and later changes.
export type Edit = { draft: Restaurant; set: (change: Partial<Restaurant>) => void }

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const halfHours = Array.from({ length: 36 }, (_, i) => 360 + i * 30) // 6 am to 11:30 pm
const clockText = (m: number, hour12: boolean) => {
  const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0')
  return hour12 ? `${h % 12 || 12}:${mm} ${h < 12 ? 'am' : 'pm'}` : `${String(h).padStart(2, '0')}:${mm}`
}

/** What is wrong with a draft, in words, or nothing. */
export function problem(r: Restaurant) {
  if (!r.name.trim()) return 'Give your restaurant a name.'
  if (!Object.keys(r.hours).length) return 'Open on at least one day.'
  if (Object.values(r.hours).some(([first, last]) => first > last)) return 'On each open day, the last booking must be after the first.'
}

export function Details({ draft, set }: Edit) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="sm:col-span-2"><span className="legend">Restaurant name</span>
        <input className="field" value={draft.name} maxLength={40} required onChange={(e) => set({ name: e.target.value })} /></label>
      <label className="sm:col-span-2"><span className="legend">A line about it</span>
        <input className="field" value={draft.about} maxLength={200} placeholder="Wood-fired food and natural wine" onChange={(e) => set({ about: e.target.value })} /></label>
      <label><span className="legend">Street address</span><input className="field" value={draft.address} maxLength={120} autoComplete="street-address" onChange={(e) => set({ address: e.target.value })} /></label>
      <label><span className="legend">Town or city</span><input className="field" value={draft.city} maxLength={60} autoComplete="address-level2" onChange={(e) => set({ city: e.target.value })} /></label>
      <label><span className="legend">Phone for guests</span><input className="field" type="tel" value={draft.phone} maxLength={24} autoComplete="tel" onChange={(e) => set({ phone: e.target.value })} /></label>
      <label><span className="legend">Local time</span>
        <select className="field" value={draft.timezone} onChange={(e) => set({ timezone: e.target.value })}>{timezones.map((t) => <option key={t} value={t}>{city(t)}</option>)}</select></label>
      <label><span className="legend">Clock</span>
        <select className="field" value={String(draft.hour12)} onChange={(e) => set({ hour12: e.target.value === 'true' })}><option value="true">7:30 pm</option><option value="false">19:30</option></select></label>
      <label className="flex min-h-11 items-start gap-3 sm:col-span-2">
        <input type="checkbox" className="check mt-0.5 shrink-0" checked={!!draft.listed} onChange={(e) => set({ listed: e.target.checked })} />
        <span><span className="font-bold">Show on Explore</span><span className="block text-[15px]">Any signed-in customer can find this restaurant, with its address and phone. Off means only people with your link.</span></span>
      </label>
    </div>
  )
}

export function Hours({ draft, set }: Edit) {
  const [adding, setAdding] = useState('')
  const change = (day: number, value?: [number, number]) => {
    const hours = { ...draft.hours }
    if (value) hours[day] = value
    else delete hours[day]
    set({ hours })
  }
  const upcoming = draft.holidays.filter((d) => d >= dayNumber(today(draft))).sort((a, b) => a - b)
  return (
    <>
      <p className="mb-3">The first and last time a guest can book on each day.</p>
      <ul className="list mb-6">
        {days.map((name, i) => {
          const h = draft.hours[i + 1]
          return (
            <li key={name} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
              <label className="flex min-h-11 w-36 items-center gap-2 font-bold">
                <input type="checkbox" className="check" checked={!!h} onChange={(e) => change(i + 1, e.target.checked ? [1020, 1260] : undefined)} />{name}
              </label>
              {h ? (
                <div className="flex items-center gap-2">
                  <select className="field w-32!" aria-label={`${name}, first booking`} value={h[0]} onChange={(e) => change(i + 1, [Number(e.target.value), h[1]])}>
                    {halfHours.map((m) => <option key={m} value={m}>{clockText(m, draft.hour12)}</option>)}</select>
                  <span>to</span>
                  <select className="field w-32!" aria-label={`${name}, last booking`} value={h[1]} onChange={(e) => change(i + 1, [h[0], Number(e.target.value)])}>
                    {halfHours.map((m) => <option key={m} value={m}>{clockText(m, draft.hour12)}</option>)}</select>
                </div>
              ) : <span>Closed</span>}
            </li>
          )
        })}
      </ul>
      <h3 className="legend">Closed dates, such as holidays</h3>
      <div className="flex gap-2">
        <input className="field max-w-52" type="date" aria-label="Date to close" min={today(draft)} value={adding} onChange={(e) => setAdding(e.target.value)} />
        <button type="button" className="btn-quiet" disabled={!adding}
          onClick={() => { set({ holidays: [...new Set([...upcoming, dayNumber(adding)])].slice(0, 100) }); setAdding('') }}>Add date</button>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {upcoming.map((d) => (
          <li key={d}><button type="button" className="btn-quiet" onClick={() => set({ holidays: upcoming.filter((x) => x !== d) })} aria-label={`Open again on ${fmtDate(dayDate(d))}`}>
            {fmtDate(dayDate(d))}<X size={16} aria-hidden="true" /></button></li>
        ))}
      </ul>
    </>
  )
}

export function Rules({ draft, set }: Edit) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <label><span className="legend">Each table is held for</span>
        <select className="field" value={draft.stay} onChange={(e) => set({ stay: Number(e.target.value) })}>{STAYS.map((m) => <option key={m} value={m}>{m / 60} {m === 60 ? 'hour' : 'hours'}</option>)}</select></label>
      <label><span className="legend">Largest party online</span>
        <select className="field" value={draft.maxParty} onChange={(e) => set({ maxParty: Number(e.target.value) })}>{Array.from({ length: MAX_PARTY - 1 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{n} guests</option>)}</select></label>
      <label><span className="legend">Guests can book up to</span>
        <select className="field" value={draft.ahead} onChange={(e) => set({ ahead: Number(e.target.value) })}>{AHEAD.map((n) => <option key={n} value={n}>{n} days ahead</option>)}</select></label>
    </div>
  )
}

/** A small picture of the guests' page in one look. It uses that look's own colours and type. */
export function Preview({ look, draft }: { look: StyleId; draft: Restaurant }) {
  const own = ownLook(draft.custom)
  return (
    <span data-style={look} data-custom={own.parts} className="block overflow-hidden rounded-lg border border-black/15 p-3" style={{ ...own.vars, background: 'var(--ground)', color: 'var(--ink)', fontFamily: 'var(--body)' }} aria-hidden="true">
      <span className="brand block truncate">{draft.name || 'Your restaurant'}</span>
      <FloorPlan {...planOf(draft, look)} label="" compact />
      <span className="mt-2 block py-2 text-center font-bold" style={{ background: 'var(--go)', color: 'var(--go-ink)', borderRadius: 'var(--radius)' }}>Book a table</span>
    </span>
  )
}

export function Look({ draft, set }: Edit) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {STYLE_IDS.map((id) => (
        <label key={id} className={`card cursor-pointer p-3 has-focus-visible:outline-3 ${draft.style === id ? 'ring-3 ring-ink' : ''}`}>
          <input type="radio" name="style" className="sr-only" checked={draft.style === id} onChange={() => set({ style: id })} />
          <Preview look={id} draft={{ ...draft, custom: undefined }} />
          <span className="mt-3 block font-bold">{styles[id].label}{draft.style === id && ', in use'}</span>
          <span className="block text-[15px]">{styles[id].note}</span>
        </label>
      ))}
    </div>
  )
}
