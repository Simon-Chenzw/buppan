<script setup lang="ts">
import type { Exchange } from '../useExchange'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'
import OrderTotal from './OrderTotal.vue'

defineProps<{
  plan: Plan
  exchange: Exchange
  count: number
  total: number
  caption: string
  action: string
  disabled: boolean
  expanded?: boolean
}>()
defineEmits<{ toggle: []; finish: [] }>()
</script>

<template>
  <OrderTotal class="shop-total" :plan="plan" :exchange="exchange" :count="count" :total="total">
    <template #leading>
      <button class="selection-toggle" :aria-expanded="expanded" :aria-haspopup="!expanded && 'dialog'"
        :disabled="!count && !expanded" @click="$emit('toggle')">
        已选 {{ count }} 件 <Icon name="down" />
      </button>
    </template>
    <template #caption><span class="caption">{{ caption }}</span></template>
    <button class="primary" :disabled="disabled" @click="$emit('finish')">{{ action }}</button>
  </OrderTotal>
</template>

<style scoped>
.shop-total {
  display: flex;
  flex-wrap: wrap;
  gap: 4px clamp(6px, 2vw, 12px);
}
.selection-toggle {
  color: var(--accent-dark);
  background: var(--tint);
  border-radius: 13px;
  min-height: 45px;
  gap: 6px;
  padding-inline: 9px;
  font-size: 13px;
  white-space: nowrap;
}
.selection-toggle:disabled { background: var(--page); color: var(--muted); cursor: default; }
.selection-toggle .icon { width: 16px; height: 16px; }
.selection-toggle[aria-expanded=false] .icon { transform: rotate(180deg); }
.shop-total :deep(.exchange-toggle) { flex-basis: min-content; font-size: 11px; }
.shop-total :deep(.total strong) { font-size: clamp(16px, 5vw, 20px); gap: 3px; }
.shop-total :deep(.breakdown) { gap: 3px; width: 100%; contain: inline-size; }
.caption { white-space: normal; }
.shop-total .primary {
  margin-left: auto;
  width: auto;
  min-width: clamp(100px, 31vw, 124px);
  font-size: 15px;
  padding-inline: 12px;
}
@media (max-width: 420px) {
  .selection-toggle { padding-inline: 7px; gap: 4px; }
  .shop-total :deep(.total .icon) { display: none; }
}
@media (max-width: 380px) {
  .shop-total { column-gap: 4px; }
  .selection-toggle { padding-inline: 5px; gap: 2px; font-size: 12px; }
  .shop-total .primary { min-width: 100px; padding-inline: 8px; font-size: 14px; }
}
</style>
