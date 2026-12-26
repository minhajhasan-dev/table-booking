import { tableList, type Restaurant } from './restaurant'
import { blockKeys, slotsPerStay } from './time'

/** Tables that fit the party and are free for the whole stay, smallest first. `mine` are records this booking already holds. */
export function freeTables(taken: Set<string>, r: Restaurant, start: Date, party: number, slots = slotsPerStay(r), mine: string[] = []) {
  return tableList(r)
    .filter((t) => t.seats >= party && blockKeys(t.no, start, slots).every((k) => !taken.has(k) || mine.includes(k)))
    .sort((a, b) => a.seats - b.seats)
}
