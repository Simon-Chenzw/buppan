import assert from 'node:assert/strict'
import test from 'node:test'
import { concerts } from '../src/events/index.ts'
import { compareShows, nextSale } from '../src/schedule.ts'

const [hk, day1, day2] = concerts

test('shows are ordered by performance time and keep the advertised venue times', () => {
  const sorted = [...concerts].sort(compareShows)
  assert.deepEqual(sorted.map(c => [c.id, c.date, c.showTime, c.saleHours]), [
    ['mygo-9th-kobe-day1', '2026-11-14', '18:00', '12:00 – 18:00'],
    ['mygo-9th-kobe-day2', '2026-11-15', '17:00', '12:30 – 17:00'],
    ['mygo-9th-hk', '2027-01-03', '19:00', '09:00 – 18:00'],
  ])
  for (const { saleStartsAt, saleEndsAt, showStartsAt } of concerts) {
    for (const instant of [saleStartsAt, saleEndsAt, showStartsAt]) {
      assert.match(instant, /T\d\d:\d\d:\d\d[+-]\d\d:\d\d$/)
      assert.ok(Number.isFinite(Date.parse(instant)))
    }
    assert.ok(Date.parse(saleStartsAt) < Date.parse(saleEndsAt))
  }
})

test('focus moves at the exact opening time in the venue time zone', () => {
  assert.equal(nextSale([], 0), undefined)
  assert.equal(nextSale(concerts, Date.parse('2026-11-14T02:59:59.999Z')), day1)
  assert.equal(nextSale(concerts, Date.parse('2026-11-14T03:00:00Z')), day2)
  assert.equal(nextSale(concerts, Date.parse('2026-11-15T03:30:00Z')), hk)
  assert.equal(nextSale(concerts, Date.parse('2027-01-03T00:59:59.999Z')), hk)
  assert.equal(nextSale(concerts, Date.parse('2027-01-03T01:00:00Z')), undefined)
})

test('a later show can open for sales first, independent of local clock and input order', () => {
  const earlySale = { ...hk, showStartsAt: '2026-11-14T17:30:00+08:00', saleStartsAt: '2026-11-13T09:00:00+08:00' }
  assert.ok(compareShows(day1, earlySale) < 0)
  assert.equal(nextSale([day1, earlySale], Date.parse('2026-11-12T00:00:00Z')), earlySale)
})
