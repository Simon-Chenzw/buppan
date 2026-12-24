import assert from 'node:assert/strict'
import test from 'node:test'
import { concerts } from '../src/events/index.ts'
import { eventPath, eventRoute } from '../src/routes.ts'
import { decodeList, encodeList, shareLink } from '../src/share.ts'

test('the root and invalid event paths show the directory regardless of the last selected show', () => {
  for (const path of ['/', '/index.html', '/event', '/event/unknown', '/event/mygo-9th-hk/other', '/events/mygo-9th-hk']) {
    assert.equal(eventRoute(path, concerts, concerts[1]), undefined)
  }
})

test('all show pages have stable paths and take precedence over the previous selection', () => {
  for (const concert of concerts) {
    const last = concerts.find(c => c !== concert)
    for (const page of ['list', 'shop', 'cart']) {
      const path = eventPath(concert, page)
      assert.equal(path, '/event/' + concert.id + (page === 'list' ? '' : '/' + page))
      for (const suffix of ['', '/']) {
        assert.deepEqual(eventRoute(path + suffix, concerts, last), { concert, page })
      }
    }
  }
})

test('both former Kobe paths open the same event and keep the selected page', () => {
  const [hongKong, kobe] = concerts
  for (const day of ['day1', 'day2']) {
    for (const [suffix, page] of [['', 'list'], ['/shop', 'shop'], ['/cart', 'cart']]) {
      const route = eventRoute('/event/mygo-9th-kobe-' + day + suffix, concerts, hongKong)
      assert.equal(route.concert, kobe)
      assert.equal(route.page, page)
      assert.equal(eventPath(route.concert, route.page), '/event/mygo-9th-kobe' + suffix)
    }
  }
  assert.equal(eventRoute('/event/mygo-9th-kobe-day3', concerts, hongKong), undefined)
})

test('old shop and cart bookmarks keep their last selected show', () => {
  for (const concert of concerts) {
    assert.deepEqual(eventRoute('/shop', concerts, concert), { concert, page: 'shop' })
    assert.deepEqual(eventRoute('/cart/', concerts, concert), { concert, page: 'cart' })
  }
})

test('a handoff URL opens the correct event and keeps private details in the fragment', () => {
  for (const concert of concerts) {
    const url = new URL(shareLink('https://buppan.gokoruri.com' + eventPath(concert), encodeList(concert, { 4: 1 }, '小灯')))
    assert.equal(url.pathname, '/event/' + concert.id)
    assert.equal(url.search, '')
    assert.deepEqual(decodeList(url.href, concerts), { concert, name: '小灯', quantities: { 4: 1 } })
  }
})
