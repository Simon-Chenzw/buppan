import type { Concert } from './events'

export const LIST_HASH = '#list='
const VERSION = '1'
const invalid = '清单链接无效或不完整，请重新复制。'

// The catalog revision fixes the set of variant IDs. Sorting keeps display order irrelevant.
function variantIds(concert: Concert) {
  return concert.products.flatMap(product => product.variants.map(v => v.id)).sort()
}

function encodeBytes(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function decodeBytes(text: string) {
  const bytes = Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))
  if (encodeBytes(bytes) !== text) throw new Error(invalid)
  return bytes
}

export function encodeList(concert: Concert, quantities: Record<string, number>, name = '') {
  const counts = variantIds(concert).map(id => quantities[id] ?? 0)
  if (!counts.some(Boolean) || counts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) {
    throw new Error('无法分享空清单或超出范围的数量。')
  }
  const sender = encodeBytes(new TextEncoder().encode(name.replace(/[\p{Cc}\u202a-\u202e]/gu, '').trim().slice(0, 24)))
  return [VERSION, concert.id, concert.catalogVersion, sender, encodeBytes(new Uint8Array(counts))].join('.')
}

export function shareLink(page: string, token: string) {
  const url = new URL(page)
  return url.origin + url.pathname + LIST_HASH + token
}

export function decodeList(input: string, concerts: Concert[]) {
  const value = input.trim()
  if (!value || value.length > 2048) throw new Error(invalid)
  const hash = value.indexOf(LIST_HASH)
  const token = hash < 0 ? value : value.slice(hash + LIST_HASH.length)
  const parts = token.split('.')
  if (parts.length !== 5) throw new Error(invalid)
  const [version, id, revision, sender, data] = parts
  if (version !== VERSION) throw new Error('不支持此分享版本，请更新页面后再试。')
  const concert = concerts.find(event => event.id === id)
  if (!concert) throw new Error('找不到对应的演出，请核对链接。')
  if (revision !== String(concert.catalogVersion)) throw new Error('商品目录版本不一致，请使用当前版本重新分享。')
  try {
    const name = new TextDecoder('utf-8', { fatal: true }).decode(decodeBytes(sender))
    if (name.length > 24 || /[\p{Cc}\u202a-\u202e]/u.test(name)) throw new Error(invalid)
    const ids = variantIds(concert)
    const counts = decodeBytes(data)
    if (counts.length !== ids.length || !counts.some(Boolean)) throw new Error(invalid)
    const quantities: Record<string, number> = {}
    counts.forEach((n, index) => {
      if (n) quantities[ids[index]] = n
    })
    return { concert, name, quantities }
  } catch {
    throw new Error(invalid)
  }
}

export function sameList(current: Record<string, number>, incoming: Record<string, number>) {
  return Object.keys(current).length === Object.keys(incoming).length
    && Object.entries(incoming).every(([id, n]) => current[id] === n)
}
