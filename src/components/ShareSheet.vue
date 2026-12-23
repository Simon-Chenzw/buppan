<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { encode } from 'uqr'
import type { Plan } from '../usePlanner'
import { cleanName } from '../identity'
import { encodeList, shareLink } from '../share'
import Icon from './Icon.vue'
import Sheet from './Sheet.vue'

const props = defineProps<{ plan: Plan; username: string; defaultName: string }>()
defineEmits<{ close: [] }>()
const { concert, currency, me } = props.plan
const { count, total, snapshot } = me.selection
const name = ref(props.username)
const sender = computed(() => cleanName(name.value) || props.defaultName)
const field = useTemplateRef('field')
const notice = ref('')
const canShare = typeof navigator.share === 'function'
const link = computed(() => shareLink(location.href,
  encodeList(concert, snapshot.value, sender.value)))
watch(link, () => {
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

async function share() {
  try {
    await navigator.share({ title: concert.name + ' 物贩清单', url: link.value })
  } catch (error) {
    if (!(error instanceof Error && error.name === 'AbortError')) notice.value = '无法打开系统分享，请复制链接。'
  }
}
</script>

<template>
  <Sheet title="分享我的清单" @close="$emit('close')">
    <div class="share-panel">
      <p>{{ concert.name }} · {{ concert.location }}站 {{ concert.day }}</p>
      <strong>{{ count }} 件 · {{ currency.format(total) }}</strong>
      <label for="share-name">用户名
        <input id="share-name" v-model="name" maxlength="24" autocomplete="off" enterkeyhint="done"
          :placeholder="defaultName" aria-describedby="share-name-hint" />
      </label>
      <p id="share-name-hint">可填写本次分享的用户名，留空使用默认名。</p>
      <img v-if="qr" class="share-qr" :src="qr" alt="用手机相机扫码打开清单" />
      <div class="share-actions">
        <a v-if="qr" :href="qr" :download="concert.id + '-list.png'"><Icon name="download" />保存二维码</a>
        <button v-if="canShare" @click="share"><Icon name="share" />系统分享</button>
      </div>
    </div>
    <template #footer>
      <div class="link-panel">
        <div class="link-row">
          <div ref="field" class="share-link" role="textbox" aria-readonly="true" aria-label="清单分享链接"
            tabindex="0" dir="ltr" @pointerdown="startDrag" @pointermove="drag">{{ link }}</div>
          <button class="primary copy-link" @click="copy"><Icon name="copy" />复制链接</button>
        </div>
        <p role="status">{{ notice || '持链接者可查看清单，修改后需重新分享。' }}</p>
      </div>
    </template>
  </Sheet>
</template>

<style scoped>
.share-panel { text-align: center; color: var(--muted); font-size: 14px; }
strong { display: block; font-size: 20px; color: var(--accent); margin: 3px 0 10px; }
.share-qr {
  display: block;
  width: min(100%, clamp(190px, 31dvh, 260px));
  margin: auto;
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
  strong { margin: 0 0 4px; font-size: 18px; }
  #share-name-hint { margin: 3px 0 5px; }
  .share-qr { width: 162px; }
  p[role=status] { margin-top: 6px; font-size: 12px; }
}
</style>
