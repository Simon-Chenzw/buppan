<script setup lang="ts">
import type { Exchange } from '../useExchange'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'

const props = defineProps<{
  plan: Plan
  exchange: Exchange
  count: number
  total: number
  people?: number
  review?: boolean
}>()
const { concert, currency } = props.plan
const { converted, editing, manual, failed, loading, quote } = props.exchange
</script>

<template>
  <div class="checkout">
    <button v-if="!review" class="exchange-toggle" aria-haspopup="dialog" @click="editing = true">
      <span>
        <Icon name="exchange" />
        <template v-if="converted">
          ≈ {{ converted }}
          <small v-if="manual">手动</small>
          <small v-else-if="failed || loading">缓存 · {{ quote.date }}</small>
        </template>
        <template v-else>原币结算 · {{ concert.currency }}</template>
      </span>
      <span>汇率设置 <Icon name="next" /></span>
    </button>
    <div class="checkout-total" aria-live="polite">
      <div class="total">{{ people !== undefined ? people + ' 人' : '' }}合计 {{ count }} 件<strong>{{ currency.format(total) }}</strong></div>
      <slot />
    </div>
  </div>
</template>
