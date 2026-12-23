<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { purchaseImagePages, renderPurchaseImage, type PurchaseScope } from '../purchaseImage'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'
import Sheet from './Sheet.vue'

const props = defineProps<{ plan: Plan; scope: PurchaseScope }>()
defineEmits<{ close: [] }>()
const title = props.scope === 'group' ? '合并采购图' : '个人采购图'
const pages = purchaseImagePages(props.plan, props.scope)
const images = ref<{ name: string; url: string }[]>([])
const index = ref(0)
const page = computed(() => pages[index.value])
const image = computed(() => images.value[index.value])
const failed = ref(false)
const job = new AbortController()

// Show the first page immediately, then prepare the rest one canvas at a time.
async function generate() {
  failed.value = false
  try {
    while (images.value.length < pages.length) {
      const file = await renderPurchaseImage(pages[images.value.length], job.signal)
      if (job.signal.aborted) return
      images.value.push({ name: file.name, url: URL.createObjectURL(file) })
    }
  } catch {
    if (!job.signal.aborted) failed.value = true
  }
}

onMounted(generate)
onUnmounted(() => {
  job.abort()
  images.value.forEach(img => URL.revokeObjectURL(img.url))
})
</script>

<template>
  <Sheet class="purchase-sheet" :title="title" @close="$emit('close')">
    <template v-if="pages.length > 1" #actions>
      <div class="pager">
        <button aria-label="上一张" :disabled="!index" @click="index--"><Icon name="next" /></button>
        <span aria-live="polite">{{ index + 1 }} / {{ pages.length }}</span>
        <button aria-label="下一张" :disabled="index === pages.length - 1" @click="index++"><Icon name="next" /></button>
      </div>
    </template>
    <div v-if="page" :key="index" class="preview" :style="{ aspectRatio: page.width + ' / ' + page.height }">
      <img v-if="image" class="purchase-image" :src="image.url"
        :alt="page.show + title + '，第 ' + (index + 1) + ' 张，全单 ' + page.orderCount + ' 件，' + page.currency.format(page.orderTotal)" />
      <p v-else role="status">{{ failed ? '图片生成失败，请重试。' : '正在生成采购图…' }}</p>
    </div>
    <p v-else>还没有选购商品</p>
    <template v-if="page" #footer>
      <div class="export">
        <div v-if="image" class="actions">
          <a class="cancel" :href="image.url" target="_blank" rel="noopener"><Icon name="zoom" />查看原图</a>
          <a class="primary save-image" :download="image.name" :href="image.url">
            <Icon name="download" />{{ pages.length > 1 ? '保存本张' : '保存图片' }}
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
.purchase-sheet :deep(.sheet-content) { display: flex; flex-direction: column; }
.purchase-sheet :deep(header) { gap: 6px; }
.purchase-sheet :deep(footer) { padding-block: 10px; }
.preview {
  display: grid;
  place-items: center;
  width: 100%;
  min-height: 0;
  color: var(--muted);
  border-radius: 10px;
  overflow: auto;
  margin-bottom: 8px;
}
.purchase-image { display: block; width: 100%; -webkit-touch-callout: default; }
.export, .retry { width: 100%; max-width: none; }
.hint { margin-top: 7px; text-align: center; font-size: 13px; color: var(--muted); }
.pager { display: flex; align-items: center; margin-block: -6px; color: var(--muted); font-size: 14px; white-space: nowrap; }
.pager button { width: 44px; height: 44px; color: var(--accent); }
.pager button:first-child .icon { transform: rotate(180deg); }
.pager button:disabled { color: #899cb8; }
.actions { display: flex; align-items: center; gap: 10px; }
.actions a { flex: 1; }
.actions .icon { width: 18px; }
@media (orientation: portrait), (min-height: 660px) {
  .preview { grid-template-rows: minmax(0, 1fr); }
  .purchase-image { height: 100%; object-fit: contain; }
}
@media (orientation: portrait) and (max-width: 640px) {
  .purchase-sheet :deep(.sheet) { max-height: calc(100dvh - env(safe-area-inset-top) - 8px); }
}
@media (max-height: 560px) {
  .preview { max-width: 90dvh; margin-inline: auto; }
  .actions a { min-height: 42px; }
}
@media (max-height: 640px), (hover: hover) {
  .hint { display: none; }
}
</style>
