export interface GiftRule {
  name: string
  unit: string
  threshold: number
  note: string
}

// Both the threshold and total are whole units of the concert's original currency.
export function giftProgress(total: number, rule?: GiftRule) {
  if (!rule || !Number.isSafeInteger(rule.threshold) || rule.threshold <= 0) return
  const earned = Math.floor(total / rule.threshold)
  const progress = total % rule.threshold
  return { ...rule, earned, progress, remaining: rule.threshold - progress }
}

const regions: Record<string, string> = {
  CN: 'CNY', HK: 'HKD', TW: 'TWD', MO: 'MOP', JP: 'JPY', KR: 'KRW', US: 'USD',
  SG: 'SGD', MY: 'MYR', TH: 'THB', ID: 'IDR', PH: 'PHP', VN: 'VND', IN: 'INR',
  GB: 'GBP', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CH: 'CHF', BR: 'BRL', MX: 'MXN',
  SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', TR: 'TRY', RU: 'RUB', ZA: 'ZAR',
}
const euro = 'AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK'.split(' ')
export const currencies = [...Object.values(regions), 'EUR']

export function browserCurrency(language: string) {
  try {
    const locale = new Intl.Locale(language)
    const region = locale.region ?? (locale.language && locale.maximize().region)
    if (region) return euro.includes(region) ? 'EUR' : regions[region]
  } catch {
    // A missing or invalid locale leaves the display in the original currency.
  }
}

export function parseRate(input: string) {
  const decimal = input.trim().replace(',', '.')
  if (!/^\d{0,6}(?:\.\d{1,8})?$/.test(decimal)) return
  const rate = Number(decimal)
  return rate > 0 ? rate : undefined
}

export function estimate(amount: number, currency: string, rate: number) {
  // Round once, after conversion of the complete order, using the target minor unit.
  const converted = Number((amount * rate).toPrecision(15))
  return new Intl.NumberFormat('zh-CN', { style: 'currency', currency, currencyDisplay: 'code' }).format(converted)
}

export interface Quote {
  rate: number
  date: string
}

export interface ExchangeSettings {
  currency: string
  manual: Record<string, number>
  quotes: Record<string, Quote>
}

function validRate(value: unknown): value is number {
  return typeof value === 'number' && value > 0 && value < 1e6
}

function validDate(date: unknown): date is string {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const parsed = new Date(date)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(date)
}

export function readExchange(value?: unknown): ExchangeSettings {
  const result: ExchangeSettings = { currency: 'auto', manual: {}, quotes: {} }
  if (typeof value !== 'string') return result
  try {
    const saved: ExchangeSettings = JSON.parse(value)
    if (saved.currency === 'off' || currencies.includes(saved.currency)) result.currency = saved.currency
    for (const [pair, rate] of Object.entries(saved.manual ?? {})) {
      if (/^[A-Z]{3}\/[A-Z]{3}$/.test(pair) && validRate(rate)) result.manual[pair] = rate
    }
    for (const [pair, quote] of Object.entries(saved.quotes ?? {})) {
      if (/^[A-Z]{3}\/[A-Z]{3}$/.test(pair) && validRate(quote?.rate) && validDate(quote.date)) {
        result.quotes[pair] = { rate: quote.rate, date: quote.date }
      }
    }
  } catch {
    // Invalid currency settings must not stop the shopping lists from loading.
  }
  return result
}

export async function fetchQuote(pair: string, signal: AbortSignal): Promise<Quote> {
  const response = await fetch('https://api.frankfurter.dev/v2/rate/' + pair, {
    signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
  })
  if (!response.ok) throw new Error('Exchange rate unavailable')
  const data = await response.json()
  if (data.base + '/' + data.quote !== pair || !validRate(data.rate) || !validDate(data.date)) {
    throw new Error('Invalid exchange rate')
  }
  return { rate: data.rate, date: data.date }
}
