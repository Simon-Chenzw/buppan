// Each of 12 symbols carries 5 random bits. Only the public alias needs to be
// stored or shared. No device properties or cross-site identifier are needed.
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

export function randomName() {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  const code = Array.from(bytes, byte => alphabet[byte & 31]).join('')
  return `同好-${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`
}

export function isDefaultName(value: unknown): value is string {
  return typeof value === 'string' && /^同好(?:-[2-9A-HJ-NP-Z]{4}){3}$/.test(value)
}

export function cleanName(value: string) {
  // Legacy links and HTML maxlength both count UTF-16 code units. Avoid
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
