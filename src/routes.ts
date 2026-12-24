import type { Concert } from './events'

export type EventPage = 'list' | 'shop' | 'cart'

export function eventPath(concert: Concert, page: EventPage = 'list') {
  return '/event/' + concert.id + (page === 'list' ? '' : '/' + page)
}

export function eventRoute(pathname: string, concerts: readonly Concert[], last: Concert):
  { concert: Concert; page: EventPage } | undefined {
  const path = pathname.replace(/\/$/, '')
  // Older bookmarks used the last selected event for these two pages.
  if (path === '/shop' || path === '/cart') {
    return { concert: last, page: path === '/shop' ? 'shop' : 'cart' }
  }
  const match = /^\/event\/([^/]+)(?:\/(shop|cart))?$/.exec(path)
  if (!match) return
  const concert = concerts.find(item => item.id === match[1] || item.legacyIds?.includes(match[1]))
  if (concert) return { concert, page: match[2] === 'shop' || match[2] === 'cart' ? match[2] : 'list' }
}
