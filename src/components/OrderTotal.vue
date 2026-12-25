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
}>()
const { currency } = props.plan
const { convert, editing, manual, failed, loading, quote } = props.exchange
const converted = computed(() => props.total ? convert(props.total) : '')
const cached = computed(() => !manual.value && (failed.value || loading.value) && quote.value)
</script>

<template>
  <div class="checkout checkout-total">
    <slot name="leading" />
    <button class="exchange-toggle total" aria-haspopup="dialog" @click="editing = true">
      <strong>{{ currency.format(total) }} <Icon name="exchange" /></strong>
      <slot name="caption" />
      <span v-if="!$slots.caption || converted" class="breakdown">
        <span v-if="!$slots.caption">{{ people !== undefined ? people + ' 人 · ' : '共 ' }}{{ count }} 件</span>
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
</style>
