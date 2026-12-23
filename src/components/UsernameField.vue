<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { profileName } from '../identity'
import Icon from './Icon.vue'

const props = defineProps<{ defaultName: string; unavailable: boolean; autosave?: boolean }>()
const username = defineModel<string>({ required: true })
const id = props.autosave ? 'share-name' : 'username'
// Keep raw input separate so normalization never moves the caret or strips a space mid-name.
const text = ref(username.value)
const name = computed(() => profileName(text.value, props.defaultName))
watch(name, value => { username.value = value })
</script>

<template>
  <div class="username-field" :class="{ 'using-default': !name }">
    <label :for="id">用户名
      <input :id="id" v-model="text" maxlength="24" autocomplete="nickname" enterkeyhint="done"
        :placeholder="defaultName" :aria-describedby="id + '-hint'" />
    </label>
    <p :id="id + '-hint'" aria-live="polite">
      <template v-if="!name"><Icon name="info" />正在使用默认名，建议改成朋友熟悉的称呼。</template>
      <template v-else-if="!unavailable">{{ autosave ? '修改会自动保存在本机，所有场次共用。' : '所有场次共用，留空可恢复默认名。' }}</template>
    </p>
    <p v-if="unavailable">本地存储不可用，用户名仅在当前页面有效。</p>
  </div>
</template>

<style scoped>
label { display: flex; align-items: center; gap: 10px; color: #253b5c; font-size: 14px; font-weight: 600; }
input {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  min-height: 44px;
  padding: 8px 10px;
  border-radius: 12px;
  background: var(--page);
  border: 1px solid var(--line);
  font-weight: 400;
}
input:focus { outline: 2px solid var(--accent); }
input::placeholder { color: var(--muted); }
p { color: var(--muted); font-size: 12px; margin: 5px 0 10px; text-align: center; }
p:empty { display: none; }
.using-default input { background: #fff7e5; border-color: #dc951b; color: #814600; }
.using-default input::placeholder { color: #814600; opacity: 1; }
.using-default p { font-weight: 600; color: #8f4f08; }
.icon { width: 14px; height: 14px; vertical-align: -2px; margin-right: 4px; }
@media (max-height: 620px) {
  p { margin: 3px 0 5px; }
}
</style>
