import { SLOT_MINUTES, type ClockChange, type Restaurant } from './restaurant'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const HALF_HOUR = SLOT_MINUTES * MINUTE

/** A calendar date as days since 1970, which is how closed dates are stored. */
export const dayNumber = (date: string) => Math.round(Date.parse(date) / DAY)
export const dayDate = (n: number) => new Date(n * DAY).toISOString().slice(0, 10)

const formats = new Map<string, Intl.DateTimeFormat>()
/** A zone's difference from UTC at a moment, in minutes. */
function offsetAt(zone: string, ms: number) {
  let f = formats.get(zone)
  if (!f) formats.set(zone, f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }))
  const x: Record<string, number> = {}
  for (const part of f.formatToParts(ms)) x[part.type] = Number(part.value)
  return Math.round((Date.UTC(x.year, x.month - 1, x.day, x.hour, x.minute, x.second) - ms) / MINUTE)
}

/**
 * The moment a clock in the zone reads this. `wall` is that reading taken as if it were UTC.
 * `hint` is the offset to try first, which settles times that happen twice when the clocks go back.
 */
function fromWall(zone: string, wall: number, hint: number) {
  const first = wall - hint * MINUTE, a = offsetAt(zone, first)
  if (a === hint) return first
  const second = first - (a - hint) * MINUTE, b = offsetAt(zone, second)
  // A time skipped when the clocks go forward lands just after the change.
  return a === b ? second : wall - Math.min(a, b) * MINUTE
}

export const today = (r: Pick<Restaurant, 'timezone'>, now = new Date()) =>
  new Date(now.getTime() + offsetAt(r.timezone, now.getTime()) * MINUTE).toISOString().slice(0, 10)
export const addDays = (date: string, n: number) => dayDate(dayNumber(date) + n)
/** The dates guests can book, in the restaurant's own timezone. */
export const bookableDates = (r: Pick<Restaurant, 'timezone' | 'ahead'>, now = new Date()) =>
  Array.from({ length: r.ahead }, (_, i) => addDays(today(r, now), i))

export const dayOf = (r: Pick<Restaurant, 'timezone'>, at: Date) => dayNumber(today(r, at))

/** Every booking time on a date, as UTC instants. Empty when the restaurant is closed. */
export function slotStarts(date: string, r: Restaurant): Date[] {
  const midnight = Date.parse(date)
  const hours = r.hours[new Date(midnight).getUTCDay() || 7] // '1' is Monday
  if (!hours || r.holidays.includes(dayNumber(date))) return []
  const noon = offsetAt(r.timezone, midnight + DAY / 2)
  const out: Date[] = []
  for (let m = hours[0]; m <= hours[1]; m += SLOT_MINUTES) out.push(new Date(fromWall(r.timezone, midnight + m * MINUTE, noon)))
  return out
}

export const slotsPerStay = (r: Pick<Restaurant, 'stay'>) => r.stay / SLOT_MINUTES
export const blockStarts = (start: Date, slots: number) => Array.from({ length: slots }, (_, i) => new Date(start.getTime() + i * HALF_HOUR))
export const blockKey = (table: number, block: Date) => `${table}_${block.getTime() / HALF_HOUR}`
/** Every record a booking holds. */
export const blockKeys = (table: number, start: Date, slots: number) => blockStarts(start, slots).map((b) => blockKey(table, b))
export const endOf = (start: Date, slots: number) => new Date(start.getTime() + slots * HALF_HOUR)

/** The next few clock changes, which covers more than a year of bookings. */
export function clockChanges(timezone: string, now = new Date()): ClockChange[] {
  const offset = (t: number) => offsetAt(timezone, t)
  const list: ClockChange[] = [{ from: 0, offset: offset(now.getTime() - DAY) }]
  let t = now.getTime() - DAY
  for (let day = 0; day < 1100 && list.length < 5; day++, t += DAY) {
    if (offset(t + DAY) === offset(t)) continue
    let [low, high] = [t, t + DAY]
    while (high - low > MINUTE) {
      const mid = Math.floor((low + high) / 2 / MINUTE) * MINUTE
      if (offset(mid) === offset(low)) low = mid
      else high = mid
    }
    list.push({ from: high, offset: offset(high) })
  }
  while (list.length < 5) list.push(list.at(-1)!)
  return list
}
