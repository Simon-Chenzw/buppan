import assert from 'node:assert/strict'
import test from 'node:test'
import { browserCurrency, estimate, fetchQuote, giftProgress, parseRate, readExchange } from '../src/checkout.ts'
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

test('currency follows browser region, then likely region, with no guess for unsupported locales', () => {
  for (const [language, code] of [
    ['en-HK', 'HKD'], ['zh-Hans', 'CNY'], ['zh-Hant', 'TWD'], ['zh-MO', 'MOP'],
    ['ja', 'JPY'], ['ko', 'KRW'], ['en-SG', 'SGD'], ['en-GB', 'GBP'], ['de-DE', 'EUR'],
    ['en-ZZ', undefined], ['und', undefined], ['', undefined],
  ]) assert.equal(browserCurrency(language), code, language)
})

test('manual entries accept decimal separators but reject malformed or nonpositive values', () => {
  assert.equal(parseRate(' 1,25 '), 5 / 4)
  assert.equal(parseRate('.5'), 1 / 2)
  for (const input of ['', ' ', '0', '-1', 'Infinity', '1e3', '1,2.3', '1234567', '0.123456789']) {
    assert.equal(parseRate(input), undefined, input)
  }
})

test('estimates round the converted total to the target currency precision', () => {
  const formatted = (code, divisor) => estimate(9, code, 1 / divisor).replace(/\s/g, '')
  assert.equal(formatted('CNY', 8), 'CNY1.13')
  assert.equal(formatted('JPY', 2), 'JPY5')
})

test('local settings isolate currency pairs and discard malformed entries', () => {
  const blank = readExchange()
  assert.deepEqual(blank, { currency: 'auto', manual: {}, quotes: {} })
  for (const bad of [null, 'not JSON', 'null', '{"currency":"XYZ","manual":null}']) {
    assert.deepEqual(readExchange(bad), blank)
  }
  const data = {
    currency: 'off',
    manual: { 'AAA/BBB': 1, 'CCC/BBB': 0 },
    quotes: {
      'CCC/BBB': { rate: 1, date: '2000-01-01' },
      'AAA/BBB': { rate: -1, date: 'invalid' },
    },
  }
  const saved = readExchange(JSON.stringify(data))
  assert.equal(saved.currency, 'off')
  assert.deepEqual(Object.keys(saved.manual), ['AAA/BBB'])
  assert.deepEqual(Object.keys(saved.quotes), ['CCC/BBB'])
})

test('only matching valid online quotes can replace cached data', async t => {
  const quote = { base: 'AAA', quote: 'BBB', rate: 1, date: '2000-01-01' }
  let response
  t.mock.method(globalThis, 'fetch', async () => response)
  const request = () => fetchQuote('AAA/BBB', new AbortController().signal)
  for (const patch of [{ base: 'CCC' }, { quote: 'CCC' }, { rate: 0 }, { rate: '1' }, { date: '2000-02-31' }]) {
    response = Response.json({ ...quote, ...patch })
    await assert.rejects(request(), /Invalid/)
  }
  response = new Response(null, { status: 503 })
  await assert.rejects(request(), /unavailable/)
  response = Response.json(quote)
  assert.deepEqual(await request(), { rate: quote.rate, date: quote.date })
})
