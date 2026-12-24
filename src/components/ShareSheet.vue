<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import type { Plan } from '../usePlanner'
import type { PurchaseScope } from '../imageOrder'
import { encode } from 'uqr'
import { shareLink } from '../share'
import { useImageShare } from '../useImageShare'
import Icon from './Icon.vue'
import Sheet from './Sheet.vue'
import UsernameField from './UsernameField.vue'

const props = defineProps<{
  plan: Plan
  scope: PurchaseScope
  username: string
  defaultName: string
  unavailable: boolean
}>()
defineEmits<{ close: []; rename: [name: string] }>()
const { concert, currency, me, orders, summary } = props.plan
const grouped = props.scope === 'group'
const { count, total, snapshot } = me.selection
const sender = computed(() => props.username || props.defaultName)
const handoff = ref(false)
const { current, failed, retry, message, shareable, send } = useImageShare(
  props.plan, computed(() => handoff.value ? '' : sender.value), props.scope,
)
const windowEl = useTemplateRef('posterWindow')
const moreBelow = ref(false)
function checkScroll() {
  const el = windowEl.value
  moreBelow.value = !!el && el.scrollTop + el.clientHeight < el.scrollHeight - 2
}
watch(windowEl, (el, _, cleanup) => {
  if (!el) return
  const observer = new ResizeObserver(checkScroll)
  observer.observe(el)
  cleanup(() => observer.disconnect())
})
const imageDescription = computed(() => {
  const items = grouped ? summary.value : { count: count.value, total: total.value }
  const title = grouped ? `代购汇总，代购人 ${sender.value}` : sender.value + '的清单'
  return `${concert.fullName} · ${title}，共 ${items.count} 件，合计 ${currency.format(items.total)}`
})
const field = useTemplateRef('field')
const notice = ref('')
const canShare = typeof navigator.share === 'function'
const link = computed(() => shareLink(location.origin, concert, snapshot.value, sender.value))
watch([sender, handoff], () => {
  notice.value = ''
  field.value?.scrollTo({ left: 0 })
})

// Touch and trackpads scroll natively. Only capture primary mouse drags.
let dragOrigin = 0
function startDrag(event: PointerEvent) {
  const el = field.value
  if (!el || event.pointerType !== 'mouse' || event.button !== 0) return
  event.preventDefault()
  el.focus({ preventScroll: true })
  dragOrigin = el.scrollLeft + event.clientX
  el.setPointerCapture(event.pointerId)
}

function drag(event: PointerEvent) {
  const el = field.value
  if (event.pointerType === 'mouse' && el?.hasPointerCapture(event.pointerId)) {
    el.scrollLeft = dragOrigin - event.clientX
  }
}

// Render at an integer scale, with a four-module quiet zone for phone cameras.
const qr = computed(() => {
  const { data, size } = encode(link.value, { ecc: 'M', border: 4 })
  const canvas = document.createElement('canvas')
  const scale = Math.ceil(800 / size)
  canvas.width = canvas.height = scale * size
  const context = canvas.getContext('2d')
  if (!context) return
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#0c1a30'
  data.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) context.fillRect(x * scale, y * scale, scale, scale)
  }))
  return canvas.toDataURL()
})

async function copy() {
  const url = link.value
  try {
    await navigator.clipboard.writeText(url)
    if (url === link.value) notice.value = '链接已复制'
  } catch {
    if (url !== link.value) return
    if (field.value) {
      field.value.focus({ preventScroll: true })
      window.getSelection()?.selectAllChildren(field.value)
    }
    notice.value = '请长按上方链接复制'
  }
}

async function shareLinkWithBuyer() {
  try {
    await navigator.share({ title: concert.fullName + ' · 代购清单', url: link.value })
  } catch (error) {
    if (!(error instanceof Error && error.name === 'AbortError')) notice.value = '无法打开系统分享，请复制链接。'
  }
}
</script>

<template>
  <Sheet class="share-sheet" :class="{ 'showing-poster': !handoff }"
    :title="grouped ? '代购分享图' : '分享我的清单'" @close="$emit('close')">
    <div class="share-panel">
      <p v-if="grouped" class="scope">
        {{ orders.some(order => order.id === me.id) ? '含我的清单' : '仅朋友的清单' }} · 仅显示你的用户名
      </p>
      <div v-else class="share-tabs" role="group" aria-label="分享方式">
        <button :aria-pressed="!handoff" @click="handoff = false"><Icon name="image" />分享图</button>
        <button class="handoff-link" :aria-pressed="handoff" @click="handoff = true"><Icon name="people" />代购链接</button>
      </div>
      <UsernameField autosave :model-value="username" :default-name="defaultName" :unavailable="unavailable"
        @update:model-value="$emit('rename', $event)" />
      <template v-if="handoff">
        <p>{{ concert.fullName }} · {{ count }} 件 · {{ currency.format(total) }}</p>
        <img v-if="qr" class="share-qr" :src="qr" alt="个人清单二维码" />
        <div class="share-actions">
          <a v-if="qr" :href="qr" :download="concert.id + '-list-qr.png'"><Icon name="download" />保存二维码</a>
          <button v-if="canShare" @click="shareLinkWithBuyer"><Icon name="share" />分享链接</button>
        </div>
      </template>
      <div v-else class="poster">
        <div ref="posterWindow" class="poster-window" :class="{ 'more-below': current && moreBelow }"
          @scroll="checkScroll">
          <img v-if="current" :src="current.url" class="list-image" :alt="imageDescription" @load="checkScroll" />
          <p v-else class="progress" role="status">{{ failed ? '图片生成失败，请重试。' : '正在生成清单图片…' }}</p>
        </div>
        <p v-if="message" role="alert">{{ message }}</p>
      </div>
    </div>
    <template #footer>
      <div v-if="handoff" class="link-panel">
        <div class="link-row">
          <div ref="field" class="share-link" role="textbox" aria-readonly="true" aria-label="清单分享链接"
            tabindex="0" dir="ltr" @pointerdown="startDrag" @pointermove="drag">{{ link }}</div>
          <button class="primary copy-link" @click="copy"><Icon name="copy" />复制链接</button>
        </div>
        <p role="status">{{ notice || '对方打开后可导入代购清单，修改后需重新发送。' }}</p>
      </div>
      <div v-else-if="current" class="image-actions">
        <a v-if="!shareable" class="cancel" :href="current.url" target="_blank" rel="noopener">
          <Icon name="zoom" />查看原图
        </a>
        <a class="save-image" :class="shareable ? 'cancel' : 'primary'"
          :href="current.url" :download="current.file.name">
          <Icon name="download" />保存图片
        </a>
        <button v-if="shareable" class="primary share-image" @click="send">
          <Icon name="share" />分享图片
        </button>
      </div>
      <button v-else class="primary wide" :disabled="!failed" @click="retry++">{{ failed ? '重新生成' : '正在生成…' }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
.share-sheet :deep(header) { gap: 6px; }
.share-sheet :deep(footer) { padding-block: 10px; }
.share-panel { text-align: center; color: var(--muted); font-size: 14px; }
.share-panel > p { overflow-wrap: anywhere; }
.scope { text-align: left; margin: -2px 0 9px; font-size: 13px; }
.share-tabs {
  display: flex;
  padding: 4px;
  background: var(--page);
  border-radius: 14px;
  margin: 2px 0 12px;
}
.share-tabs button { flex: 1; border-radius: 11px; min-height: 38px; gap: 6px; }
.share-tabs [aria-pressed=true] { background: white; color: var(--accent); box-shadow: 0 1px 5px #10386f20; }
.showing-poster :deep(.sheet-content), .showing-poster .share-panel, .poster {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.showing-poster .share-panel > :not(.poster) { flex: none; }
.poster { padding: 4px 0 12px; min-height: 160px; }
.poster-window {
  width: 100%;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--page);
  border-radius: 10px;
  box-shadow: 0 1px 9px #10386f1f;
}
.more-below { mask-image: linear-gradient(black calc(100% - 24px), transparent); }
.list-image { display: block; width: 100%; -webkit-touch-callout: default; }
.image-actions { display: flex; gap: 10px; width: 100%; }
.image-actions > * { flex: 1; max-width: none; }
.wide { width: 100%; max-width: none; }
.progress { display: grid; place-items: center; min-height: min(42dvh, 380px); }
[role=alert] { color: #b83333; margin-top: 8px; }
.share-qr {
  display: block;
  width: min(100%, clamp(190px, 31dvh, 260px));
  margin: 6px auto 0;
  border: 1px solid var(--line);
  border-radius: 14px;
  image-rendering: pixelated;
}
.share-actions { display: flex; justify-content: center; gap: 24px; color: var(--accent); }
.share-actions button, a { min-height: 44px; }
.icon { width: 18px; }
.link-panel { width: 100%; min-width: 0; }
.link-row { display: flex; gap: 8px; }
.copy-link {
  flex: none;
  width: auto;
  min-height: 44px;
  padding: 0 12px;
  gap: 5px;
  font-size: 14px;
  border-radius: 12px;
}
.share-link {
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  white-space: nowrap;
  text-align: left;
  font-size: 16px;
  line-height: 22px;
  color: #192943;
  background: var(--page);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 10px 12px;
  cursor: grab;
  scrollbar-width: thin;
}
.share-link:active { cursor: grabbing; }
.share-link:focus-visible { outline: 2px solid var(--accent); }
p[role=status] { margin-top: 8px; color: var(--muted); text-align: center; font-size: 13px; }
@media (orientation: portrait) and (max-width: 640px) {
  .showing-poster :deep(.sheet) { max-height: calc(100dvh - env(safe-area-inset-top) - 8px); }
}
@media (max-height: 620px) {
  .share-tabs { margin: 0 0 6px; }
  .share-qr { width: 156px; }
  p[role=status] { margin-top: 6px; font-size: 12px; }
}
</style>
