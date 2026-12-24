import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { createListImage } from './listImage'
import type { PurchaseScope } from './imageOrder'
import type { Plan } from './usePlanner'

// Prepare the file in advance. On iOS the native share call must run in the tap handler.
export function useImageShare(plan: Plan, sender: Ref<string>, scope: PurchaseScope = 'mine') {
  const current = shallowRef<{ file: File; url: string }>()
  const failed = ref(false)
  const retry = ref(0)
  const message = ref('')
  const order = scope === 'group' ? plan.summary : plan.me.selection.snapshot
  watch([sender, order, retry], ([name], previous, cleanup) => {
    failed.value = false
    message.value = ''
    current.value = undefined
    if (!name) return
    const job = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const file = await createListImage(plan, name, job.signal, scope)
        if (!job.signal.aborted) current.value = { file, url: URL.createObjectURL(file) }
      } catch {
        if (!job.signal.aborted) failed.value = true
      }
    }, previous[0] && name !== previous[0] ? 220 : 0)
    cleanup(() => {
      clearTimeout(timer)
      job.abort()
      if (current.value) URL.revokeObjectURL(current.value.url)
    })
  }, { immediate: true })

  const shareable = computed(() => !!current.value && typeof navigator.share === 'function'
    && navigator.canShare?.({ files: [current.value.file] }) === true)
  async function send() {
    if (!current.value) return
    message.value = ''
    try {
      await navigator.share({ files: [current.value.file] })
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) {
        message.value = '未能调起系统分享，可以保存图片后发送。'
      }
    }
  }
  return { current, failed, retry, message, shareable, send }
}
