<script setup lang="ts">
import { ref } from 'vue'
import Sheet from './Sheet.vue'
import Icon from './Icon.vue'
import UsernameField from './UsernameField.vue'
import type { StorageStatus } from '../usePlanner'
import { pwa } from '../pwa'
import AppSettings from './AppSettings.vue'

const props = defineProps<{ username: string; defaultName: string; status: StorageStatus }>()
const emit = defineEmits<{ rename: [value: string]; close: [] }>()
const name = ref(props.username)

function save() {
  emit('rename', name.value)
  emit('close')
}
</script>

<template>
  <Sheet title="个人设置" @close="emit('close')">
    <form id="profile" @submit.prevent="save">
      <UsernameField v-model="name" :default-name="defaultName" :unavailable="status === 'unavailable'" />
    </form>
    <AppSettings v-if="pwa.enabled" :can-reload="name === username && status !== 'saving' && status !== 'unavailable'" />
    <template #footer>
      <button class="cancel" @click="emit('close')">取消</button>
      <button class="primary" type="submit" form="profile"><Icon name="check" />保存</button>
    </template>
  </Sheet>
</template>

<style scoped>
form { padding: 6px 0 8px; }
</style>
