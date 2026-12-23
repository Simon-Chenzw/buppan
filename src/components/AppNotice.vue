<script setup lang="ts">
import type { StorageStatus } from '../usePlanner'
import { applyUpdate, pwa, updateReady } from '../pwa'
import Icon from './Icon.vue'

defineProps<{ status: StorageStatus; showUpdate: boolean }>()
</script>

<template>
  <div v-if="showUpdate && updateReady && !pwa.dismissed && status !== 'unavailable'" class="update-bar" role="status">
    <Icon name="download" />新版本已就绪
    <button @click="pwa.dismissed = true">稍后</button>
    <button :disabled="status === 'saving'" @click="applyUpdate">立即更新</button>
  </div>
  <p v-else-if="pwa.enabled && !pwa.online" role="status" class="offline-note">
    {{ pwa.offline === 'ready' || pwa.offline === 'preparing' ? '离线模式' : '网络已断开，部分资源可能无法使用' }}
  </p>
</template>

<style scoped>
.update-bar {
  width: var(--list-width);
  margin: 8px auto 0;
  display: flex;
  align-items: center;
  padding: 0 12px;
  gap: 6px;
  border-radius: 14px;
  background: white;
  font-size: 14px;
  font-weight: 600;
}
.update-bar .icon, .update-bar button { color: var(--accent); }
.update-bar button { min-height: 44px; min-width: 44px; }
.update-bar button:first-of-type { margin-left: auto; color: var(--muted); }
.offline-note { text-align: center; font-size: 13px; color: var(--muted); padding-top: 5px; }
</style>
