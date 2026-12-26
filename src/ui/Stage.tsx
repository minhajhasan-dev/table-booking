import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { LandingStyle } from './theme'
import type { Room, RoomGuest } from './room3d/room'

const calm = matchMedia('(prefers-reduced-motion: reduce)')
const saving = () => !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData

type Props = {
  style: LandingStyle
  guests: Map<number, RoomGuest>
  /** How far through the story the page is. */
  progress: () => number
  label: string
  /** The flat plan, for devices that can't draw 3D smoothly and for people saving data. */
  fallback: React.ReactNode
  playing: boolean
  onPlaying: (playing: boolean) => void
}

/** The 3D room. It fades in as soon as it is ready, without moving anything around it. */
export function Stage({ style, guests, progress, label, fallback, playing, onPlaying }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const room = useRef<Room>(undefined)
  const [view, setView] = useState<'loading' | '3d' | 'flat'>(() => (saving() ? 'flat' : 'loading'))
  const latest = useRef({ style, guests })
  latest.current = { style, guests }

  useEffect(() => {
    if (saving()) return
    let gone = false
    const close = () => { room.current?.dispose(); room.current = undefined }
    const flatten = () => { close(); setView('flat') }
    const scrolled = () => room.current?.scroll(progress())
    async function open() {
      const { openRoom } = await import('./room3d/room')
      await new Promise((ok) => setTimeout(ok)) // reading the code and starting 3D are separate pieces of work
      if (gone) return
      room.current = openRoom(host.current!, calm.matches, () => setView('3d'), flatten)
      room.current.scroll(progress())
      room.current.show(latest.current.style, latest.current.guests)
      addEventListener('scroll', scrolled, { passive: true })
    }
    open().catch(() => { if (!gone) flatten() })
    return () => { gone = true; removeEventListener('scroll', scrolled); close() }
  }, [progress])

  const key = [...guests].map(([no, g]) => no + g.name + g.state).join()
  useEffect(() => room.current?.show(style, guests), [style, key])
  useEffect(() => room.current?.play(playing), [playing, view])

  return (
    <div className="room3d">
      <div role="img" aria-label={label}>
        {view === 'flat' ? fallback : <div ref={host} className={`canvas ${view === '3d' ? 'on' : ''}`} />}
      </div>
      {view !== 'loading' && !calm.matches && (
        <button className="btn-icon motion" onClick={() => onPlaying(!playing)} aria-label={playing ? 'Pause movement' : 'Play movement'}>
          {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
        </button>
      )}
    </div>
  )
}
