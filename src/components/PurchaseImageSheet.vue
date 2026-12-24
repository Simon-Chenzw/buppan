<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import type { PurchaseScope } from '../imageOrder'
import { purchaseImageLayout, renderPurchaseImage } from '../purchaseImage'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'
import Sheet from './Sheet.vue'

const props = defineProps<{ plan: Plan; scope: PurchaseScope }>()
defineEmits<{ close: [] }>()
const title = props.scope === 'group' ? '合并采购图' : '个人采购图'
const order = purchaseImageLayout(props.plan, props.scope)
const image = ref<{ name: string; url: string }>()
const description = `${order.show} · ${title}，共 ${order.orderCount} 件，合计 ${order.currency.format(order.orderTotal)}`
const failed = ref(false)
const job = new AbortController()

async function generate() {
  if (!order.items.length) return
  failed.value = false
  try {
    const file = await renderPurchaseImage(order, job.signal)
    if (!job.signal.aborted) image.value = { name: file.name, url: URL.createObjectURL(file) }
  } catch {
    if (!job.signal.aborted) failed.value = true
  }
}

onMounted(generate)
onUnmounted(() => {
  job.abort()
  if (image.value) URL.revokeObjectURL(image.value.url)
})
</script>

<template>
  <Sheet class="purchase-sheet" :title="title" @close="$emit('close')">
    <div v-if="order.items.length" class="preview" :style="{ aspectRatio: order.width + ' / ' + order.height }">
      <img v-if="image" class="purchase-image" :src="image.url" :alt="description" />
      <p v-else role="status">{{ failed ? '图片生成失败，请重试。' : '正在生成采购图…' }}</p>
    </div>
    <p v-else>还没有选购商品</p>
    <template v-if="order.items.length" #footer>
      <div class="export">
        <div v-if="image" class="actions">
          <a class="cancel" :href="image.url" target="_blank" rel="noopener"><Icon name="zoom" />查看原图</a>
          <a class="primary save-image" :download="image.name" :href="image.url">
            <Icon name="download" />保存图片
          </a>
        </div>
        <button v-else class="primary retry" :disabled="!failed" @click="generate">
          {{ failed ? '重新生成' : '正在生成…' }}
        </button>
        <p v-if="image" class="hint">长按图片可存入相册</p>
      </div>
    </template>
  </Sheet>
</template>

<style scoped>
.purchase-sheet :deep(.sheet-content) { display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
.purchase-sheet :deep(header) { gap: 6px; }
.purchase-sheet :deep(footer) { padding-block: 10px; }
.preview {
  width: 100%;
  min-height: 0;
  color: var(--muted);
  border-radius: 10px;
  overflow-y: auto;
  overscroll-behavior: contain;
  margin-bottom: 8px;
}
.preview > p { display: grid; height: 100%; place-items: center; }
.purchase-image { display: block; width: 100%; -webkit-touch-callout: default; }
.export, .retry { width: 100%; max-width: none; }
.hint { margin-top: 7px; text-align: center; font-size: 13px; color: var(--muted); }
.actions { display: flex; align-items: center; gap: 10px; }
.actions a { flex: 1; }
.actions .icon { width: 18px; }
@media (orientation: portrait) and (max-width: 640px) {
  .purchase-sheet :deep(.sheet) { max-height: calc(100dvh - env(safe-area-inset-top) - 8px); }
}
@media (max-height: 560px) {
  .actions a { min-height: 42px; }
}
@media (max-height: 640px), (hover: hover) {
  .hint { display: none; }
}
</style>
