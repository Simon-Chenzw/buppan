<script setup lang="ts">
import { computed } from 'vue'
import type { Exchange } from '../useExchange'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'

const props = defineProps<{
  plan: Plan
  exchange: Exchange
  count: number
  total: number
  people?: number
  stacked?: boolean
}>()
const { currency } = props.plan
const { convert, editing, manual, failed, loading, quote } = props.exchange
const converted = computed(() => props.total ? convert(props.total) : '')
const cached = computed(() => !manual.value && (failed.value || loading.value) && quote.value)
</script>

<template>
  <div class="checkout checkout-total" :class="{ stacked }">
    <button class="exchange-toggle total" aria-haspopup="dialog" @click="editing = true">
      <strong>{{ currency.format(total) }} <Icon name="exchange" /></strong>
      <span class="breakdown">
        <span>{{ people !== undefined ? people + ' 人 · ' : '共 ' }}{{ count }} 件</span>
        <span v-if="converted" class="estimate">≈ {{ converted }}</span>
        <small v-if="converted && cached" :title="cached.date">缓存</small>
      </span>
      <span class="screen-reader">汇率设置</span>
    </button>
    <slot />
  </div>
</template>

<style scoped>
.checkout { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.exchange-toggle {
  flex: 1;
  min-width: 0;
  flex-direction: column;
  align-items: flex-start;
  min-height: 48px;
  gap: 1px;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}
.total strong, .breakdown { display: flex; align-items: center; gap: 6px; }
.total strong { font-size: clamp(18px, 5.6vw, 22px); line-height: 1.2; }
.icon { color: var(--accent); width: 15px; height: 15px; }
.breakdown { max-width: 100%; }
.estimate { color: #354f73; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.screen-reader { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 520px), (min-height: 521px) {
  .stacked { flex-direction: column; align-items: stretch; gap: 3px; }
  .stacked .exchange-toggle { flex: none; flex-direction: row; align-items: center; gap: 8px; min-height: 42px; }
  .stacked .breakdown { flex: 1; min-width: 0; font-size: 13px; }
  .stacked .breakdown > :first-child { order: 1; margin-left: auto; }
}
@media (max-width: 360px) {
  .stacked .breakdown { font-size: 12px; gap: 4px; }
}
</style>
