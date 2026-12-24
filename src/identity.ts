// Each of 12 symbols carries 5 random bits. Only the public alias needs to be
// stored or shared. No device properties or cross-site identifier are needed.
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

function formatAlias(code: string) {
  return `同好-${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`
}

export function randomName() {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return formatAlias(Array.from(bytes, byte => alphabet[byte & 31]).join(''))
}

export function isDefaultName(value: unknown): value is string {
  return typeof value === 'string' && /^同好(?:-[2-9A-HJ-NP-Z]{4}){3}$/.test(value)
}

export function cleanName(value: string) {
  // HTML maxlength counts UTF-16 code units. Avoid
  // splitting a surrogate pair, and keep joiners inside emoji sequences.
  const name = value.normalize('NFC').replace(/[\p{Cc}\p{Bidi_Control}\u200b\ufeff]/gu, '')
    .trim().slice(0, 24).replace(/\p{Cs}/gu, '').trimEnd()
  return /[^\s\p{Cf}\p{M}]/u.test(name) ? name : ''
}

// An empty setting always means "use this browser's generated alias".
export function profileName(value: string, defaultName: string) {
  const name = cleanName(value)
  return name === defaultName ? '' : name
}

// Aliases use a four-bit tag followed by twelve five-bit symbols, big-endian.
// Other names start with their UTF-8 byte count (at most 24 × 3 bytes).
export function encodeSender(value: string): Uint8Array {
  // Removing invisible characters can join a letter to a combining mark.
  const name = cleanName(value).normalize('NFC')
  if (!isDefaultName(name)) {
    const bytes = new TextEncoder().encode(name)
    return Uint8Array.of(bytes.length, ...bytes)
  }
  let bits = 8n
  for (const char of name.slice(3).replaceAll('-', '')) {
    bits = (bits << 5n) | BigInt(alphabet.indexOf(char))
  }
  const bytes = new Uint8Array(8)
  new DataView(bytes.buffer).setBigUint64(0, bits)
  return bytes
}

export function decodeSender(bytes: Uint8Array): { name: string; length: number } {
  const tag = bytes[0]
  if (tag >= 0x80 && tag <= 0x8f) {
    if (bytes.length < 8) throw new Error('Incomplete alias')
    let bits = new DataView(bytes.buffer, bytes.byteOffset, 8).getBigUint64(0)
    let code = ''
    for (let i = 0; i < 12; i++) {
      code = alphabet[Number(bits & 31n)] + code
      bits >>= 5n
    }
    return { name: formatAlias(code), length: 8 }
  }
  if (!bytes.length || tag > 72 || bytes.length <= tag) throw new Error('Invalid sender length')
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  const name = decoder.decode(bytes.subarray(1, 1 + tag))
  if (cleanName(name) !== name || isDefaultName(name)) throw new Error('Non-canonical sender')
  return { name, length: 1 + tag }
}
