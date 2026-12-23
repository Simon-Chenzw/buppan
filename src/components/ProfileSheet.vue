<script setup lang="ts">
import { ref } from 'vue'
import Sheet from './Sheet.vue'
import Icon from './Icon.vue'

const props = defineProps<{ username: string; unavailable: boolean }>()
const emit = defineEmits<{ rename: [value: string]; close: [] }>()
const name = ref(props.username)

function save() {
  emit('rename', name.value.trim())
  emit('close')
}
</script>

<template>
  <Sheet title="设置用户名" @close="emit('close')">
    <form id="profile" @submit.prevent="save">
      <label for="username">用户名 <span>（选填）</span></label>
      <input id="username" v-model="name" name="username" maxlength="24" autocomplete="nickname"
        placeholder="留空时显示「我的清单」" enterkeyhint="done" />
      <p>{{ unavailable ? '本地存储不可用，用户名仅在当前页面有效。' : '用户名会显示在各场清单标题中，仅保存在当前浏览器。' }}</p>
    </form>
    <template #footer>
      <button class="cancel" @click="emit('close')">取消</button>
      <button class="primary" type="submit" form="profile"><Icon name="check" />保存</button>
    </template>
  </Sheet>
</template>

<style scoped>
form { padding: 6px 0 18px; }
label { font-weight: 600; }
span, p { font-size: 13px; font-weight: 400; color: var(--muted); }
input {
  display: block;
  width: 100%;
  border-radius: 14px;
  border: 1px solid var(--line);
  padding: 12px;
  margin: 8px 0;
  background: var(--page);
}
input:focus { border-color: var(--accent); box-shadow: 0 0 0 2px var(--tint); }
</style>
