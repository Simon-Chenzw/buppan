import type { Concert } from './events'
import { workerHost } from './hosts.ts'
import { decodeSender, encodeSender } from './identity.ts'
import { sharedConcert, sharePath } from './routes.ts'

export const LIST_HASH = '#list='
const invalid = '清单链接无效或不完整，请重新复制。'

// Sorting keeps the compact item indexes independent of display order.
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

// Adding products can move existing indexes. Bind the checksum to their mapping
// so an offline catalog cannot silently interpret a link as different items.
export function listChecksum(concert: Concert, payload: Uint8Array) {
  let crc = 0xffff
  const context = new TextEncoder().encode([sharePath(concert), ...variantIds(concert)].join('\0'))
  for (const byte of [...context, ...payload]) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff
    }
  }
  return crc
}

export function encodeList(concert: Concert, quantities: Record<string, number>, name = '') {
  const counts = variantIds(concert).map(id => quantities[id] ?? 0)
  if (!counts.some(Boolean) || counts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) {
    throw new Error('无法分享空清单或超出范围的数量。')
  }
  const payload = new Uint8Array([...encodeSender(name), ...packCounts(counts)])
  const crc = listChecksum(concert, payload)
  return encodeBytes(new Uint8Array([...payload, crc >> 8, crc & 0xff]))
}

export function shareOrigin(page: string) {
  const url = new URL(page)
  if (url.origin === 'https://' + workerHost) url.hostname = 'buppan.gokoruri.com'
  return url.origin
}

export function shareLink(page: string, concert: Concert, quantities: Record<string, number>, name = '') {
  return shareOrigin(page) + sharePath(concert) + LIST_HASH + encodeList(concert, quantities, name)
}

export function decodeList(input: string, concerts: readonly Concert[], current?: Concert) {
  const value = input.trim()
  if (!value || value.length > 2048) throw new Error(invalid)

  // Only a bare code uses the open event. A link must identify its own event.
  let path = current && sharePath(current)
  let token = value.startsWith(LIST_HASH) ? value.slice(LIST_HASH.length) : value
  if (value.indexOf(LIST_HASH) > 0) {
    let url: URL
    try {
      url = new URL(value, 'https://buppan.gokoruri.com/')
    } catch {
      throw new Error(invalid)
    }
    if (!['http:', 'https:'].includes(url.protocol) || !url.hash.startsWith(LIST_HASH)) throw new Error(invalid)
    path = url.pathname.replace(/\/$/, '')
    token = url.hash.slice(LIST_HASH.length)
  }
  const concert = path && sharedConcert(path, concerts)
  if (!concert) throw new Error('找不到对应的演出，请粘贴完整的清单链接。')

  let bytes: Uint8Array
  try {
    bytes = decodeBytes(token)
  } catch {
    throw new Error(invalid)
  }
  if (bytes.length < 6) throw new Error(invalid)
  const payload = bytes.subarray(0, -2)
  const crc = (bytes[bytes.length - 2] << 8) | bytes[bytes.length - 1]
  if (crc !== listChecksum(concert, payload)) {
    throw new Error('清单校验失败，请核对演出、更新商品目录或重新复制完整链接。')
  }

  try {
    const { name, length } = decodeSender(payload)
    const ids = variantIds(concert)
    const counts = unpackCounts(payload.subarray(length), ids.length)
    if (!counts.some(Boolean)) throw new Error(invalid)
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
