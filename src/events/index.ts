import hongKong from './mygo-9th-hk/event.json' with { type: 'json' }
import kobe from './mygo-9th-kobe/event.json' with { type: 'json' }
import yokohama from './mygo-9th-yokohama/event.json' with { type: 'json' }
import type { Product } from '../catalog'
import type { GiftRule } from '../checkout'

interface Performance {
  showStartsAt: string
  saleStartsAt: string
  saleEndsAt: string
  rulesUrl: string
}

interface ConcertConfig {
  id: string
  /** First performance's local YYMM + short keyword. Never reuse a published ID. */
  shareId: string
  catalogVersion: number
  name: string
  /** Short label as printed, such as 香港站 or 午场. Omit for a standalone show. */
  edition?: string
  imageCredit?: string
  currency: string
  gift?: GiftRule
  themeColor: string
  cover: string
  subtitle?: string
  sections: { name: string; series: string[] }[]
  members?: Record<string, { name: string; color: string }>
  performances: Performance[]
  venue: string
  artwork: string
  artworkLayout?: string
  shareImage?: {
    ink: string
    sky: string
    wash: string
    qr: string[]
    /** Source pixels in the key visual. Height follows the banner aspect ratio. */
    crop: { x: number; y: number; width: number }
    artLeft: number
    qrTop: number
  }
  lineupUrl: string
  saleNote: string
  catalogNote: string
  saleHall: string
  showHall: string
  products: Product[]
}

function formatPerformance(show: Performance) {
  // Display the venue's local times even when the viewer is in another time zone.
  const date = show.showStartsAt.slice(0, 10)
  function saleTime(instant: string) {
    const day = instant.slice(0, 10)
    return (day === date ? '' : day.replaceAll('-', '.') + ' ') + instant.slice(11, 16)
  }
  return {
    ...show,
    date,
    shortDate: date.slice(5).replace('-', '.'),
    showTime: show.showStartsAt.slice(11, 16),
    saleHours: saleTime(show.saleStartsAt) + ' – ' + saleTime(show.saleEndsAt),
  }
}

export function defineConcert(event: ConcertConfig) {
  const edition = event.edition?.trim() ?? ''
  const fullName = edition ? event.name + ' · ' + edition : event.name
  const performances = event.performances.map(formatPerformance)
    .sort((a, b) => Date.parse(a.showStartsAt) - Date.parse(b.showStartsAt))
  const first = performances[0].date
  const last = performances[performances.length - 1].date
  const end = last.startsWith(first.slice(0, 7)) ? last.slice(8) : last
  const dateLabel = (first === last ? first : first + '–' + end).replaceAll('-', '.')
  return { ...event, edition, fullName, members: event.members ?? {}, performances, dateLabel }
}

export type Concert = ReturnType<typeof defineConcert>

// Performances with the same merchandise share one event, URL and set of lists.
export const concerts = [hongKong, kobe, yokohama].map(defineConcert)
