import type { Concert } from './events'

export function compareShows(a: Concert, b: Concert) {
  return Date.parse(a.performances[0].showStartsAt) - Date.parse(b.performances[0].showStartsAt)
}

function upcomingSale(concert: Concert, now: number) {
  return concert.performances.filter(show => Date.parse(show.saleStartsAt) > now)
    .sort((a, b) => Date.parse(a.saleStartsAt) - Date.parse(b.saleStartsAt))[0]
}

export function saleLabel(concert: Concert, now: number) {
  const open = concert.performances.some(show =>
    Date.parse(show.saleStartsAt) <= now && now < Date.parse(show.saleEndsAt))
  if (open) return '现场销售中'
  const show = upcomingSale(concert, now)
  if (!show) return '现场销售已结束'
  const sale = show.saleStartsAt
  const includeDate = concert.performances.length > 1 || !sale.startsWith(show.date)
  return (includeDate ? sale.slice(5, 10).replace('-', '.') + ' ' : '') + sale.slice(11, 16) + ' 开售'
}

export function nextSale(concerts: readonly Concert[], now: number) {
  let next: Concert | undefined
  let earliest = Infinity
  for (const concert of concerts) {
    const sale = upcomingSale(concert, now)
    if (!sale) continue
    const start = Date.parse(sale.saleStartsAt)
    if (start < earliest) {
      earliest = start
      next = concert
    }
  }
  return next
}
