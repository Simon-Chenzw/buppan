import assert from 'node:assert/strict'
import test from 'node:test'
import { concerts } from '../src/events/index.ts'
import { compareShows, nextSale, saleLabel } from '../src/schedule.ts'

const [hk, kobe, yokohama] = concerts

test('shows are ordered by performance time and keep the advertised venue times', () => {
  const sorted = [...concerts].sort(compareShows)
  assert.deepEqual(sorted.map(c => [c.id, c.dateLabel]), [
    ['mygo-9th-yokohama', '2026.07.18–19'],
    ['mygo-9th-kobe', '2026.11.14–15'], ['mygo-9th-hk', '2027.01.03'],
  ])
  const shows = sorted.flatMap(c => c.performances)
  assert.deepEqual(shows.map(s => [s.date, s.showTime, s.saleHours]), [
    ['2026-07-18', '18:00', '10:00 – 18:00'],
    ['2026-07-19', '18:00', '10:30 – 18:00'],
    ['2026-11-14', '18:00', '12:00 – 18:00'],
    ['2026-11-15', '17:00', '12:30 – 17:00'],
    ['2027-01-03', '19:00', '09:00 – 18:00'],
  ])
  assert.notEqual(kobe.performances[0].rulesUrl, kobe.performances[1].rulesUrl)
  for (const { saleStartsAt, saleEndsAt, showStartsAt } of shows) {
    for (const instant of [saleStartsAt, saleEndsAt, showStartsAt]) {
      assert.match(instant, /T\d\d:\d\d:\d\d[+-]\d\d:\d\d$/)
      assert.ok(Number.isFinite(Date.parse(instant)))
    }
    assert.ok(Date.parse(saleStartsAt) < Date.parse(saleEndsAt))
  }
})

test('focus moves at the exact opening time in the venue time zone', () => {
  assert.equal(nextSale([], 0), undefined)
  assert.equal(nextSale(concerts, Date.parse('2026-07-18T00:59:59Z')), yokohama)
  assert.equal(nextSale(concerts, Date.parse('2026-07-19T01:29:59Z')), yokohama)
  assert.equal(nextSale(concerts, Date.parse('2026-07-19T01:30:00Z')), kobe)
  assert.equal(nextSale(concerts, Date.parse('2026-11-14T02:59:59.999Z')), kobe)
  assert.equal(nextSale(concerts, Date.parse('2026-11-14T03:00:00Z')), kobe)
  assert.equal(nextSale(concerts, Date.parse('2026-11-15T03:29:59.999Z')), kobe)
  assert.equal(nextSale(concerts, Date.parse('2026-11-15T03:30:00Z')), hk)
  assert.equal(nextSale(concerts, Date.parse('2027-01-03T00:59:59.999Z')), hk)
  assert.equal(nextSale(concerts, Date.parse('2027-01-03T01:00:00Z')), undefined)
})

test('the same Kobe card shows the next sale between performances and ends after both', () => {
  for (const [time, label] of [
    ['2026-11-14T02:59:59Z', '11.14 12:00 开售'],
    ['2026-11-14T03:00:00Z', '现场销售中'],
    ['2026-11-14T09:00:00Z', '11.15 12:30 开售'],
    ['2026-11-15T03:30:00Z', '现场销售中'],
    ['2026-11-15T08:00:00Z', '现场销售已结束'],
  ]) assert.equal(saleLabel(kobe, Date.parse(time)), label)
  assert.equal(saleLabel(hk, Date.parse('2027-01-03T00:59:59Z')), '09:00 开售')
})

test('a later show can open for sales first, independent of local clock and input order', () => {
  const earlySale = { ...hk, performances: [
    { ...hk.performances[0], showStartsAt: '2026-11-14T17:30:00+08:00', saleStartsAt: '2026-11-13T09:00:00+08:00' },
  ] }
  assert.ok(compareShows(kobe, earlySale) < 0)
  assert.equal(nextSale([kobe, earlySale], Date.parse('2026-11-12T00:00:00Z')), earlySale)
  assert.equal(saleLabel(earlySale, Date.parse('2026-11-12T00:00:00Z')), '11.13 09:00 开售')
})
