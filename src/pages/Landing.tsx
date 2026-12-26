import { useCallback, useEffect, useRef, useState } from 'react'
import { starterPlan as tables } from '../../shared/restaurant'
import { Footer, Toasts } from '../ui/bits'
import { FloorPlan, type Mark } from '../ui/FloorPlan'
import { Link } from '../ui/router'
import { Stage } from '../ui/Stage'
import { landingStyles, setTheme, styles, type LandingStyle } from '../ui/theme'
import { TryIt } from './TryIt'

// One evening, told in scenes. Each scene is the whole room at that moment.
type Guest = [table: number, name: string, state: 'booked' | 'seated']
const scenes: { time: string; hour: number; room: Guest[]; news?: string }[] = [
  { time: '5:00 pm', hour: 17, room: [[1, 'Sofia', 'booked'], [3, 'Tom', 'booked'], [6, 'Priya', 'booked']] },
  { time: '5:30 pm', hour: 17.5, room: [[1, 'Sofia', 'booked'], [3, 'Tom', 'booked'], [6, 'Priya', 'booked'], [5, 'Emma', 'booked']], news: 'New booking: Emma, table 5' },
  { time: '7:00 pm', hour: 19, room: [[1, 'Sofia', 'booked'], [3, 'Tom', 'booked'], [6, 'Priya', 'booked'], [5, 'Emma', 'booked'], [8, 'Lucas', 'booked'], [7, 'Leo', 'booked'], [2, 'Grant', 'booked'], [10, 'Mia', 'booked']], news: 'New booking: Mia, table 10' },
  { time: '7:30 pm', hour: 19.5, room: [[1, 'Sofia', 'seated'], [3, 'Tom', 'seated'], [5, 'Emma', 'seated'], [8, 'Lucas', 'seated'], [7, 'Leo', 'booked'], [2, 'Grant', 'seated'], [10, 'Mia', 'booked']], news: 'Priya didn’t arrive. Table 6 is free.' },
  { time: '9:00 pm', hour: 21, room: [[3, 'Tom', 'seated'], [5, 'Emma', 'seated'], [8, 'Lucas', 'seated'], [7, 'Leo', 'seated'], [2, 'Grant', 'seated'], [10, 'Mia', 'seated']] },
]
const steps = [
  { title: 'A guest books', text: 'Emma picks a time, a party size and the table she likes. Table 5 is hers before she puts her phone away.' },
  { title: 'The room fills up', text: 'Every booking lands on the plan by itself. If two guests reach for the same table, the first one gets it and the other is offered what’s left.' },
  { title: 'Guests arrive', text: 'In your dashboard, tap a table to seat a party or move it. Mark a no-show and the table can be booked again at once.' },
  { title: 'Make it yours', text: 'The same system in your own style. Set up your own tables and hours, pick one of eight looks or make your own, and share your booking link.' },
]
const still = matchMedia('(prefers-reduced-motion: reduce)')

export function Landing() {
  const style: LandingStyle = 'deck'
  const [scene, setScene] = useState(0)
  const [arrived, setArrived] = useState(still.matches ? 99 : 2) // the room is never shown empty
  const [preview, setPreview] = useState<LandingStyle>()
  const [playing, setPlaying] = useState(true)
  const story = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.title = 'Table booking with a live floor plan'
    void setTheme('deck')
    // The scene is whichever part of the story is crossing the reading line.
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setScene(Number((e.target as HTMLElement).dataset.scene)) }),
      { rootMargin: '-62% 0px -37% 0px' },
    )
    story.current!.querySelectorAll('[data-scene]').forEach((el) => seen.observe(el))
    return () => seen.disconnect()
  }, [])

  // How far through the story the page is, as a fraction between scenes. The 3D camera follows it.
  const progress = useCallback(() => {
    const line = innerHeight * (innerWidth < 1024 ? 0.74 : 0.55) // on a phone the room covers the top half
    const middles = [...story.current!.querySelectorAll('[data-scene]')].map((el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2 - line })
    middles[0] = Math.max(middles[0], -scrollY) // the story starts at the top of the page, however tall the screen
    const next = middles.findIndex((m) => m > 0)
    if (next < 0) return middles.length - 1
    return next === 0 ? 0 : next - 1 + -middles[next - 1] / (middles[next] - middles[next - 1])
  }, [])

  // Bookings arrive one after another, on load and whenever a scene brings several.
  const target = scenes[scene].room
  useEffect(() => {
    if (arrived >= target.length) { if (arrived !== target.length) setArrived(target.length); return }
    const t = setTimeout(() => setArrived(arrived + 1), arrived === 2 ? 1300 : 420)
    return () => clearTimeout(t)
  }, [arrived, target])

  // The last scene redraws the room in each style in turn.
  useEffect(() => {
    if (scene !== 4) return setPreview(undefined)
    if (still.matches || !playing) return
    let i = 0
    const t = setInterval(() => setPreview(landingStyles[++i % landingStyles.length]), 2200)
    return () => clearInterval(t)
  }, [scene, playing])

  const shown = preview ?? style
  const { time, hour, news } = scenes[scene]
  const room = target.slice(0, arrived)
  const marks = new Map<number, Mark>(room.map(([no, name, state]) => [no, { id: name, title: name, note: state === 'seated' ? 'Seated' : 'Booked', state }]))

  return (
    <div className="landing">
      <a href="#main" className="skip">Skip to content</a>
      <header className="mx-auto flex max-w-[1360px] items-center gap-2 px-4 py-3 sm:gap-6 sm:px-6">
        <p className="brand top-name mr-auto min-w-0 truncate">Second Tide</p>
        <Link to="/signin" className="btn-quiet shrink-0">Sign in</Link>
      </header>

      <main id="main">
        <div className={`sky ${scene > 2 ? 'dark' : ''}`} data-look={shown}>
          <div ref={story} className="story mx-auto max-w-[1360px] px-4 sm:px-6">
            <section className="opening py-6 lg:py-0" data-scene={0}>
              <h1 className="hero mb-5">Your tables, filling up live</h1>
              <p className="mb-7 max-w-[34ch] text-xl">Online table booking for restaurants and cafés. Guests book on their phones and your floor plan updates at once.</p>
              <div className="flex flex-wrap items-center gap-3">
                <a href="#try" className="btn-go px-6">Try a booking</a>
                <Link to="/signup/owner" className="btn-line px-6">Join as an owner</Link>
              </div>
              <p className="mt-4">Booking a table? <Link to="/signup/customer" className="inline-block py-2 font-bold underline">Join as a customer</Link></p>
              <p className="max-w-[40ch]">A concept project. Second Tide is a made-up restaurant.</p>
            </section>

            <div className="stage">
              <div className="relative z-1 mb-2 flex min-h-13 items-center gap-3">
                <Clock hour={hour} />
                <p className="brand w-28 whitespace-nowrap">{time}</p>
                <p key={scene} className="min-w-0 flex-1 text-right leading-tight max-sm:text-[15px]">{news ?? (scene === 4 ? `Style: ${styles[shown].label}` : `${room.length} of ${tables.length} tables taken`)}</p>
              </div>
              <Stage style={shown} progress={progress} playing={playing} onPlaying={setPlaying} guests={new Map(room.map(([no, name, state]) => [no, { name, state }]))}
                label={`A restaurant at ${time}. ${target.length} of ${tables.length} tables taken.`}
                fallback={<FloorPlan style={shown} marks={marks} fresh={room.at(-1)?.[1]} label="" compact />} />
            </div>

            <ol className="steps">
              {steps.map((s, i) => (
                <li key={s.title} className="step" data-scene={i + 1}>
                  <p className="mb-2 text-lg font-bold">{scenes[i + 1].time}</p>
                  <h2 className="hero mb-4 text-[clamp(40px,5vw,72px)]!">{s.title}</h2>
                  <p className="max-w-[40ch] text-xl">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <TryIt style={style} />

        <section className="guest rounded-none! py-16! lg:py-24!">
          <div className="mx-auto grid max-w-[1360px] gap-14 sm:px-2 lg:grid-cols-2 lg:gap-20">
            <Side art={<Tablet style={style} />} title="For owners" to="/signup/owner" action="Join as an owner" points={['The whole evening on one screen', 'Seat, move or close a booking in a few taps', 'Two guests can never get the same table', 'Your own tables, hours, closed days and style']} />
            <Side art={<Phone />} title="For customers" to="/signup/customer" action="Join as a customer" points={['Choose your own table on the plan', 'Watch your booking update live', 'Change or cancel without a phone call']} />
          </div>
        </section>

        <section className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:py-24">
          <h2 className="display mb-4">Want one for your place?</h2>
          <p className="max-w-[60ch] text-lg">I’m Minhajul, a developer who builds websites and booking tools for restaurants and cafés. This is a concept, made to show what yours could do.</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href="https://minhajhasan.com" className="btn-go px-6">Talk to me about yours</a>
            <Link to="/signup/owner" className="btn-line px-6">Join as an owner</Link>
          </div>
          <p className="mt-10 max-w-[68ch]">Built with React, TypeScript and Firestore, so changes reach every screen without a refresh.</p>
        </section>
      </main>
      <Footer />
      <Toasts />
    </div>
  )
}

// Two solid objects that lift off the page as they scroll into view.
const Phone = () => (
  <div className="prop phone" aria-hidden="true"><div className="slab">
    <p className="brand">See you Friday, Emma</p>
    <p className="mt-2">Friday at 7:30 pm</p>
    <p>Table 5, 2 guests</p>
    <p className="tag tag-seated mt-4 self-start">Booked</p>
  </div></div>
)
const evening = new Map<number, Mark>(scenes[3].room.map(([no, name, state]) => [no, { id: name, title: name, note: '', state }]))
const Tablet = ({ style }: { style: LandingStyle }) => (
  <div className="prop tablet" aria-hidden="true"><div className="slab"><FloorPlan style={style} marks={evening} label="" compact /></div></div>
)

const Side = ({ art, title, points, to, action }: { art: React.ReactNode; title: string; points: string[]; to: string; action: string }) => (
  <div>
    {art}
    <h2 className="display mb-5">{title}</h2>
    <ul className="mb-7">{points.map((p) => <li key={p} className="border-t border-current/40 py-3 text-lg">{p}</li>)}</ul>
    <Link to={to} className="btn-line inline-flex px-6">{action}</Link>
  </div>
)

const Clock = ({ hour }: { hour: number }) => (
  <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
    <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeWidth="3" />
    <path className="hand" d="M24 24V13" stroke="currentColor" strokeWidth="4" strokeLinecap="round" style={{ transform: `rotate(${hour * 30}deg)` }} />
    <path className="hand" d="M24 24V8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ transform: `rotate(${hour * 360}deg)` }} />
  </svg>
)
