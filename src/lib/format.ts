import type { Restaurant } from '../../shared/restaurant'

const LOCALE = 'en-GB' // dates read "9 January", never 09/01
// Dates arrive as plain calendar days, so format them in UTC to avoid shifting a day.
const onDay = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', ...o })
  return (d: string) => f.format(new Date(`${d}T12:00Z`))
}
export const fmtDate = onDay({ weekday: 'long', day: 'numeric', month: 'long' })
export const fmtDay = onDay({ weekday: 'long' })
export const fmtShort = onDay({ weekday: 'short' })
export const fmtNumber = onDay({ day: 'numeric' })
export const fmtMonth = onDay({ month: 'short' })
export const guests = (n: number) => `${n} ${n === 1 ? 'guest' : 'guests'}`
export const city = (timezone: string) => timezone.split('/').pop()!.replaceAll('_', ' ')

const cache = new Map<string, { time: (iso: string) => string; dateOf: (iso: string) => string }>()
/** Times and dates as the restaurant's own clock shows them. */
export function clock(s: Pick<Restaurant, 'timezone' | 'hour12'>) {
  const key = s.timezone + s.hour12
  let c = cache.get(key)
  if (!c) {
    const time = new Intl.DateTimeFormat(LOCALE, { timeZone: s.timezone, hour: 'numeric', minute: '2-digit', hour12: s.hour12 })
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: s.timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
    c = { time: (iso) => time.format(new Date(iso)), dateOf: (iso) => day.format(new Date(iso)) }
    cache.set(key, c)
  }
  return c
}
