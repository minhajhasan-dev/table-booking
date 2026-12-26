import type { Restaurant } from '../../../shared/restaurant'
import type { BookingsView } from '../../lib/store'

/**
 * What every dashboard page works from. One live subscription feeds them all.
 * `view` holds recent and upcoming bookings; pages that need older ones ask with `past.want`.
 */
export type OwnerData = { rid: string; restaurant: Restaurant; view: BookingsView | undefined; past: { loading: boolean; want: () => void } }
