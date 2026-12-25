import assert from 'node:assert/strict'
import test from 'node:test'
import { concerts } from '../src/events/index.ts'
import { eventPath, eventRoute, sharePath } from '../src/routes.ts'
import { decodeList, shareLink } from '../src/share.ts'

test('the root and invalid event paths show the directory regardless of the last selected show', () => {
  for (const path of ['/', '/index.html', '/event', '/event/unknown', '/event/mygo-9th-hk/other', '/events/mygo-9th-hk']) {
    assert.equal(eventRoute(path, concerts, concerts[1]), undefined)
  }
})

test('all show pages have stable paths and take precedence over the previous selection', () => {
  for (const concert of concerts) {
    const last = concerts.find(c => c !== concert)
    for (const page of ['list', 'shop', 'add']) {
      const path = eventPath(concert, page)
      assert.equal(path, '/event/' + concert.id + (page === 'list' ? '' : '/' + page))
      for (const suffix of ['', '/']) {
        assert.deepEqual(eventRoute(path + suffix, concerts, last), { concert, page })
      }
    }
  }
})

test('retired Kobe paths do not open any event, shop or cart', () => {
  for (const day of ['day1', 'day2']) {
    for (const suffix of ['', '/shop', '/cart/']) {
      assert.equal(eventRoute('/event/mygo-9th-kobe-' + day + suffix, concerts, concerts[1]), undefined)
    }
  }
})

test('shop bookmarks keep the last show and retired carts have no route', () => {
  for (const concert of concerts) {
    assert.deepEqual(eventRoute('/shop', concerts, concert), { concert, page: 'shop' })
    assert.equal(eventRoute('/cart/', concerts, concert), undefined)
    assert.equal(eventRoute(eventPath(concert) + '/cart', concerts, concert), undefined)
  }
})

test('a handoff URL opens the correct event and keeps private details in the fragment', () => {
  for (const concert of concerts) {
    const last = concerts.find(c => c !== concert)
    const quantities = { [concert.products[0].variants[0].id]: 1 }
    const url = new URL(shareLink('https://buppan.gokoruri.com', concert, quantities, '小灯'))
    assert.equal(url.pathname, '/event/' + concert.shareId)
    assert.equal(url.pathname, sharePath(concert))
    assert.equal(url.search, '')
    assert.match(url.hash, /^#list=[A-Za-z0-9_-]+$/)
    assert.ok(!url.hash.includes(concert.shareId))
    assert.deepEqual(eventRoute(url.pathname, concerts, last), { concert, page: 'list' })
    assert.deepEqual(eventRoute(url.pathname + '/', concerts, last), { concert, page: 'list' })
    assert.deepEqual(decodeList(url.href, concerts), { concert, name: '小灯', quantities })
  }
})
