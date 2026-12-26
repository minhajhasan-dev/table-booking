import { useState } from 'react'
import { starterPlan as tables, type Table } from '../../shared/restaurant'
import { FloorPlan, type Mark } from '../ui/FloorPlan'
import type { LandingStyle } from '../ui/theme'

// A booking to play with: nothing is saved or sent, so it needs no account.
const names = ['Alex', 'Nina', 'Oscar', 'Ruth', 'Hugo', 'Ava', 'Ben', 'Clara', 'Noah', 'Isla']
const start = () => new Map<number, Mark>([
  [3, { id: 'Tom', title: 'Tom', note: 'Booked', state: 'booked' }],
  [8, { id: 'Lucas', title: 'Lucas', note: 'Seated', state: 'seated' }],
])

/** Free, then booked, then seated, then free again. */
export function TryIt({ style }: { style: LandingStyle }) {
  const [marks, setMarks] = useState(start)
  const [news, setNews] = useState('')
  const [fresh, setFresh] = useState<string>()

  function tap({ no }: Table) {
    const next = new Map(marks)
    const mark = marks.get(no)
    if (!mark) {
      const name = names.find((n) => ![...marks.values()].some((m) => m.title === n))!
      next.set(no, { id: name, title: name, note: 'Booked', state: 'booked' })
      setFresh(name)
      setNews(`New booking: ${name}, table ${no}`)
    } else if (mark.state === 'booked') {
      next.set(no, { ...mark, note: 'Seated', state: 'seated' })
      setNews(`${mark.title} is seated at table ${no}`)
    } else {
      next.delete(no)
      setNews(`${mark.title} has left. Table ${no} is free.`)
    }
    setMarks(next)
  }

  // Each name starts with the words shown on the table, so voice control can match them.
  const describe = ({ no, seats }: Table) => {
    const mark = marks.get(no)
    if (!mark) return `${no}, ${seats} seats: book this table`
    return `${mark.title} ${mark.note}, table ${no}: ${mark.state === 'booked' ? 'seat them' : 'free the table'}`
  }

  return (
    <section id="try" className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:py-24">
      <h2 className="display mb-4">Try it here</h2>
      <p className="max-w-[60ch] text-lg">Tap an empty table to book it, as a guest would. Tap it again to seat them, as you would. A third tap frees it. No account, and nothing is saved.</p>
      <div className="my-4 flex min-h-13 max-w-[900px] flex-wrap items-center justify-between gap-2">
        <p role="status" className="font-bold">{news || `${marks.size} of ${tables.length} tables taken`}</p>
        {news && <button className="btn-quiet" onClick={() => { setMarks(start()); setNews(''); setFresh(undefined) }}>Start again</button>}
      </div>
      <div className="mx-auto max-w-[420px] sm:mx-0 sm:max-w-[900px]">
        <FloorPlan style={style} marks={marks} fresh={fresh} label="Floor plan you can try" pick={{ onPick: tap, describe }} />
      </div>
    </section>
  )
}
