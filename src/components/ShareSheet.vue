<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { encode } from 'uqr'
import type { Plan } from '../usePlanner'
import { cleanName } from '../identity'
import { listImageLayout } from '../listImage'
import { encodeList, shareLink } from '../share'
import { useImageShare } from '../useImageShare'
import Icon from './Icon.vue'
import Sheet from './Sheet.vue'

const props = defineProps<{ plan: Plan; eventLabel: string; username: string; defaultName: string }>()
defineEmits<{ close: [] }>()
const { concert, currency, me } = props.plan
const { count, total, snapshot } = me.selection
const name = ref(props.username)
const sender = computed(() => cleanName(name.value) || props.defaultName)
const handoff = ref(false)
const { pages, index, current, failed, retry, message, shareable, send } = useImageShare(
  props.plan, computed(() => handoff.value ? '' : sender.value),
)
const layouts = computed(() => listImageLayout(me.selection.lines.value.length))
const layout = computed(() => layouts.value[index.value])
const imageDescription = computed(() => {
  const page = layouts.value.length > 1 ? `第 ${index.value + 1} 张，` : ''
  return `${props.eventLabel}物贩清单，${page}共 ${count.value} 件，合计 ${currency.format(total.value)}`
})
const field = useTemplateRef('field')
const notice = ref('')
const canShare = typeof navigator.share === 'function'
const link = computed(() => shareLink(location.href,
  encodeList(concert, snapshot.value, sender.value)))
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
    await navigator.share({ title: concert.name + ' 代购清单', url: link.value })
  } catch (error) {
    if (!(error instanceof Error && error.name === 'AbortError')) notice.value = '无法打开系统分享，请复制链接。'
  }
}
</script>

<template>
  <Sheet title="分享我的清单" @close="$emit('close')">
    <div class="share-panel">
      <div class="share-tabs" role="group" aria-label="分享方式">
        <button :aria-pressed="!handoff" @click="handoff = false"><Icon name="image" />清单图片</button>
        <button class="handoff-link" :aria-pressed="handoff" @click="handoff = true"><Icon name="people" />代购链接</button>
      </div>
      <label for="share-name">用户名
        <input id="share-name" v-model="name" maxlength="24" autocomplete="off" enterkeyhint="done"
          :placeholder="defaultName" aria-describedby="share-name-hint" />
      </label>
      <p id="share-name-hint">修改仅对本次分享生效，留空使用默认名。</p>
      <template v-if="handoff">
        <p>{{ eventLabel }} · {{ count }} 件 · {{ currency.format(total) }}</p>
        <img v-if="qr" class="share-qr" :src="qr" alt="扫码导入代购清单" />
        <div class="share-actions">
          <a v-if="qr" :href="qr" :download="concert.id + '-list.png'"><Icon name="download" />保存二维码</a>
          <button v-if="canShare" @click="shareLinkWithBuyer"><Icon name="share" />分享链接</button>
        </div>
      </template>
      <div v-else-if="layout" class="poster">
        <div :key="index" class="poster-window" :class="{ multiple: layouts.length > 1 }"
          :style="{ aspectRatio: layout.width + ' / ' + layout.height }">
          <img v-if="current" :src="current.url" class="list-image" :alt="imageDescription" />
          <p v-else class="progress" role="status">{{ failed ? '图片生成失败，请重试。' : '正在生成清单图片…' }}</p>
        </div>
        <div v-if="layouts.length > 1" class="pager">
          <button :disabled="!current || index === 0" @click="index--">上一张</button>
          <span aria-live="polite">{{ index + 1 }} / {{ layouts.length }}</span>
          <button :disabled="!current || index === pages.length - 1" @click="index++">下一张</button>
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
        <a :class="shareable.length ? 'cancel save-image' : 'primary share-image'"
          :href="current.url" :download="current.file.name">
          <Icon name="download" />{{ pages.length > 1 ? '保存本张' : '保存图片' }}
        </a>
        <button v-if="shareable.length" class="primary share-image" @click="send">
          <Icon name="share" />{{ shareable.length > 1 ? '分享全部图片' : pages.length > 1 ? '分享本张' : '分享图片' }}
        </button>
      </div>
      <button v-else class="primary wide" :disabled="!failed" @click="retry++">{{ failed ? '重新生成' : '正在生成…' }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
.share-panel { text-align: center; color: var(--muted); font-size: 14px; }
.share-tabs {
  display: flex;
  padding: 4px;
  background: var(--page);
  border-radius: 14px;
  margin: 2px 0 12px;
}
.share-tabs button { flex: 1; border-radius: 11px; min-height: 38px; gap: 6px; }
.share-tabs [aria-pressed=true] { background: white; color: var(--accent); box-shadow: 0 1px 5px #10386f20; }
.poster { padding: 4px 0 12px; }
.poster-window {
  width: 100%;
  max-height: clamp(180px, 90dvh - 286px, 458px);
  overflow-y: auto;
  background: var(--page);
  border-radius: 10px;
  box-shadow: 0 1px 9px #10386f1f;
}
.poster-window.multiple { max-height: clamp(150px, 90dvh - 330px, 416px); }
.list-image { display: block; width: 100%; }
.pager, .image-actions { display: flex; justify-content: center; gap: 10px; align-items: center; }
.pager button { min-height: 44px; color: var(--accent); }
.pager button:disabled { color: #8796af; }
.image-actions, .image-actions > :only-child, .wide { width: 100%; max-width: none; }
.progress { display: grid; place-items: center; height: 100%; }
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
label { display: flex; align-items: center; gap: 10px; color: #253b5c; font-weight: 600; }
input {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  min-height: 44px;
  padding: 8px 10px;
  border-radius: 12px;
  background: var(--page);
  border: 1px solid var(--line);
  font-weight: 400;
}
input:focus { outline: 2px solid var(--accent); }
input::placeholder { color: var(--muted); }
#share-name-hint { font-size: 12px; margin: 5px 0 10px; }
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
@media (max-height: 620px) {
  .share-tabs { margin: 0 0 6px; }
  #share-name-hint { margin: 3px 0 5px; }
  .share-qr { width: 156px; }
  p[role=status] { margin-top: 6px; font-size: 12px; }
}
</style>
