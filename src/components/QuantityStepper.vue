<script setup lang="ts">
import Icon from './Icon.vue'

defineProps<{ label: string; count: number; canAdd: boolean }>()
defineEmits<{ change: [step: 1 | -1] }>()
</script>

<template>
  <div class="stepper">
    <button type="button" :aria-label="'减少' + label" :disabled="count === 0" @click="$emit('change', -1)">
      <Icon name="minus" />
    </button>
    <span aria-live="polite">{{ count }}</span>
    <button type="button" :aria-label="'增加' + label" :disabled="!canAdd" @click="$emit('change', 1)">
      <Icon name="plus" />
    </button>
  </div>
</template>

<style scoped>
.stepper {
  display: inline-flex;
  align-items: center;
  flex: none;
  font: 650 17px/1 system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
}
span { min-width: 38px; text-align: center; }
button {
  position: relative;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: white;
  color: var(--accent);
  box-shadow: inset 0 0 0 1px #d5e2f6;
}
button::after { content: ''; position: absolute; inset: -4px; }
button:last-child:enabled { color: white; background: var(--accent); box-shadow: none; }
button:disabled { color: #b1c2d9; cursor: default; }
.icon { stroke-width: 2.5; }
@media (hover: hover) {
  button:first-child:hover:enabled { background: var(--tint); }
  button:last-child:hover:enabled { filter: brightness(.92); }
}
@media (max-width: 359px) {
  span { min-width: 32px; }
  button { width: 34px; height: 34px; }
  button::after { inset: -5px; }
}
</style>
