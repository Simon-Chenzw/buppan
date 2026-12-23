import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { createListImages } from './listImage'
import type { PurchaseScope } from './purchaseImage'
import type { Plan } from './usePlanner'

function canSend(files: File[]) {
  return files.length > 0 && typeof navigator.share === 'function'
    && navigator.canShare?.({ files }) === true
}

// Prepare the files in advance. On iOS the native share call must run in the tap handler.
export function useImageShare(plan: Plan, sender: Ref<string>, scope: PurchaseScope = 'mine') {
  const pages = shallowRef<{ file: File; url: string }[]>([])
  const index = ref(0)
  const current = computed(() => pages.value[index.value])
  const failed = ref(false)
  const retry = ref(0)
  const message = ref('')
  const order = scope === 'group' ? plan.summary : plan.me.selection.snapshot
  watch([sender, order, retry], ([name], previous, cleanup) => {
    failed.value = false
    message.value = ''
    index.value = 0
    pages.value = []
    if (scope === 'mine' && !name) return
    const job = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const files = await createListImages(plan, name, job.signal, scope)
        if (job.signal.aborted) return
        if (!files.length) throw new Error('Empty list')
        pages.value = files.map(file => ({ file, url: URL.createObjectURL(file) }))
      } catch {
        if (!job.signal.aborted) failed.value = true
      }
    }, previous[0] && name !== previous[0] ? 220 : 0)
    cleanup(() => {
      clearTimeout(timer)
      job.abort()
      for (const page of pages.value) URL.revokeObjectURL(page.url)
    })
  }, { immediate: true })

  const shareable = computed(() => {
    const all = pages.value.map(page => page.file)
    if (canSend(all)) return all
    if (all.length > 1 && canSend([current.value.file])) return [current.value.file]
    return []
  })
  async function send() {
    message.value = ''
    try {
      await navigator.share({ files: shareable.value })
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) {
        message.value = '未能调起系统分享，可以保存图片后发送。'
      }
    }
  }
  return { pages, index, current, failed, retry, message, shareable, send }
}
