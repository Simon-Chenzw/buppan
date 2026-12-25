import type { Concert } from './events'

export type EventPage = 'list' | 'shop' | 'add'

export function eventPath(concert: Concert, page: EventPage = 'list') {
  return '/event/' + concert.id + (page === 'list' ? '' : '/' + page)
}

export function sharePath(concert: Concert) {
  return '/event/' + concert.shareId
}

export function sharedConcert(path: string, concerts: readonly Concert[]) {
  const matches = concerts.filter(item => sharePath(item) === path)
  return matches.length === 1 ? matches[0] : undefined
}

export function eventRoute(pathname: string, concerts: readonly Concert[], last: Concert):
  { concert: Concert; page: EventPage } | undefined {
  const path = pathname.replace(/\/$/, '')
  if (path === '/shop') return { concert: last, page: 'shop' }
  const match = /^\/event\/([^/]+)(?:\/(shop|add))?$/.exec(path)
  if (!match) return
  const concert = concerts.find(item => item.id === match[1]) ?? sharedConcert(path, concerts)
  if (concert) return { concert, page: (match[2] ?? 'list') as EventPage }
}
