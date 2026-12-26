// The shape of a restaurant and its bookings. firestore.rules checks the same things.
export const STYLE_IDS = ['deck', 'garden', 'paper', 'paris', 'trattoria', 'taverna', 'pub', 'diner'] as const
export type StyleId = (typeof STYLE_IDS)[number]
export type Role = 'customer' | 'owner'
export const TABLE_SHAPES = ['round', 'square', 'long'] as const
export type TableShape = (typeof TABLE_SHAPES)[number]
/** Without a shape, a table is drawn the way the restaurant's style draws it. */
export type Table = { no: number; seats: number; x: number; y: number; label?: string; shape?: TableShape; turn?: number }

export const ROOM_SHAPES = ['rect', 'l', 'round', 'boat'] as const
export const FIXTURES = ['kitchen', 'bar', 'door', 'window', 'plant', 'stairs'] as const
export type FixtureKind = (typeof FIXTURES)[number]
/** Positions are a centre and a size on the 800 by 420 floor plan. */
export type Box = { x: number; y: number; w: number; h: number }
export type Fixture = Box & { kind: FixtureKind }
export type Area = Box & { name: string }
export type Room = { shape: (typeof ROOM_SHAPES)[number]; areas: Area[]; fixtures: Fixture[] }
export const MAX_AREAS = 6
export const MAX_FIXTURES = 30

export const FONT_IDS = ['sofia', 'gabarito', 'yeseva', 'limelight', 'bodoni', 'marcellus', 'alfa', 'pacifico'] as const
export type FontId = (typeof FONT_IDS)[number]
/** An owner's own colours and heading typeface, laid over one of the styles. */
export type Custom = { page?: string; panel?: string; button?: string; floor?: string; font?: FontId }
/** When a day opens and when the last booking starts, in minutes after midnight. */
export type Hours = [first: number, last: number]
/** The restaurant's difference from UTC, in minutes, from a moment onwards. */
export type ClockChange = { from: number; offset: number }

export type Restaurant = {
  name: string
  about: string
  address: string
  city: string
  phone: string
  timezone: string
  hour12: boolean
  style: StyleId
  custom?: Custom
  /** Missing until the owner changes the room, so the style's own room shows. */
  room?: Room
  /** Shown to customers on Explore. Otherwise only people with the link find it. */
  listed?: boolean
  /** Keyed by weekday, '1' is Monday. A missing day is closed. */
  hours: Record<string, Hours>
  /** Closed dates, as days since 1970. */
  holidays: number[]
  /** Kept with the data so the database can check opening hours through clock changes. */
  clocks: ClockChange[]
  stay: number // minutes a table is held
  maxParty: number
  ahead: number // how many days ahead guests can book
  tables: Record<string, Omit<Table, 'no'>> // keyed by table number
}

export const SLOT_MINUTES = 30
export const STAYS = [60, 90, 120, 150, 180]
export const AHEAD = [7, 14, 30, 60]
export const SEATS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
export const MAX_PARTY = 12
export const MAX_TABLES = 20
/** Where a table's centre may sit on the 800 by 420 floor plan. */
export const PLAN = { minX: 60, maxX: 740, minY: 60, maxY: 360 }

export const timezones = [
  'Europe/London', 'Europe/Dublin', 'Europe/Lisbon', 'Europe/Madrid', 'Europe/Paris', 'Europe/Berlin', 'Europe/Rome', 'Europe/Athens',
  'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Toronto', 'America/Vancouver',
  'Australia/Sydney', 'Australia/Melbourne', 'Australia/Brisbane', 'Australia/Perth', 'Pacific/Auckland',
]

const places: [no: number, seats: number, x: number, y: number][] = [
  [1, 2, 150, 95], [2, 4, 285, 95], [3, 4, 420, 95], [4, 2, 555, 95], [5, 4, 665, 210],
  [6, 2, 555, 325], [7, 6, 420, 325], [8, 4, 285, 325], [9, 2, 150, 325], [10, 2, 100, 210],
]
/** The room a new restaurant starts with. */
const starterTables = (): Restaurant['tables'] => Object.fromEntries(places.map(([no, seats, x, y]) => [no, { seats, x, y }]))

export const tableList = (r: Pick<Restaurant, 'tables'>): Table[] =>
  Object.entries(r.tables).map(([no, t]) => ({ no: Number(no), ...t })).sort((a, b) => a.no - b.no)
/** The starting room as a list, used by the landing page. */
export const starterPlan = tableList({ tables: starterTables() })
export const tableName = (r: Pick<Restaurant, 'tables'> | undefined, no: number) => r?.tables[no]?.label || String(no)

/** The room a style starts from once an owner begins changing it. */
export const defaultRoom = (style: StyleId): Room =>
  ({ shape: style === 'deck' ? 'boat' : 'rect', areas: [], fixtures: [{ kind: 'kitchen', x: 355, y: 210, w: 270, h: 80 }] })

const inside = (b: Box, x: number, y: number) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2
/** The name of the area a table stands in, if any. */
export const areaOf = (r: Pick<Restaurant, 'room' | 'tables'> | undefined, no: number) => {
  const t = r?.tables[no]
  return t && r?.room?.areas.find((a) => inside(a, t.x, t.y))?.name
}

const everyDay = (first: number, last: number) => Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => [d, [first, last] as Hours]))

export const blankRestaurant = (): Restaurant => ({
  name: '', about: '', address: '', city: '', phone: '', timezone: 'Europe/London', hour12: true, style: 'deck', listed: false,
  hours: everyDay(17 * 60, 21 * 60), holidays: [], clocks: [], stay: 90, maxParty: 6, ahead: 14, tables: starterTables(),
})

export type Status = 'booked' | 'seated' | 'done' | 'no_show' | 'cancelled'
export const isActive = (s: Status) => s === 'booked' || s === 'seated'

/** 'restaurant' is the owner; 'guest' is the person who made the booking. */
export type Side = 'guest' | 'restaurant'
/** The latest thing one side should tell the other about. */
type News = { at: number; by: Side; kind: 'new' | 'changed' | 'cancelled' }

export type Booking = {
  id: string
  name: string
  party: number
  table: number
  start: string // ISO, UTC
  end: string
  slots: number // half-hours held
  /** The restaurant's date as days since 1970. Only on bookings guests made. */
  day?: number
  status: Status
  guest: string // the account that made it
  phone: string
  note: string
  news?: News
  /** The guest cleared it from their own list. */
  hidden?: boolean
}
