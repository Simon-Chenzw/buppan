<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { StorageStatus } from '../usePlanner'
import { clearOfflineCache, pwa } from '../pwa'
import Sheet from './Sheet.vue'

const props = defineProps<{ status: StorageStatus; clearData: (withCache: boolean) => Promise<void> }>()
const emit = defineEmits<{ close: [] }>()
const cacheAvailable = computed(() => !pwa.preview && 'caches' in window && pwa.offline !== 'cleared')
const cache = ref(cacheAvailable.value)
const data = ref(false)
const busy = ref(false)
const error = ref('')
const disabled = computed(() => busy.value || (!cache.value && !data.value)
  || (data.value && (props.status === 'saving' || props.status === 'unavailable')))

watch(cacheAvailable, available => {
  if (!available) cache.value = false
})

async function clear() {
  if (disabled.value) return
  busy.value = true
  error.value = ''
  const withCache = cache.value
  try {
    if (withCache) await clearOfflineCache()
    if (data.value) await props.clearData(withCache)
    else emit('close')
  } catch {
    if (withCache && pwa.offline !== 'cleared') error.value = '缓存清除失败，请重试。本机数据未改动。'
    else error.value = (withCache ? '离线缓存已清除，' : '') + '本机数据清除失败，请重试。'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Sheet title="清除缓存和数据" :busy="busy" @close="emit('close')">
    <div class="choices">
      <label>
        <input id="clear-cache" v-model="cache" type="checkbox" :disabled="busy || !cacheAvailable" />
        <span>离线缓存
          <small v-if="pwa.preview">预览版不缓存离线资源，图片按需加载。</small>
          <small v-else-if="cacheAvailable">清除应用页面和商品图片。下次联网打开时会重新下载。</small>
          <small v-else>{{ pwa.offline === 'cleared' ? '已清除离线缓存' : '此浏览器不支持离线缓存' }}</small>
        </span>
      </label>
      <label>
        <input id="clear-data" v-model="data" type="checkbox" :disabled="busy || status === 'unavailable'" />
        <span>本机数据
          <small v-if="status === 'unavailable'">本机存储不可用，请重新打开后再试。</small>
          <small v-else>删除所有场次的个人清单、朋友和代购清单，重置用户名、汇率和其他设置。</small>
        </span>
      </label>
    </div>
    <p v-if="error" class="warning" role="alert">{{ error }}</p>
    <p v-else-if="data" class="warning" role="alert">此操作无法撤销，同一浏览器下本站的其他标签页也会重置。</p>
    <p v-else-if="cache">清单和设置会保留。重新缓存前需联网使用。</p>
    <p v-else>请选择要清除的内容。</p>
    <template #footer>
      <button class="cancel" :disabled="busy" @click="emit('close')">取消</button>
      <button class="primary confirm-clear" :class="{ danger: data }" :disabled="disabled" @click="clear">
        {{ busy ? '正在清除…' : data ? (cache ? '确认全部清除' : '确认清空数据') : cache ? '确认清除缓存' : '确认清除' }}
      </button>
    </template>
  </Sheet>
</template>

<style scoped>
.choices { margin-top: 6px; border-radius: 16px; padding-inline: 14px; background: var(--page); }
label { display: flex; gap: 12px; align-items: flex-start; padding-block: 14px; cursor: pointer; font-weight: 600; }
label + label { border-top: 1px solid var(--line); }
input { width: 20px; height: 20px; margin: 2px 0 0; flex: none; accent-color: var(--accent); }
#clear-data { accent-color: #c23848; }
input:disabled + span { color: var(--muted); }
small { display: block; font-weight: 400; margin-top: 3px; }
small, p { color: var(--muted); font-size: 13px; }
p { padding: 12px 2px 16px; }
.warning { color: #b32939; }
</style>
