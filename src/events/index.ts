import hongKong from './mygo-9th-hk/event.json' with { type: 'json' }
import kobe from './mygo-9th-kobe/event.json' with { type: 'json' }
import type { Product } from '../catalog'
import type { GiftRule } from '../checkout'

export interface Concert {
  id: string
  /** Stable across catalog updates. Never reuse a published share ID. */
  shareId: string
  catalogVersion: number
  name: string
  location: string
  currency: string
  gift?: GiftRule
  themeColor: string
  cover: string
  subtitle: string
  sections: { name: string; series: string[] }[]
  members: Record<string, { name: string; color: string }>
  day?: string
  showStartsAt: string
  saleStartsAt: string
  saleEndsAt: string
  date: string
  venue: string
  artwork: string
  artworkLayout?: string
  lineupUrl: string
  rulesUrl: string
  saleNote: string
  catalogNote: string
  saleHours: string
  saleHall: string
  showHall: string
  showTime: string
  products: Product[]
}

// The two Kobe performances share a catalog but have distinct, stable storage keys.
const { days, ...catalog } = kobe
export const concerts: Concert[] = [hongKong, ...days.map(day => ({ ...catalog, ...day }))].map(event => {
  // Display the venue's local times even when the viewer is in another time zone.
  const date = event.showStartsAt.slice(0, 10)
  function saleTime(instant: string) {
    const day = instant.slice(0, 10)
    return (day === date ? '' : day.replaceAll('-', '.') + ' ') + instant.slice(11, 16)
  }
  return {
    ...event,
    date,
    showTime: event.showStartsAt.slice(11, 16),
    saleHours: saleTime(event.saleStartsAt) + ' – ' + saleTime(event.saleEndsAt),
  }
})
