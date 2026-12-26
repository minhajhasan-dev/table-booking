import { Plus, RotateCcw, RotateCw, Trash2, Undo2 } from 'lucide-react'
import { useState } from 'react'
import {
  defaultRoom, FIXTURES, MAX_AREAS, MAX_FIXTURES, MAX_TABLES, PLAN, ROOM_SHAPES, SEATS, TABLE_SHAPES, tableList,
  type Area, type FixtureKind, type Restaurant, type Room,
} from '../../../shared/restaurant'
import { toast } from '../../ui/bits'
import { FloorPlan, planOf, type Item } from '../../ui/FloorPlan'
import type { Edit } from './Editors'

const shapeNames = { rect: 'Rectangle', l: 'L-shaped', round: 'Rounded', boat: 'Boat' }
const tableNames = { round: 'Round', square: 'Square', long: 'Long' }
const fixtureNames: Record<FixtureKind, string> = { kitchen: 'Kitchen', bar: 'Bar', door: 'Door', window: 'Window', plant: 'Plant', stairs: 'Stairs' }
const sizes: Record<FixtureKind, [number, number]> = { kitchen: [200, 70], bar: [180, 40], door: [50, 40], window: [110, 14], plant: [40, 40], stairs: [90, 60] }
const areaIdeas = ['Terrace', 'Bar', 'Garden', 'Window', 'Snug', 'Private room']

/** Finds the first spot on the plan that isn't near another table. */
function freeSpot(r: Restaurant) {
  const taken = tableList(r)
  for (let y = PLAN.minY + 30; y <= PLAN.maxY; y += 115)
    for (let x = PLAN.minX + 30; x <= PLAN.maxX; x += 100)
      if (!taken.some((t) => Math.abs(t.x - x) < 95 && Math.abs(t.y - y) < 95)) return { x, y }
  return { x: 400, y: PLAN.minY }
}

/** Set out the room: its shape, tables, areas and fixtures. */
export function RoomEditor({ draft, set, busy = new Set() }: Edit & { busy?: Set<number> }) {
  const [selected, setSelected] = useState<Item>()
  const [past, setPast] = useState<{ tables: Restaurant['tables']; room?: Room; group: string }[]>([])
  const tables = tableList(draft)
  const room = draft.room ?? defaultRoom(draft.style)

  /** Applies a change and remembers how to take it back. A drag or a run of nudges is one step. */
  function change(next: { tables?: Restaurant['tables']; room?: Room }, group = '') {
    setPast((p) => (group && p.at(-1)?.group === group ? p : [...p.slice(-49), { tables: draft.tables, room: draft.room, group }]))
    set(next)
  }
  function undo() {
    const last = past.at(-1)!
    setPast(past.slice(0, -1))
    set({ tables: last.tables, room: last.room })
    setSelected(undefined)
  }

  const table = selected?.type === 'table' ? draft.tables[selected.i] : undefined
  const fixture = selected?.type === 'fixture' ? room.fixtures[selected.i] : undefined
  const area = selected?.type === 'area' ? room.areas[selected.i] : undefined
  const editTable = (no: number, part: Partial<Restaurant['tables'][string]>, group?: string) => change({ tables: { ...draft.tables, [no]: { ...draft.tables[no], ...part } } }, group)
  const editList = <K extends 'areas' | 'fixtures'>(key: K, i: number, part: Partial<Room[K][number]>, group?: string) =>
    change({ room: { ...room, [key]: room[key].map((item, n) => (n === i ? { ...item, ...part } : item)) } }, group)

  function move({ type, i }: Item, x: number, y: number) {
    const group = `move ${type} ${i}`
    if (type === 'table') editTable(i, { x, y }, group)
    else editList(type === 'area' ? 'areas' : 'fixtures', i, { x, y }, group)
  }
  function addTable() {
    const no = Array.from({ length: MAX_TABLES }, (_, i) => i + 1).find((n) => !draft.tables[n])!
    change({ tables: { ...draft.tables, [no]: { seats: 2, ...freeSpot(draft) } } })
    setSelected({ type: 'table', i: no })
  }
  function addArea() {
    const name = areaIdeas.find((n) => !room.areas.some((a) => a.name === n)) ?? `Area ${room.areas.length + 1}`
    change({ room: { ...room, areas: [...room.areas, { name, x: 200, y: 105, w: 340, h: 170 }] } })
    setSelected({ type: 'area', i: room.areas.length })
  }
  function addFixture(kind: FixtureKind) {
    const [w, h] = sizes[kind]
    change({ room: { ...room, fixtures: [...room.fixtures, { kind, x: 400, y: 210, w, h }] } })
    setSelected({ type: 'fixture', i: room.fixtures.length })
  }
  function remove() {
    const { type, i } = selected!
    if (type === 'table') {
      if (busy.has(i)) return toast('This table has bookings coming up. Move or cancel them first.')
      if (tables.length === 1) return toast('Keep at least one table.')
      const next = { ...draft.tables }
      delete next[i]
      change({ tables: next })
    } else {
      const key = type === 'area' ? 'areas' : 'fixtures'
      change({ room: { ...room, [key]: room[key].filter((_, n) => n !== i) } })
    }
    setSelected(undefined)
  }
  /** Buttons rather than drag handles, so resizing works the same by touch and keyboard. */
  const size = (item: Area | Room['fixtures'][number], key: 'areas' | 'fixtures', i: number) =>
    ([['w', 'Width'], ['h', 'Height']] as const).map(([side, label]) => (
      <div key={side} role="group" aria-label={label}>
        <span className="legend">{label}</span>
        <div className="flex gap-1">
          <button type="button" className="btn-icon" aria-label={`Less ${label.toLowerCase()}`} onClick={() => editList(key, i, { [side]: Math.max(14, item[side] - 20) })}>−</button>
          <button type="button" className="btn-icon" aria-label={`More ${label.toLowerCase()}`} onClick={() => editList(key, i, { [side]: Math.min(side === 'w' ? 760 : 400, item[side] + 20) })}>+</button>
        </div>
      </div>
    ))

  return (
    <>
      <p className="mb-3">Drag anything to move it, or select it and use the arrow keys. {tables.length} tables, {tables.reduce((n, t) => n + t.seats, 0)} seats.</p>
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <label className="w-40"><span className="legend">Room shape</span>
          <select className="field" value={room.shape} onChange={(e) => change({ room: { ...room, shape: e.target.value as Room['shape'] } })}>
            {ROOM_SHAPES.map((s) => <option key={s} value={s}>{shapeNames[s]}</option>)}</select></label>
        <button type="button" className="btn-solid" disabled={tables.length >= MAX_TABLES} onClick={addTable}><Plus size={18} aria-hidden="true" />Add table</button>
        <button type="button" className="btn-quiet" disabled={room.areas.length >= MAX_AREAS} onClick={addArea}><Plus size={18} aria-hidden="true" />Add area</button>
        <select className="field w-44!" aria-label="Add a fixture" value="" disabled={room.fixtures.length >= MAX_FIXTURES} onChange={(e) => addFixture(e.target.value as FixtureKind)}>
          <option value="" disabled>Add a fixture…</option>
          {FIXTURES.map((k) => <option key={k} value={k}>{fixtureNames[k]}</option>)}</select>
        <button type="button" className="btn-quiet ml-auto" disabled={!past.length} onClick={undo}><Undo2 size={18} aria-hidden="true" />Undo</button>
        <button type="button" className="btn-quiet" disabled={!draft.room} onClick={() => { change({ room: undefined }); setSelected(undefined) }}>Reset room</button>
      </div>
      <div className="mx-auto max-w-[860px]">
        <FloorPlan {...planOf(draft)} room={room} label="Your room. Select something to change it." edit={{ selected, onSelect: setSelected, onMove: move }} />
      </div>
      {/* A minimum height, so choosing something doesn't move what is below. */}
      <div className="mt-4 flex min-h-20 flex-wrap items-end gap-3">
        {table && selected ? (
          <>
            <label className="w-24"><span className="legend">Label</span><input className="field" value={table.label ?? ''} maxLength={4} placeholder={String(selected.i)} onChange={(e) => editTable(selected.i, { label: e.target.value }, `label ${selected.i}`)} /></label>
            <label className="w-24"><span className="legend">Seats</span><select className="field" value={table.seats} onChange={(e) => editTable(selected.i, { seats: Number(e.target.value) })}>{SEATS.map((n) => <option key={n}>{n}</option>)}</select></label>
            <label className="w-36"><span className="legend">Shape</span><select className="field" value={table.shape ?? ''} onChange={(e) => editTable(selected.i, { shape: (e.target.value || undefined) as never })}>
              <option value="">As the style</option>{TABLE_SHAPES.map((s) => <option key={s} value={s}>{tableNames[s]}</option>)}</select></label>
            <div className="flex gap-1">
              <button type="button" className="btn-icon" aria-label="Turn left" onClick={() => editTable(selected.i, { turn: ((table.turn ?? 0) + 345) % 360 }, `turn ${selected.i}`)}><RotateCcw size={18} aria-hidden="true" /></button>
              <button type="button" className="btn-icon" aria-label="Turn right" onClick={() => editTable(selected.i, { turn: ((table.turn ?? 0) + 15) % 360 }, `turn ${selected.i}`)}><RotateCw size={18} aria-hidden="true" /></button>
            </div>
          </>
        ) : area && selected ? (
          <>
            <label className="w-48"><span className="legend">Area name</span><input className="field" value={area.name} maxLength={20} onChange={(e) => editList('areas', selected.i, { name: e.target.value }, `name ${selected.i}`)} /></label>
            {size(area, 'areas', selected.i)}
          </>
        ) : fixture && selected ? (
          <>
            <p className="self-center font-bold">{fixtureNames[fixture.kind]}</p>
            {size(fixture, 'fixtures', selected.i)}
          </>
        ) : <p className="self-center">Select a table, area or fixture to change it.</p>}
        {(table || area || fixture) && <button type="button" className="btn-quiet" onClick={remove}><Trash2 size={18} aria-hidden="true" />Remove</button>}
      </div>
    </>
  )
}
