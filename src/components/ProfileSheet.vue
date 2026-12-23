<script setup lang="ts">
import { ref } from 'vue'
import Sheet from './Sheet.vue'
import Icon from './Icon.vue'
import UsernameField from './UsernameField.vue'
import type { StorageStatus } from '../usePlanner'
import { pwa } from '../pwa'
import AppSettings from './AppSettings.vue'
import StorageSheet from './StorageSheet.vue'

const props = defineProps<{
  username: string
  defaultName: string
  status: StorageStatus
  clearData: (withCache: boolean) => Promise<void>
}>()
const emit = defineEmits<{ rename: [value: string]; close: [] }>()
const name = ref(props.username)
const managing = ref(false)

function save() {
  emit('rename', name.value)
  emit('close')
}
</script>

<template>
  <StorageSheet v-if="managing" :status="status" :clear-data="clearData" @close="managing = false" />
  <Sheet v-else title="个人设置" @close="emit('close')">
    <form id="profile" @submit.prevent="save">
      <UsernameField v-model="name" :default-name="defaultName" :unavailable="status === 'unavailable'" />
    </form>
    <AppSettings v-if="pwa.enabled" :can-reload="name === username && status !== 'saving' && status !== 'unavailable'" />
    <p v-else-if="pwa.offline === 'cleared'" role="status">已清除离线缓存</p>
    <button class="manage-storage" aria-haspopup="dialog" @click="managing = true">
      <Icon name="trash" />清除缓存和数据<Icon name="next" />
    </button>
    <template #footer>
      <button class="cancel" @click="emit('close')">取消</button>
      <button class="primary" type="submit" form="profile"><Icon name="check" />保存</button>
    </template>
  </Sheet>
</template>

<style scoped>
form { padding: 6px 0 8px; }
.manage-storage {
  width: 100%;
  min-height: 46px;
  padding: 0 12px;
  border-radius: 14px;
  margin-bottom: 14px;
  background: var(--page);
  font-size: 14px;
}
.manage-storage .icon { width: 17px; }
.manage-storage .icon:last-child { margin-left: auto; color: var(--muted); }
</style>
