import type { Concert } from './events'
import { workerHost } from './hosts.ts'

export const LIST_HASH = '#list='
const VERSION = '2'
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

// Short lists: entry count followed by sorted (variant index, quantity) byte pairs.
// Longer lists: zero, bits per quantity, then packed quantities in variant order.
function packCounts(counts: number[]) {
  const bits = counts.every(n => n < 4) ? 2 : counts.every(n => n < 16) ? 4 : 8
  const perByte = 8 / bits
  const packedSize = 2 + Math.ceil(counts.length / perByte)
  const pairs = counts.flatMap((n, i) => n ? [i, n] : [])
  if (counts.length <= 256 && 1 + pairs.length < packedSize) {
    return Uint8Array.of(pairs.length / 2, ...pairs)
  }
  const data = new Uint8Array(packedSize)
  data[1] = bits
  counts.forEach((n, i) => {
    data[2 + Math.floor(i / perByte)] |= n << ((i % perByte) * bits)
  })
  return data
}

function unpackCounts(data: Uint8Array, size: number) {
  const counts = new Uint8Array(size)
  const entries = data[0]
  if (entries) {
    if (data.length !== 1 + 2 * entries) throw new Error(invalid)
    for (let i = 1; i < data.length; i += 2) {
      const index = data[i]
      if (index >= size || !data[i + 1] || (i > 1 && index <= data[i - 2])) throw new Error(invalid)
      counts[index] = data[i + 1]
    }
  } else {
    const bits = data[1]
    const perByte = 8 / bits
    if (![2, 4, 8].includes(bits) || data.length !== 2 + Math.ceil(size / perByte)) throw new Error(invalid)
    const usedBits = size % perByte * bits
    if (usedBits && data[data.length - 1] >> usedBits) throw new Error(invalid)
    for (let i = 0; i < size; i++) {
      counts[i] = (data[2 + Math.floor(i / perByte)] >> ((i % perByte) * bits)) & ((1 << bits) - 1)
    }
  }
  return counts
}

export function encodeList(concert: Concert, quantities: Record<string, number>, name = '') {
  const counts = variantIds(concert).map(id => quantities[id] ?? 0)
  if (!counts.some(Boolean) || counts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) {
    throw new Error('无法分享空清单或超出范围的数量。')
  }
  const sender = encodeBytes(new TextEncoder().encode(name.replace(/[\p{Cc}\u202a-\u202e]/gu, '').trim().slice(0, 24)))
  return [VERSION, concert.shareId, concert.catalogVersion, sender, encodeBytes(packCounts(counts))].join('.')
}

export function shareLink(page: string, token: string) {
  const url = new URL(page)
  // Keep old local lists accessible while directing new handoffs to the main site.
  if (url.origin === 'https://' + workerHost) url.hostname = 'buppan.gokoruri.com'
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
  const legacy = version === '1'
  if (!legacy && version !== VERSION) throw new Error('不支持此分享版本，请更新页面后再试。')
  const matches = concerts.filter(event => (legacy ? event.id : event.shareId) === id)
  if (!matches.length) throw new Error('找不到对应的演出，请核对链接。')
  if (matches.length > 1) throw new Error('演出分享码重复，无法确定要导入的演出。')
  const [concert] = matches
  if (revision !== String(concert.catalogVersion)) throw new Error('商品目录版本不一致，请使用当前版本重新分享。')
  try {
    const name = new TextDecoder('utf-8', { fatal: true }).decode(decodeBytes(sender))
    if (name.length > 24 || /[\p{Cc}\u202a-\u202e]/u.test(name)) throw new Error(invalid)
    const ids = variantIds(concert)
    const bytes = decodeBytes(data)
    const counts = legacy ? bytes : unpackCounts(bytes, ids.length)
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
