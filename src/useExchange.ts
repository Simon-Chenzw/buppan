import { computed, onScopeDispose, ref, watch, type ComputedRef } from 'vue'
import { browserCurrency, estimate, fetchQuote, parseRate, type ExchangeSettings } from './checkout'

export function useExchange(base: string, settings: ExchangeSettings, total: ComputedRef<number>) {
  const detected = browserCurrency(navigator.language)
  const choice = ref(settings.currency)
  const target = computed(() => choice.value === 'auto' ? detected : choice.value)
  const pair = computed(() => {
    const code = target.value
    return code && code !== 'off' && code !== base ? base + '/' + code : ''
  })
  const editing = ref(false)
  const manual = ref(false)
  const input = ref('')
  const quote = computed(() => settings.quotes[pair.value])
  const online = ref(navigator.onLine)
  const loading = ref(false)
  const failed = ref(false)
  const refreshId = ref(0)
  const rate = computed(() => manual.value ? parseRate(input.value) : quote.value?.rate)
  function convert(amount: number) {
    return pair.value && rate.value && target.value ? estimate(amount, target.value, rate.value) : ''
  }
  const converted = computed(() => convert(total.value))

  function resetRate() {
    const saved = settings.manual[pair.value]
    manual.value = !!saved
    input.value = saved ? saved.toFixed(8).replace(/\.?0+$/, '') : ''
  }
  watch(pair, resetRate, { immediate: true, flush: 'sync' })

  function networkChanged() {
    online.value = navigator.onLine
  }
  window.addEventListener('online', networkChanged)
  window.addEventListener('offline', networkChanged)
  onScopeDispose(() => {
    window.removeEventListener('online', networkChanged)
    window.removeEventListener('offline', networkChanged)
  })
  // Show the last successful quote immediately and revalidate when the pair or connection changes.
  const request = computed(() => !manual.value && (total.value > 0 || editing.value) ? pair.value : '')
  watch([request, refreshId, online], async ([key], _, onCleanup) => {
    failed.value = !online.value
    loading.value = false
    if (!key || !online.value) return
    const controller = new AbortController()
    let cancelled = false
    const timeout = setTimeout(() => controller.abort(), 7000)
    onCleanup(() => {
      cancelled = true
      clearTimeout(timeout)
      controller.abort()
    })
    loading.value = true
    try {
      const next = await fetchQuote(key, controller.signal)
      if (!cancelled) settings.quotes[key] = next
    } catch {
      if (!cancelled) failed.value = true
    } finally {
      clearTimeout(timeout)
      if (!cancelled) loading.value = false
    }
  }, { immediate: true })

  function close(save: boolean) {
    if (save) {
      if (pair.value && manual.value && !rate.value) return
      settings.currency = choice.value
      if (manual.value && rate.value) settings.manual[pair.value] = rate.value
      else delete settings.manual[pair.value]
    } else {
      choice.value = settings.currency
      resetRate()
    }
    editing.value = false
  }

  return {
    base, detected, choice, target, pair, editing, manual, input, quote, loading, failed, rate,
    convert, converted, refresh: () => refreshId.value++, close,
  }
}

export type Exchange = ReturnType<typeof useExchange>
