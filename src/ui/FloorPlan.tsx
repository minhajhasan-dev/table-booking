import { useRef } from 'react'
import { defaultRoom, PLAN, starterPlan, tableList, type Restaurant, type Room, type Table } from '../../shared/restaurant'
import { drawnRooms, fixtureShape, floorPatterns, palettes, roomPath, tableShape, type State } from './planLooks'
import { readable, type Theme } from './theme'
import { useMedia } from './useLive'

/** What to show on one table. A new id plays the arrival animation when it matches `fresh`. */
export type Mark = { id: string; title: string; note: string; state: State }
/** One thing on the plan. Tables are numbered; areas and fixtures are counted from 0. */
export type Item = { type: 'table' | 'area' | 'fixture'; i: number }

/** Everything needed to draw a restaurant's own room in its own colours. */
export const planOf = (r: Pick<Restaurant, 'tables' | 'room' | 'custom' | 'style'>, theme: Theme = r.style) => {
  const floor = theme === 'app' ? undefined : r.custom?.floor
  return { style: theme, tables: tableList(r), room: r.room ?? (floor ? defaultRoom(r.style) : undefined), floor }
}

type Props = {
  style: Theme
  tables?: Table[]
  room?: Room
  /** The owner's own floor colour. */
  floor?: string
  marks?: Map<number, Mark>
  label: string
  fresh?: string
  /** Makes tables into buttons. Return nothing from `describe` to leave a table out. */
  pick?: { selected?: number; onPick: (table: Table) => void; describe: (table: Table) => string | undefined }
  /** For the room designer: everything can be chosen, dragged or moved with the arrow keys. */
  edit?: { selected?: Item; onSelect: (item: Item) => void; onMove: (item: Item, x: number, y: number) => void }
  /** Landscape at every size, with names only, for small or decorative plans. */
  compact?: boolean
}

const snap = (v: number) => Math.round(v / 5) * 5
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, snap(v)))
const nobody = new Map<number, Mark>()
const fixtureNames = { kitchen: 'Kitchen', bar: 'Bar', door: 'Door', window: 'Window', plant: 'Plant', stairs: 'Stairs' }
const same = (a: Item | undefined, b: Item) => a?.type === b.type && a.i === b.i

export function FloorPlan({ style, tables = starterPlan, room, floor, marks = nobody, label, fresh, pick, edit, compact }: Props) {
  const portrait = useMedia('(max-width: 640px)') && !compact
  const dragging = useRef<{ item: Item; dx: number; dy: number }>(undefined)
  const p = palettes[style]
  const floorFill = floor ?? p.floor
  const floorText = floor ? readable(floor) : p.label

  /** Where a plan position lands in the picture, which is turned on a phone. */
  const at = (x: number, y: number): [number, number] => (portrait ? [y, 800 - x] : [x, y])
  /** And back again. */
  const planPoint = (e: React.PointerEvent) => {
    const svg = (e.currentTarget as SVGElement).closest('svg') ?? (e.currentTarget as SVGSVGElement)
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse())
    return portrait ? { x: 800 - point.y, y: point.x } : { x: point.x, y: point.y }
  }
  function move(item: Item, x: number, y: number) {
    // Tables stay where guests can reach them; fixtures may sit on the walls.
    if (item.type === 'table') edit!.onMove(item, clamp(x, PLAN.minX, PLAN.maxX), clamp(y, PLAN.minY, PLAN.maxY))
    else edit!.onMove(item, clamp(x, 0, 800), clamp(y, 0, 420))
  }
  /** Props that make something on the plan selectable, draggable and movable by keyboard. */
  const handle = (item: Item, x: number, y: number, name: string) => edit && {
    role: 'button', tabIndex: 0, 'aria-label': name, 'aria-pressed': same(edit.selected, item), className: 'pickable',
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault()
      const from = planPoint(e)
      dragging.current = { item, dx: x - from.x, dy: y - from.y }
      edit.onSelect(item)
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return edit.onSelect(item) }
      const step = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key]
      if (!step) return
      e.preventDefault()
      edit.onSelect(item)
      // Arrow keys follow the screen, so on a phone they are turned like the picture.
      move(item, x + (portrait ? -step[1] : step[0]), y + (portrait ? step[0] : step[1]))
    },
  }
  const drop = () => { dragging.current = undefined }

  return (
    <svg viewBox={portrait ? '0 0 420 800' : '0 0 800 420'} role={pick || edit ? 'group' : 'img'} aria-label={label || undefined} aria-hidden={!label || undefined} data-style={style}
      className={`plan plan-${style} ${compact ? 'compact' : ''} ${edit ? 'editing' : ''} block h-auto w-full`}
      onPointerMove={edit && ((e) => { const d = dragging.current; if (d) { const to = planPoint(e); move(d.item, to.x + d.dx, to.y + d.dy) } })}
      onPointerUp={drop} onPointerLeave={drop}>
      <defs>{floorPatterns}</defs>
      <g className="room" transform={portrait ? 'translate(0 800) rotate(-90)' : undefined}>
        {!room && !floor && drawnRooms[style] ? drawnRooms[style] : (
          <path d={roomPath[(room ?? defaultRoom(style === 'app' ? 'garden' : style)).shape]} fill={floorFill} stroke={p.wall} strokeWidth={style === 'paper' ? 22 : style === 'app' ? 2 : 6} strokeLinejoin="round" />
        )}
      </g>
      {!room && !drawnRooms[style] && !floor && <g transform={`translate(${at(355, 210).join(' ')}) rotate(${portrait ? -90 : 0})`}>{fixtureShape(style, defaultRoom(style === 'app' ? 'garden' : style).fixtures[0])}</g>}

      {room?.areas.map((a, i) => {
        const [x, y] = at(a.x, a.y), [w, h] = portrait ? [a.h, a.w] : [a.w, a.h]
        const item: Item = { type: 'area', i }
        return (
          <g key={`a${i}`} {...handle(item, a.x, a.y, `Area ${a.name}`)}>
            <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={14} fill={floorText} fillOpacity={0.07} stroke={floorText} strokeOpacity={0.6} strokeDasharray="9 7" strokeWidth={2} />
            <text x={x} y={y - h / 2 + 24} className="plan-area" fill={floorText}>{a.name}</text>
            {edit && <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={14} className={same(edit.selected, item) ? 'ring on' : 'ring'} fill="none" stroke={p.ring} strokeWidth={4} />}
          </g>
        )
      })}

      {room?.fixtures.map((f, i) => {
        const [x, y] = at(f.x, f.y), [w, h] = portrait ? [f.h, f.w] : [f.w, f.h]
        const item: Item = { type: 'fixture', i }
        return (
          <g key={`f${i}`} {...handle(item, f.x, f.y, fixtureNames[f.kind])}>
            <g transform={`translate(${x} ${y})`}>{fixtureShape(style, { ...f, w, h })}</g>
            {(f.kind === 'kitchen' || f.kind === 'bar') && <text x={x} y={y + 7} fill="#fff" className="plan-kitchen" aria-hidden="true">{fixtureNames[f.kind]}</text>}
            {edit && <rect x={x - w / 2 - 6} y={y - h / 2 - 6} width={w + 12} height={h + 12} rx={8} className={same(edit.selected, item) ? 'ring on' : 'ring'} fill="none" stroke={p.ring} strokeWidth={4} />}
          </g>
        )
      })}
      {!room && style !== 'app' && !compact && <text x={portrait ? 210 : style === 'deck' ? 375 : 355} y={portrait ? 451 : 217} fill="#fff" className="plan-kitchen" aria-hidden="true">{style === 'pub' ? 'Bar' : 'Kitchen'}</text>}

      {tables.map((t) => {
        const mark = marks.get(t.no)
        const state = mark?.state ?? 'free'
        const [x, y] = at(t.x, t.y)
        const first = mark?.title.replace(/^The /, '').split(/\s+/)[0] ?? ''
        const title = first.length > 8 ? first.slice(0, 7) + '…' : first || t.label || String(t.no)
        const fill = p.text[state]
        const item: Item = { type: 'table', i: t.no }
        const action = pick?.describe(t)
        const selected = edit ? same(edit.selected, item) : pick?.selected === t.no
        const button = edit ? handle(item, t.x, t.y, `Table ${t.label || t.no}, ${t.seats} seats`) : action ? {
          role: 'button', tabIndex: 0, 'aria-label': action, 'aria-pressed': selected, className: 'pickable',
          onClick: () => pick!.onPick(t),
          onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick!.onPick(t) } },
        } : {}
        return (
          <g key={t.no} transform={`translate(${x} ${y})`}>
            <g {...button}>
              {(action || edit) && <circle r={62} fill="transparent" />}
              <g>
                {/* A new key restarts the arrival animation for each booking. */}
                <g key={mark?.id ?? 'free'} className={mark && mark.id === fresh ? 'arrive' : undefined}>
                  <g className="shape" transform={t.turn || portrait && t.shape ? `rotate(${(t.turn ?? 0) - (portrait && t.shape ? 90 : 0)})` : undefined}>{tableShape(style, t, state)}</g>
                  <text y={compact ? 9 : -1} className={title.length > 5 ? 'plan-name long' : 'plan-name'} fill={fill}>{title}</text>
                  {!compact && <text y={17} className="plan-note" fill={fill}>{mark?.note ?? `${t.seats} ${t.seats === 1 ? 'seat' : 'seats'}`}</text>}
                </g>
              </g>
              <circle className={selected ? 'ring on' : 'ring'} r={60} fill="none" stroke={p.ring} strokeWidth={4} />
            </g>
          </g>
        )
      })}
    </svg>
  )
}
