// Prices are in the event's original currency (whole HKD for Hong Kong).
export interface Variant {
  id: string // Unique within the concert, using the printed variant number when available.
  price: number
  style?: string
  size?: string
  unit?: string
  image?: string
  limit?: number
}

export interface Product {
  id: string
  name: string
  shortName?: string
  officialName?: string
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
  return [variant.style, variant.size].filter(Boolean).join(' · ')
}

export function limitText(product: Product) {
  if (product.exclusive) {
    return '限购 ' + product.variants.map(v => `${v.limit} ${v.unit}`).join(' 或 ')
  }
  const first = product.variants[0]
  if (product.limit === undefined) return `每款限购 ${first.limit} 件`
  return `${product.variants.length > 1 ? '合计' : ''}限购 ${product.limit} ${first.unit ?? '件'}`
}
