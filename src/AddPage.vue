<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import { concerts } from './events'
import { friendCandidates, previewList, type ImportPreview } from './importList'
import { LIST_HASH } from './share'
import type { Person } from './useGroup'
import type { Plan } from './usePlanner'
import Icon from './components/Icon.vue'
import ScanSheet from './components/ScanSheet.vue'

const { plan } = defineProps<{ plan: Plan }>()
const emit = defineEmits<{ back: []; manual: [name: string, friend?: Person]; import: [preview: ImportPreview] }>()
const name = ref('')
const fallback = computed(() => {
  const taken = new Set(plan.friends.value.flatMap(p => [p.name, p.source]))
  for (let i = 1; ; i++) {
    const alias = '朋友 ' + String(i).padStart(2, '0')
    if (!taken.has(alias) && !plan.hasNewDraft(alias)) return alias
  }
})
const proposed = computed(() => name.value.trim() || fallback.value)
const matches = computed(() => friendCandidates(plan.friends.value, proposed.value))
const alternate = computed(() => plan.suggestName(proposed.value))
const nameError = computed(() => matches.value.length ? '' : plan.nameError(proposed.value))
const text = ref('')
const scanning = ref(false)
const reading = ref(false)
const error = ref('')
const textError = ref('')
const picker = useTemplateRef('picker')
let disposed = false

function startManual() {
  if (!reading.value && !matches.value.length && !nameError.value) emit('manual', proposed.value)
}

function clearErrors() {
  error.value = ''
  textError.value = ''
}

function preview(input: string, method: 'qr' | 'text') {
  clearErrors()
  try {
    emit('import', previewList(input, concerts, plan.concert))
  } catch (e) {
    const message = e instanceof Error ? e.message : '无法读取清单，请重新获取。'
    if (method === 'text') textError.value = message
    else error.value = message
  }
}

function acceptQr(value: string) {
  scanning.value = false
  const code = value.trim()
  if (!code.includes(LIST_HASH) && !/^[\w-]+$/.test(code)) {
    error.value = '这个二维码不含清单，请使用朋友的个人分享图或代购二维码。'
    return
  }
  preview(code, 'qr')
}

async function readImage(blob: Blob) {
  if (disposed) return
  reading.value = true
  clearErrors()
  try {
    const { readImageQr } = await import('./readQr')
    const value = await readImageQr(blob)
    if (disposed) return
    if (value) acceptQr(value)
    else error.value = '未找到清单二维码，请换一张清晰的分享图，或截取二维码后重试。'
  } catch (e) {
    error.value = e instanceof Error && !(e instanceof TypeError) ? e.message : '图片识别失败，请换一张图片或输入清单链接。'
  } finally {
    reading.value = false
  }
}

function chooseImage() {
  const input = picker.value
  const file = input?.files?.[0]
  if (!input || !file) return
  input.value = ''
  void readImage(file)
}

async function pasteImage() {
  clearErrors()
  if (!navigator.clipboard?.read) {
    error.value = '浏览器不支持直接读取剪贴板。请在下方输入框粘贴图片，或从相册选择。'
    return
  }
  reading.value = true
  try {
    const items = await navigator.clipboard.read()
    for (const item of items) {
      const type = item.types.find(t => t.startsWith('image/'))
      if (type) return await readImage(await item.getType(type))
    }
    error.value = '剪贴板中没有图片，请先复制朋友的分享图。'
  } catch {
    error.value = '无法读取剪贴板，请在输入框粘贴图片，或从相册选择。'
  } finally {
    reading.value = false
  }
}

function onPaste(event: ClipboardEvent) {
  if (document.querySelector('dialog[open]') || reading.value) return
  const image = Array.from(event.clipboardData?.files ?? []).find(file => file.type.startsWith('image/'))
  if (!image) return
  event.preventDefault()
  void readImage(image)
}

function submit(event: Event) {
  if (event instanceof KeyboardEvent && event.isComposing) return
  event.preventDefault()
  if (text.value.trim() && !reading.value) preview(text.value.trim(), 'text')
}

onMounted(() => document.addEventListener('paste', onPaste))
onUnmounted(() => {
  disposed = true
  document.removeEventListener('paste', onPaste)
})
</script>

<template>
  <main class="add-page">
    <header>
      <div class="add-nav">
        <button class="back" @click="emit('back')"><Icon name="next" />代购清单</button>
        <h1>添加清单</h1>
      </div>
    </header>
    <div class="add-body">
      <p class="event">{{ plan.concert.fullName }}</p>
      <form class="manual-form" @submit.prevent="startManual">
        <label for="member-name">朋友称呼<small>选填</small></label>
        <input id="member-name" v-model="name" maxlength="24" autocomplete="off" enterkeyhint="go"
          :placeholder="'留空将使用「' + fallback + '」'" :aria-invalid="!!nameError" />
        <p v-if="nameError" role="alert">{{ nameError }}</p>
        <template v-if="matches.length">
          <p>本场已有同名朋友。可以补选，或另建一份清单。</p>
          <button v-for="friend in matches" :key="friend.id" type="button" class="existing" :disabled="reading"
            @click="emit('manual', friend.name, friend)">
            <bdi>{{ friend.name }}</bdi>
            <small>{{ friend.selection.count.value }} 件 · {{ plan.currency.format(friend.selection.total.value) }}</small>
            <span>补选</span>
          </button>
          <button type="button" class="separate" :disabled="reading" @click="emit('manual', alternate)">
            <span>另建「<bdi>{{ alternate }}</bdi>」的清单</span>
          </button>
        </template>
        <button v-else class="primary manual" :disabled="reading || !!nameError">
          <Icon name="bag" />{{ plan.hasNewDraft(proposed) ? '继续帮朋友选购' : '帮朋友选购' }}
        </button>
      </form>
      <section>
        <h2>导入朋友的清单</h2>
        <div class="methods">
          <button :disabled="reading" aria-haspopup="dialog" @click="clearErrors(); scanning = true">
            <Icon name="scan" />扫码
          </button>
          <button :disabled="reading" @click="pasteImage"><Icon name="clipboard" />粘贴图片</button>
          <button :disabled="reading" @click="picker?.click()"><Icon name="image" />选择图片</button>
        </div>
        <input ref="picker" hidden type="file" accept="image/*" @change="chooseImage" />
        <p v-if="reading" role="status">正在识别图片…</p>
        <p v-else-if="error" role="alert">{{ error }}</p>
      </section>
      <form @submit="submit">
        <label for="list-link">清单链接或 Token</label>
        <textarea id="list-link" v-model="text" rows="2" placeholder="粘贴完整链接，或输入本场 Token"
          autocapitalize="off" autocomplete="off" spellcheck="false" enterkeyhint="go"
          :aria-invalid="!!textError" :aria-describedby="textError ? 'link-error' : undefined"
          @keydown.enter.exact="submit" @input="clearErrors" />
        <p v-if="textError" id="link-error" role="alert">{{ textError }}</p>
        <button class="primary" :disabled="reading || !text.trim()" aria-haspopup="dialog">核对清单</button>
      </form>
    </div>
    <ScanSheet v-if="scanning" @close="scanning = false" @result="acceptQr" />
  </main>
</template>

<style scoped>
.add-page { flex: 1; background: white; color: #152239; }
header { padding-top: env(safe-area-inset-top); border-bottom: 1px solid #e9edf3; }
.add-nav, .add-body { width: min(540px, var(--list-width)); margin-inline: auto; }
.add-nav { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; min-height: 54px; }
.back { justify-self: start; min-height: 44px; color: var(--accent-dark); font-size: 14px; gap: 3px; }
.back .icon { transform: rotate(180deg); width: 16px; }
h1 { font-size: 18px; }
.add-body { padding-bottom: calc(24px + env(safe-area-inset-bottom)); }
.event { color: var(--muted); font-size: 14px; margin-block: 18px 10px; }
.manual-form { margin-top: 22px; }
.manual-form label { display: flex; align-items: center; justify-content: space-between; }
.manual-form small { color: var(--muted); font-weight: 400; }
.manual-form p { color: var(--muted); margin-bottom: 10px; font-size: 14px; }
.manual-form .manual { min-height: 48px; font-size: 16px; }
.existing, .separate { width: 100%; min-height: 46px; border-radius: 12px; color: var(--accent-dark); }
.existing { padding: 8px 12px; background: var(--page); margin-bottom: 6px; }
.existing bdi { flex: 1; text-align: left; overflow-wrap: anywhere; color: #152239; }
.separate { overflow-wrap: anywhere; }
section { border-top: 1px solid var(--line); padding-top: 22px; }
section, form { margin-top: 26px; }
h2, label { font-size: 16px; font-weight: 650; }
.methods { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 12px; }
.methods button { flex-direction: column; border: 1px solid var(--line); border-radius: 14px; min-height: 84px; font-size: 14px; }
.methods .icon { width: 26px; height: 26px; stroke-width: 1.8; color: var(--accent); }
section p { color: var(--muted); margin-top: 10px; font-size: 14px; }
p[role=alert] { color: #aa392b; }
textarea, #member-name { display: block; width: 100%; padding: 12px; margin: 10px 0; background: #f6f8fb; border: 1px solid #dde4ee; border-radius: 12px; font: inherit; font-size: 16px; color: inherit; }
textarea { margin-bottom: 14px; resize: vertical; }
textarea:focus, #member-name:focus { outline: 2px solid var(--accent); }
textarea[aria-invalid=true], #member-name[aria-invalid=true] { border-color: #aa392b; }
#link-error { font-size: 14px; margin: -6px 0 12px; }
textarea::placeholder, #member-name::placeholder { font-size: 14px; color: var(--muted); }
.primary { width: 100%; max-width: none; min-height: 46px; background: var(--accent); }
button:disabled { color: var(--secondary, #637085); background: #eff2f7; cursor: default; }
@media (max-height: 650px) {
  .event { margin-top: 10px; }
  section, form, .manual-form { margin-top: 16px; }
  section { padding-top: 14px; }
  .methods button { min-height: 72px; }
}
</style>
