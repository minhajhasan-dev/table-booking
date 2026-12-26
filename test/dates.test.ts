import { expect, test } from 'vitest'
import { blankRestaurant } from '../shared/restaurant'
import { slotStarts, today } from '../shared/time'

const open = (timezone: string, first: number) => ({ ...blankRestaurant(), timezone, hours: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => [d, [first, first] as [number, number]])) })
const at = (timezone: string, date: string, minutes: number) => slotStarts(date, open(timezone, minutes))[0].toISOString()

test('booking times follow the restaurant’s clock through clock changes', () => {
  expect(at('Europe/London', '2026-03-28', 18 * 60)).toBe('2026-03-28T18:00:00.000Z') // winter
  expect(at('Europe/London', '2026-03-29', 18 * 60)).toBe('2026-03-29T17:00:00.000Z') // summer
  expect(at('Europe/London', '2026-03-29', 60)).toBe('2026-03-29T01:00:00.000Z') // 1 am was skipped, so 2 am
  expect(at('Europe/London', '2026-10-25', 60)).toBe('2026-10-25T01:00:00.000Z') // 1 am happens twice
  expect(at('America/New_York', '2026-11-01', 60)).toBe('2026-11-01T06:00:00.000Z')
  expect(at('Australia/Sydney', '2026-10-04', 18 * 60)).toBe('2026-10-04T07:00:00.000Z')
})

test('today is the restaurant’s date, not the visitor’s', () => {
  const late = new Date('2026-01-10T23:30:00Z')
  expect(today({ timezone: 'America/Los_Angeles' }, late)).toBe('2026-01-10')
  expect(today({ timezone: 'Australia/Sydney' }, late)).toBe('2026-01-11')
})
