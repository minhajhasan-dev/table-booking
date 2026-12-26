import { db } from '../../lib/firebase'
import { message, watchListed, type Listed } from '../../lib/store'
import { Loading, PageTitle } from '../../ui/bits'
import { FloorPlan, planOf } from '../../ui/FloorPlan'
import { Link } from '../../ui/router'
import { ownLook } from '../../ui/theme'
import { useLive } from '../../ui/useLive'

/** Every restaurant that asked to be listed, each dressed as its owner chose. */
export function Explore() {
  const { value: all, error } = useLive<Listed[]>((ok, fail) => watchListed(db, ok, fail), [])
  return (
    <>
      <PageTitle title="Explore" note="Restaurants taking bookings here. If you have a booking link or QR code, open that instead." />
      {error ? <p role="alert" className="notice">{message(error)}</p>
        : !all ? <Loading text="Finding restaurants…" />
        : !all.length ? <p className="card p-6 text-lg">No restaurants are listed yet. Ask your restaurant for its booking link.</p>
        : (
          <ul className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {all.map((r) => (
              <li key={r.id}>
                <Link to={`/r/${r.id}`} data-style={r.style} data-custom={ownLook(r.custom).parts} className="flex h-full flex-col gap-3 rounded-xl border border-black/10 p-5" style={{ ...ownLook(r.custom).vars, background: 'var(--ground)', color: 'var(--ink)', fontFamily: 'var(--body)' }}>
                  <span className="brand break-words">{r.name}</span>
                  <FloorPlan {...planOf(r)} label="" compact />
                  <span className="flex-1 break-words">{r.about}{r.city && <span className="mt-1 block font-bold">{r.city}</span>}</span>
                  <span className="block py-3 text-center font-bold" style={{ background: 'var(--go)', color: 'var(--go-ink)', borderRadius: 'var(--radius)' }}>Book a table</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </>
  )
}
