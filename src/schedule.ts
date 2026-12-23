import type { Concert } from './events'

export function compareShows(a: Concert, b: Concert) {
  return Date.parse(a.showStartsAt) - Date.parse(b.showStartsAt)
}

export function nextSale(concerts: readonly Concert[], now: number) {
  let next: Concert | undefined
  let earliest = Infinity
  for (const concert of concerts) {
    const start = Date.parse(concert.saleStartsAt)
    if (start > now && start < earliest) {
      earliest = start
      next = concert
    }
  }
  return next
}
