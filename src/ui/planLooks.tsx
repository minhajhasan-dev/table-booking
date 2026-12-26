import type { Fixture, Table, TableShape } from '../../shared/restaurant'
import type { Theme } from './theme'

export type State = 'free' | 'booked' | 'seated'

type Palette = {
  /** Table fills and the text drawn on them, by state. */
  fill: Record<State, string>
  text: Record<State, string>
  line: string // table edges
  chair: string
  ring: string // selection
  floor: string
  wall: string
  solid: string // kitchen and bar
  label: string // text on the floor
}

export const palettes: Record<Theme, Palette> = {
  app: { fill: { free: '#fff', booked: '#f5ad1b', seated: '#0d3444' }, text: { free: '#0d3444', booked: '#0d3444', seated: '#fff' }, line: '#0d3444', chair: '#0d3444', ring: '#b36b00', floor: '#f6f8fa', wall: '#c3ccd6', solid: '#48586a', label: '#48586a' },
  deck: { fill: { free: '#fff', booked: '#f5ad1b', seated: '#0d3444' }, text: { free: '#0d3444', booked: '#0d3444', seated: '#fff' }, line: '#0d3444', chair: '#0d3444', ring: '#b36b00', floor: '#e9f2f1', wall: '#0d3444', solid: '#0d3444', label: '#0d3444' },
  garden: { fill: { free: '#fff', booked: '#ff8b3d', seated: '#1d5438' }, text: { free: '#163d2a', booked: '#163d2a', seated: '#fff' }, line: '#163d2a', chair: '#163d2a', ring: '#1d5438', floor: '#a9cb78', wall: '#163d2a', solid: '#163d2a', label: '#163d2a' },
  paper: { fill: { free: '#fff', booked: '#fff', seated: '#fff' }, text: { free: '#4a1019', booked: '#c2272d', seated: '#2a7145' }, line: '#858b94', chair: '#858b94', ring: '#4a1019', floor: '#fff', wall: 'url(#check)', solid: '#7a1826', label: '#4a1019' },
  paris: { fill: { free: '#fbfaf7', booked: '#d6b25e', seated: '#123d31' }, text: { free: '#10352a', booked: '#10241d', seated: '#fff' }, line: '#9a7b2f', chair: '#10352a', ring: '#9a7b2f', floor: 'url(#mosaic)', wall: '#123d31', solid: '#123d31', label: '#10352a' },
  trattoria: { fill: { free: '#fdf4df', booked: '#b8301a', seated: '#33481a' }, text: { free: '#2c3512', booked: '#fff', seated: '#fff' }, line: '#6b3d1f', chair: '#6b3d1f', ring: '#33481a', floor: 'url(#terracotta)', wall: '#8a4a28', solid: '#33481a', label: '#2b1608' },
  taverna: { fill: { free: '#fff', booked: '#ffd447', seated: '#0b4f9c' }, text: { free: '#0b3d7a', booked: '#0b2f5e', seated: '#fff' }, line: '#0b4f9c', chair: '#0b4f9c', ring: '#0b4f9c', floor: 'url(#flagstone)', wall: '#0b4f9c', solid: '#0b4f9c', label: '#0b3d7a' },
  pub: { fill: { free: '#f5ecdc', booked: '#e0a83a', seated: '#4a1420' }, text: { free: '#2f190d', booked: '#2b140b', seated: '#fff' }, line: '#2f190d', chair: '#4a1420', ring: '#e0a83a', floor: 'url(#boards)', wall: '#2f190d', solid: '#3a1c0c', label: '#fff' },
  diner: { fill: { free: '#fff', booked: '#b81a30', seated: '#0f5f63' }, text: { free: '#0f3d40', booked: '#fff', seated: '#fff' }, line: '#8fa6aa', chair: '#b81a30', ring: '#0f5f63', floor: 'url(#chequer)', wall: '#0f5f63', solid: '#0f5f63', label: '#0f3d40' },
}

/** Floor patterns, drawn once per plan. */
export const floorPatterns = (
  <>
    <pattern id="check" width={24} height={24} patternUnits="userSpaceOnUse">
      <path fill="#fff" d="M0 0h24v24H0z" /><path fill="#c2272d" fillOpacity={0.45} d="M0 0h12v24H0z" /><path fill="#c2272d" fillOpacity={0.45} d="M0 0h24v12H0z" />
    </pattern>
    <pattern id="mosaic" width={20} height={20} patternUnits="userSpaceOnUse">
      <path fill="#f1ede2" d="M0 0h20v20H0z" /><path fill="#2f6b56" fillOpacity={0.5} d="M10 6l4 4-4 4-4-4z" />
    </pattern>
    <pattern id="terracotta" width={44} height={44} patternUnits="userSpaceOnUse">
      <path fill="#dc9a6c" d="M0 0h44v44H0z" /><path stroke="#f0d3b4" strokeWidth={2.5} fill="none" d="M0 0h44v44" />
    </pattern>
    <pattern id="flagstone" width={90} height={70} patternUnits="userSpaceOnUse">
      <path fill="#f7f9fc" d="M0 0h90v70H0z" /><path stroke="#c3d4ea" strokeWidth={2} fill="none" d="M0 22l28-6 20 18 42-12M28 16l6-16M48 34l-8 36M0 58l40-4M48 34l26 28 16-4" />
    </pattern>
    <pattern id="boards" width={160} height={36} patternUnits="userSpaceOnUse">
      <path fill="#7a4d2c" d="M0 0h160v36H0z" /><path stroke="#54321a" strokeWidth={2} fill="none" d="M0 1h160M0 19h160M56 1v18M124 19v17" />
    </pattern>
    <pattern id="chequer" width={56} height={56} patternUnits="userSpaceOnUse">
      <path fill="#fff" d="M0 0h56v56H0z" /><path fill="#1f3a3c" fillOpacity={0.2} d="M0 0h28v28H0zM28 28h28v28H28z" />
    </pattern>
    <filter id="wax" x="-20%" y="-20%" width="140%" height="140%">
      <feTurbulence baseFrequency={0.5} numOctaves={2} /><feDisplacementMap in="SourceGraphic" scale={3} />
    </filter>
  </>
)

const around = (n: number, draw: (angle: number) => React.ReactNode) => Array.from({ length: n }, (_, i) => draw((i * 360) / n))

/* The first three styles draw a table their own way for 2, 4 and 6 seats. */
const signature: Partial<Record<Theme, (seats: number, state: State) => React.ReactNode>> = {
  deck: (seats, state) => {
    const side = seats / 2
    return (
      <>
        {Array.from({ length: side }, (_, i) => {
          const x = (i - (side - 1) / 2) * 27 - 9
          return <g key={i} fill="#0d3444"><rect x={x} y={-43} width={18} height={9} rx={2} /><rect x={x} y={34} width={18} height={9} rx={2} /></g>
        })}
        <rect x={-44} y={-30} width={88} height={60} rx={3} stroke="#0d3444" strokeWidth={2} fill={palettes.deck.fill[state]} />
      </>
    )
  },
  garden: (seats, state) => {
    const fill = palettes.garden.fill[state]
    return (
      <>
        <circle r={35} fill={fill} stroke="#163d2a" strokeWidth={5} />
        {around(seats, (a) => <ellipse key={a} cy={-30} rx={seats > 4 ? 17 : seats > 2 ? 22 : 27} ry={25} transform={`rotate(${a})`} fill={fill} stroke="#163d2a" strokeWidth={2.5} />)}
        <circle r={35} fill={fill} />
      </>
    )
  },
  paper: (seats, state) => {
    const colour = { free: '#858b94', booked: '#c2272d', seated: '#2a7145' }[state]
    return (
      <>
        <circle r={46} fill="#fff" />
        {state === 'free'
          ? <circle r={42} fill="none" stroke={colour} strokeWidth={1.5} />
          : <path className="crayon" pathLength={1} strokeDasharray={1} filter="url(#wax)" fill="none" stroke={colour} strokeWidth={4} strokeLinecap="round"
              d="M-30-32C-8-52 38-46 46-10C53 26 22 47-8 44C-42 40-55 6-42-20C-28-47 24-52 43-20C56 8 38 40 4 46" />}
        {around(seats, (a) => <path key={a} d="M-6-57q6-5 12 0" transform={`rotate(${a})`} fill="none" stroke={colour} strokeWidth={3} strokeLinecap="round" />)}
      </>
    )
  },
}
signature.app = signature.deck

/** The shape each newer style uses when the owner hasn't chosen one. */
const usual: Partial<Record<Theme, TableShape>> = { paris: 'round', trattoria: 'long', taverna: 'square', pub: 'round', diner: 'square' }

/** Any shape with any number of seats, one mark per seat, in the style's colours. */
function generic(theme: Theme, shape: TableShape, seats: number, state: State) {
  const p = palettes[theme]
  const chair = (x: number, y: number, turn: number, key: number) =>
    <rect key={key} x={-9} y={-5} width={18} height={10} rx={4} fill={p.chair} transform={`translate(${x} ${y}) rotate(${turn})`} />
  const top = { fill: p.fill[state], stroke: theme === 'paper' ? p.text[state] : p.line, strokeWidth: state === 'free' ? 2 : 3 }
  if (shape === 'round') {
    const r = seats <= 2 ? 30 : seats <= 4 ? 36 : seats <= 8 ? 44 : 52
    return <>{Array.from({ length: seats }, (_, i) => { const a = (i / seats) * 2 * Math.PI - Math.PI / 2; return chair(Math.cos(a) * (r + 9), Math.sin(a) * (r + 9), (a * 180) / Math.PI + 90, i) })}<circle r={r} {...top} /></>
  }
  // Seats go along the long sides first; a square table shares them between all four.
  const sides = shape === 'square' ? 4 : 2
  const per = Array.from({ length: sides }, (_, s) => Math.floor(seats / sides) + (s < seats % sides ? 1 : 0))
  const most = Math.max(...per)
  const w = shape === 'square' ? Math.max(64, most * 24 + 8) : Math.max(88, most * 24 + 12)
  const h = shape === 'square' ? w : 54
  const order = [0, 2, 1, 3] // top, bottom, right, left
  return (
    <>
      {per.flatMap((n, s) => Array.from({ length: n }, (_, i) => {
        const along = (i - (n - 1) / 2) * 24, side = order[s]
        const [x, y] = side === 0 ? [along, -h / 2 - 8] : side === 2 ? [along, h / 2 + 8] : side === 1 ? [w / 2 + 8, along] : [-w / 2 - 8, along]
        return chair(x, y, side === 1 || side === 3 ? 90 : 0, s * 20 + i)
      }))}
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={theme === 'diner' || theme === 'trattoria' ? 14 : 4} {...top} />
    </>
  )
}

export function tableShape(theme: Theme, t: Pick<Table, 'seats' | 'shape'>, state: State) {
  const own = !t.shape && [2, 4, 6].includes(t.seats) ? signature[theme] : undefined
  return own ? own(t.seats, state) : generic(theme, t.shape ?? usual[theme] ?? (t.seats > 6 ? 'long' : 'square'), t.seats, state)
}

/** A fixture, centred on the origin. Its name, where it has one, is drawn separately so it never turns. */
export function fixtureShape(theme: Theme, f: Fixture) {
  const p = palettes[theme]
  const { w, h } = f
  const x = -w / 2, y = -h / 2
  switch (f.kind) {
    case 'kitchen': return <rect x={x} y={y} width={w} height={h} rx={Math.min(w, h) / 2} fill={p.solid} />
    case 'bar': return <><rect x={x} y={y} width={w} height={h} rx={6} fill={p.solid} /><rect x={x + 6} y={y + 6} width={Math.max(0, w - 12)} height={Math.max(0, h - 12)} rx={4} fill="none" stroke="#e0b44c" strokeWidth={2} /></>
    case 'door': return <><rect x={x} y={y} width={w} height={h} fill="#fff" stroke={p.solid} strokeWidth={2} /><path d={`M${x} ${y + h}A${w} ${h} 0 0 1 ${x + w} ${y}`} fill="none" stroke={p.solid} strokeWidth={2} strokeDasharray="5 4" /></>
    case 'window': return <><rect x={x} y={y} width={w} height={h} fill="#cfe8f5" stroke={p.solid} strokeWidth={2} /><path d={w >= h ? `M${x} 0h${w}` : `M0 ${y}v${h}`} stroke={p.solid} strokeWidth={2} /></>
    case 'plant': return <g fill="#3f7d45" stroke="#24512c">{around(6, (a) => <ellipse key={a} cy={-h / 4} rx={w / 5} ry={h / 4} transform={`rotate(${a})`} />)}<circle r={Math.min(w, h) / 8} fill="#24512c" /></g>
    case 'stairs': return <><rect x={x} y={y} width={w} height={h} fill="#fff" stroke={p.solid} strokeWidth={2} />{Array.from({ length: 5 }, (_, i) => <path key={i} d={w >= h ? `M${x + (w * (i + 1)) / 6} ${y}v${h}` : `M${x} ${y + (h * (i + 1)) / 6}h${w}`} stroke={p.solid} strokeWidth={2} />)}</>
  }
}

export const roomPath: Record<'rect' | 'l' | 'round' | 'boat', string> = {
  rect: 'M28 14H772Q786 14 786 28V392Q786 406 772 406H28Q14 406 14 392V28Q14 14 28 14Z',
  l: 'M14 14H786V250H540V406H14Z',
  round: 'M205 14H595C700 14 786 102 786 210S700 406 595 406H205C100 406 14 318 14 210S100 14 205 14Z',
  boat: 'M70 25H570C690 32 755 120 785 210C755 300 690 388 570 395H70Q30 395 30 350V70Q30 25 70 25Z',
}

/* The rooms the first three styles start with, as first drawn. */
export const drawnRooms: Partial<Record<Theme, React.ReactNode>> = {
  app: <rect x={12} y={12} width={776} height={396} rx={16} fill="#f6f8fa" stroke="#c3ccd6" strokeWidth={2} />,
  deck: (
    <>
      <path d={roomPath.boat} fill="#e9f2f1" stroke="#0d3444" strokeWidth={5} />
      <path d="M72 36H568C680 43 742 126 771 210C742 294 680 377 568 384H72Q41 384 41 348V72Q41 36 72 36Z" fill="none" stroke="#0d3444" />
      <rect x={215} y={170} width={285} height={80} rx={40} fill="#0d3444" />
      <circle cx={255} cy={210} r={25} fill="#f5ad1b" />
    </>
  ),
  garden: (
    <>
      <rect x={12} y={12} width={776} height={396} rx={34} fill="#a9cb78" stroke="#163d2a" strokeWidth={5} />
      <rect x={225} y={172} width={260} height={76} rx={38} fill="#163d2a" />
    </>
  ),
  paper: (
    <>
      <rect width={800} height={420} fill="url(#check)" />
      <rect x={24} y={24} width={752} height={372} fill="#fff" />
      <rect x={225} y={172} width={260} height={76} fill="#7a1826" />
    </>
  ),
}
