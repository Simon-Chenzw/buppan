<script setup lang="ts">
import { ref } from 'vue'
import { cleanName } from '../identity'
import Sheet from './Sheet.vue'
import Icon from './Icon.vue'

const props = defineProps<{ username: string; defaultName: string; unavailable: boolean }>()
const emit = defineEmits<{ rename: [value: string]; close: [] }>()
const name = ref(props.username)

function save() {
  emit('rename', cleanName(name.value))
  emit('close')
}
</script>

<template>
  <Sheet title="设置用户名" @close="emit('close')">
    <form id="profile" @submit.prevent="save">
      <label for="username">用户名 <span>（选填）</span></label>
      <input id="username" v-model="name" name="username" maxlength="24" autocomplete="nickname"
        :placeholder="defaultName" enterkeyhint="done" />
      <p>分享时会带上用户名，也可以临时修改。留空时使用默认名「{{ defaultName }}」。</p>
      <p v-if="unavailable">本地存储不可用，用户名仅在当前页面有效。</p>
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
