<script setup lang="ts">
import Icon from './Icon.vue'

defineProps<{ pages: number; disabled?: boolean }>()
const index = defineModel<number>({ required: true })
</script>

<template>
  <div class="pager">
    <button aria-label="上一张" :disabled="disabled || !index" @click="index--"><Icon name="next" /></button>
    <span aria-live="polite">{{ index + 1 }} / {{ pages }}</span>
    <button aria-label="下一张" :disabled="disabled || index === pages - 1" @click="index++"><Icon name="next" /></button>
  </div>
</template>

<style scoped>
.pager { display: flex; align-items: center; margin-block: -6px; color: var(--muted); font-size: 14px; white-space: nowrap; }
.pager button { width: 44px; height: 44px; color: var(--accent); }
.pager button:first-child .icon { transform: rotate(180deg); }
.pager button:disabled { color: #899cb8; }
</style>
