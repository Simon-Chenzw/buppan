<script setup lang="ts">
import { onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import Sheet from './Sheet.vue'

const emit = defineEmits<{ close: []; result: [value: string] }>()
const video = useTemplateRef('video')
const error = ref('')
const ready = ref(false)
let stream: MediaStream | undefined
let timer: number | undefined
let stopped = false

function stop() {
  stopped = true
  window.clearTimeout(timer)
  stream?.getTracks().forEach(track => track.stop())
  if (video.value) video.value.srcObject = null
}

function close() {
  stop()
  emit('close')
}

function visibilityChanged() {
  if (document.hidden) close()
}

async function start() {
  if (!navigator.mediaDevices?.getUserMedia) {
    error.value = '当前浏览器无法使用相机，请返回选择图片或输入清单链接。'
    return
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } })
    // Permission may have been granted after the user left the page.
    if (stopped || !video.value) return stop()
    stream.getVideoTracks()[0]?.addEventListener('ended', close, { once: true })
    video.value.srcObject = stream
    await video.value.play()
    const { readVideoQr } = await import('../readQr')
    if (stopped) return
    ready.value = true
    const canvas = document.createElement('canvas')
    function scan() {
      if (stopped || !video.value) return
      try {
        const value = readVideoQr(video.value, canvas)
        if (value) {
          stop()
          emit('result', value)
        } else timer = window.setTimeout(scan, 200)
      } catch {
        stop()
        error.value = '无法识别相机画面，请返回选择图片。'
      }
    }
    scan()
  } catch (e) {
    if (stopped) return
    stop()
    error.value = e instanceof DOMException && e.name === 'NotAllowedError'
      ? '未获得相机权限。请在浏览器中允许相机访问，或返回选择图片。'
      : '无法启动扫码，请返回选择图片或输入清单链接。'
  }
}

onMounted(() => {
  document.addEventListener('visibilitychange', visibilityChanged)
  window.addEventListener('pagehide', close)
  void start()
})
onUnmounted(() => {
  stop()
  document.removeEventListener('visibilitychange', visibilityChanged)
  window.removeEventListener('pagehide', close)
})
</script>

<template>
  <Sheet title="扫码添加" @close="close">
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-else>
      <div class="finder">
        <video ref="video" muted playsinline aria-label="相机预览" />
      </div>
      <p role="status">{{ ready ? '将朋友的清单二维码对准取景框' : '正在打开相机…' }}</p>
    </template>
  </Sheet>
</template>

<style scoped>
.finder { position: relative; margin: 6px auto 0; width: min(100%, 52dvh, 380px); }
video { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; background: #101b2b; border-radius: 16px; }
.finder::after { position: absolute; content: ""; inset: 9%; border: 2px solid #fffd; border-radius: 14px; }
p { padding: 14px 0 22px; color: var(--muted); text-align: center; }
</style>
