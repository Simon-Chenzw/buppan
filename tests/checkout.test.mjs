import assert from 'node:assert/strict'
import test from 'node:test'
import { giftProgress } from '../src/checkout.ts'
import { concerts } from '../src/events/index.ts'

const [hongKong, ...kobe] = concerts

test('only Hong Kong earns random cards, one per complete HK$200 in a single order', () => {
  assert.equal(hongKong.gift.name, '透明卡')
  assert.equal(hongKong.gift.threshold, 200)
  for (const [amount, count, remaining] of [
    [0, 0, 200], [199, 0, 1], [200, 1, 200], [250, 1, 150], [400, 2, 200], [1450, 7, 150],
  ]) {
    const gift = giftProgress(amount, hongKong.gift)
    assert.equal(gift.earned, count)
    assert.equal(gift.remaining, remaining)
    assert.equal(gift.progress + gift.remaining, gift.threshold)
  }
  for (const concert of kobe) assert.equal(giftProgress(2000, concert.gift), undefined)
  assert.equal(giftProgress(100, { ...hongKong.gift, threshold: 0 }), undefined)
})
