// Prices are in whole units of each concert's original currency.
export interface Variant {
  id: string // Unique within the concert, using the printed variant number when available.
  price: number
  style?: string
  size?: string
  unit?: string
  units?: number // Number of packs in a box for a shared purchase limit.
  image?: string
  bonus?: string // One gift for each purchase of this particular option.
  limit?: number
}

export interface Product {
  id: string
  name: string
  shortName?: string
  officialName?: string
  note?: string
  category: string
  series: string
  image: string
  thumbnail: { src: string; width: number; height: number }
  variants: Variant[]
  limit?: number // Shared across all variants, including sizes and colours.
  exclusive?: boolean // Only one packaging option may be selected at a time.
}

export function printedNumber(variant: Variant) {
  return /^\d+-\d+$/.test(variant.id) ? variant.id : undefined
}

export function variantName(variant: Variant) {
  if (variant.unit === '盒') return '整盒'
  if (variant.unit === '枚') return '单枚'
  if (variant.unit === '包') return '单包'
  return [variant.style, variant.size].filter(Boolean).join(' · ')
}

export function limitText(product: Product) {
  if (product.exclusive) {
    return '限购 ' + product.variants.map(v => `${v.limit} ${v.unit}`).join(' 或 ')
  }
  const first = product.variants[0]
  const box = product.variants.find(v => v.units)
  if (box) {
    const contents = `每盒 ${box.units} 包`
    return product.limit === undefined ? contents : `${contents}，合计限购 ${product.limit} 包`
  }
  if (product.limit === undefined) return first.limit === undefined ? '' : `每款限购 ${first.limit} 件`
  return `${product.variants.length > 1 ? '合计' : ''}限购 ${product.limit} ${first.unit ?? '件'}`
}

function normalize(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/\s+/g, '').replace('亚克力', '亚加力').replace('t恤', 't-shirt')
}

export function matchesProduct(product: Product, query: string) {
  const term = normalize(query).replace(/^#?0*(?=\d)/, '')
  if (!term) return true
  if (/^\d+$/.test(term)) return product.id === term
  const names = [product.name, product.shortName ?? '', product.officialName ?? '', product.category, product.series]
  return names.some(name => normalize(name).includes(term))
    || product.variants.some(v => v.id === term || normalize(variantName(v)).includes(term))
}
