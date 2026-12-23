<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { encode } from 'uqr'
import type { Plan } from '../usePlanner'
import { encodeList, shareLink } from '../share'
import Icon from './Icon.vue'
import Sheet from './Sheet.vue'

const props = defineProps<{ plan: Plan; username: string }>()
defineEmits<{ close: [] }>()
const { concert, currency, selection } = props.plan
const { count, total, snapshot } = selection
const includeName = ref(false)
const field = useTemplateRef('field')
const notice = ref('')
const canShare = typeof navigator.share === 'function'
const link = computed(() => shareLink(location.href,
  encodeList(concert, snapshot.value, includeName.value ? props.username : '')))
watch(link, () => { notice.value = '' })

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
  try {
    await navigator.clipboard.writeText(link.value)
    notice.value = '链接已复制'
  } catch {
    field.value?.focus()
    field.value?.select()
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
  <Sheet title="分享清单" @close="$emit('close')">
    <div class="share-panel">
      <p>{{ concert.name }} · {{ concert.location }}站 {{ concert.day }}</p>
      <strong>{{ count }} 件 · {{ currency.format(total) }}</strong>
      <img v-if="qr" class="share-qr" :src="qr" alt="用手机相机扫码打开清单" />
      <a v-if="qr" :href="qr" :download="concert.id + '-list.png'"><Icon name="download" />保存二维码</a>
      <label v-if="username">
        <input v-model="includeName" type="checkbox" />
        <span>附上用户名「<bdi>{{ username }}</bdi>」</span>
      </label>
      <input ref="field" class="share-link" :value="link" readonly aria-label="清单分享链接" @click="field?.select()" />
      <p role="status">{{ notice || '持链接者可查看清单，修改后需重新分享。' }}</p>
    </div>
    <template #footer>
      <button v-if="canShare" class="cancel" @click="share"><Icon name="share" />系统分享</button>
      <button class="primary" :class="{ full: !canShare }" @click="copy">
        <Icon name="copy" />复制链接
      </button>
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
a, label { min-height: 44px; }
.icon { width: 18px; }
label { display: flex; align-items: center; justify-content: center; gap: 7px; color: #253b5c; overflow-wrap: anywhere; }
input[type=checkbox] { width: 18px; height: 18px; flex: none; accent-color: var(--accent); }
.share-link { background: var(--page); border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; }
.share-link:focus-visible { outline: 2px solid var(--accent); }
p[role=status] { margin: 9px 0 15px; font-size: 13px; }
.full { width: 100%; max-width: none; }
@media (max-height: 620px) {
  strong { margin: 0 0 4px; font-size: 18px; }
  a, label { min-height: 38px; }
  .share-link { padding: 7px 10px; }
  p[role=status] { margin: 6px 0 10px; font-size: 12px; }
}
</style>
