import assert from 'node:assert/strict'
import test from 'node:test'
import { sizeLabels } from '../src/catalog.ts'
import { concerts } from '../src/events/index.ts'
import { fitTable } from '../src/events/sizeReferences.ts'

const catalog = id => concerts.find(show => show.id === id).products
const hk = catalog('mygo-9th-hk')
const kobe = catalog('mygo-9th-kobe')
const yokohama = catalog('mygo-9th-yokohama')

test('only the ten wearable garments get a guide, including one-size and character variants', () => {
  for (const [products, market, ids] of [
    [hk, 'HK', ['15']],
    [kobe, 'JP', ['1', '11', '13', '19', '22', '23', '24', '34']],
    [yokohama, 'JP', ['1']],
  ]) {
    const garments = products.filter(p => p.sizeGuide)
    assert.deepEqual(garments.map(p => p.id), ids)
    for (const { sizeGuide, variants } of garments) {
      const { source, rows } = fitTable(sizeGuide)
      assert.equal(sizeGuide.market, market)
      assert.equal(sizeGuide.standard, undefined)
      assert.match(sizeGuide.url, /^https:\/\//)
      assert.match(source.url, /^https:\/\//)
      assert.ok(rows.length && rows.every(row => row.size && row.height && row.weight))
      if (sizeGuide.measurements) {
        assert.deepEqual(sizeGuide.measurements.map(row => row.size), variants.map(v => v.size))
      }
    }
  }
})

test('a market is independent of any declared standard and never converts the size', () => {
  assert.equal(sizeLabels({ market: 'JP' }).standard, '未注明日标（JIS）')
  assert.equal(sizeLabels({ market: 'HK' }).standard, '未注明尺码标准')
  assert.equal(sizeLabels({ market: 'CN' }).standard, '未注明国标（GB/T）')
  assert.deepEqual(sizeLabels({ market: 'HK', standard: '日标 JIS L 4004' }),
    { market: '香港版', standard: '日标 JIS L 4004' })
  assert.deepEqual(sizeLabels({ market: 'CN', standard: '国标 GB/T 1335.1' }),
    { market: '内地版', standard: '国标 GB/T 1335.1' })
})

test('Hong Kong colours share one local comparison, separate from the Japanese tour shirt', () => {
  const shirt = hk.find(p => p.id === '15')
  const { source, rows } = fitTable(shirt.sizeGuide)
  assert.equal(source.kind, '建议')
  assert.deepEqual(rows.map(row => row.size), [...new Set(shirt.variants.map(v => v.size))])
  assert.deepEqual(rows[0], { size: 'M', height: '165–170', weight: '47.5–57.5' })
  const jp = fitTable(yokohama[0].sizeGuide)
  assert.equal(jp.source.kind, '试穿')
  assert.deepEqual(jp.rows[0], { size: 'M', height: 168, weight: 63 })
  assert.deepEqual(yokohama[0].sizeGuide, kobe.find(p => p.id === '13').sizeGuide)
})

test('comparison sizes never become order options and a seller chart takes precedence', () => {
  const top = kobe.find(p => p.id === '19')
  const bodySizes = [{ size: '均码', height: '160–175', weight: '55–70' }]
  assert.deepEqual(fitTable({ ...top.sizeGuide, bodySizes }), { source: undefined, rows: bodySizes })
  assert.deepEqual(fitTable(top.sizeGuide).rows.map(row => row.size), ['S', 'M'])
  assert.deepEqual(top.variants.map(v => v.size), ['均码'])
  assert.deepEqual(fitTable({ market: 'CN' }).rows, [])
})
