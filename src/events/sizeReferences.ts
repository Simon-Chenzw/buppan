import type { BodySize, SizeGuide } from '../catalog'

// These examples belong to the linked garments. The event products keep their own
// sizes and measurements, even when two of them use the same comparison.
interface SizeReference {
  name: string
  url: string
  kind: '试穿' | '建议'
  rows: BodySize[]
}

const unitedAthle = 'https://united-athle.jp/ua/tips/sizing-guide/'

const sizeReferences: Record<string, SizeReference> = {
  'helios-ag1119': {
    name: '香港 Helios AG-1119',
    url: 'https://www.heliosgroup.com.hk/t-shirt/helios-essential/',
    kind: '建议',
    rows: [
      { size: 'M', height: '165–170', weight: '47.5–57.5' },
      { size: 'L', height: '170–175', weight: '57.5–67.5' },
      { size: 'XL', height: '175–180', weight: '67.5–77.5' },
      { size: '2XL', height: '180–185', weight: '77.5–87.5' },
    ],
  },
  'ua-5001': {
    name: 'United Athle 5001-01',
    url: unitedAthle,
    kind: '试穿',
    rows: [
      { size: 'M', height: 168, weight: 63 },
      { size: 'L', height: 174, weight: 63 },
      { size: 'XL', height: 181, weight: 81 },
    ],
  },
  'joker-68301': {
    name: 'JOKER 68301',
    url: 'https://item.rakuten.co.jp/ever-green/68301/',
    kind: '试穿',
    rows: [
      { size: 'L', height: 171, weight: 65 },
      { size: 'XL', height: 178, weight: 70 },
    ],
  },
  'jp-big-long-tee': {
    name: 'United Athle 5509-01',
    url: 'https://review.rakuten.co.jp/item/1/223908_10033122/1.1/',
    kind: '试穿',
    rows: [
      { size: 'S', height: 170, weight: 55 },
      { size: 'M', height: 176, weight: 78 },
    ],
  },
  'ua-5050': {
    name: 'United Athle 5050-01',
    url: unitedAthle,
    kind: '试穿',
    rows: [{ size: 'L', height: 174, weight: 63 }],
  },
  'jp-big-tee': {
    name: 'United Athle 5508-01',
    url: 'https://review.rakuten.co.jp/item/1/223908_10027042/1.1/',
    kind: '试穿',
    rows: [{ size: 'L', height: 173, weight: 72 }],
  },
  'alpha-ma1': {
    name: 'ALPHA 日版 MA-1',
    url: 'https://edwin-mall.jp/review/20004-460-03.html',
    kind: '试穿',
    rows: [{ size: 'L', height: 165, weight: 70 }],
  },
  'touwashop-jsf': {
    name: 'TOuWA 成人法被',
    url: 'https://item.rakuten.co.jp/touwashop/jsf/',
    kind: '建议',
    rows: [{ size: '成人', height: '150–185', weight: '≤85' }],
  },
}

export function fitTable(guide: SizeGuide) {
  // Prefer the seller's own fit chart whenever it becomes available.
  const source = !guide.bodySizes?.length && guide.reference ? sizeReferences[guide.reference] : undefined
  return { source, rows: source?.rows ?? guide.bodySizes ?? [] }
}
