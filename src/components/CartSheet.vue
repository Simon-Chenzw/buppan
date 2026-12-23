<script setup lang="ts">
import type { Product, Variant } from '../catalog'
import type { Exchange } from '../useExchange'
import type { Person } from '../useGroup'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'
import OrderItems from './OrderItems.vue'
import OrderTotal from './OrderTotal.vue'
import Sheet from './Sheet.vue'

defineProps<{
  plan: Plan
  person: Person
  review?: boolean
  eventLabel: string
  notice: string
  exchange: Exchange
}>()
defineEmits<{
  close: []
  manage: []
  supplement: []
  zoom: [product: Product, variant: Variant]
}>()
</script>

<template>
  <Sheet :title="review ? '为' + person.name + '选购' : person.name + '的清单'" cart @close="$emit('close')">
    <template #actions>
      <button v-if="!review" class="edit-person sheet-action" @click="$emit('manage')">
        <Icon name="edit" />管理
      </button>
    </template>
    <div class="cart-heading">
      <strong>{{ eventLabel }} · {{ plan.concert.date.replaceAll('-', '.') }}</strong>
      <span v-if="review">尚未保存</span>
      <button v-else class="return-group" @click="$emit('close')">返回代购</button>
    </div>
    <OrderItems :plan="plan" :person="person" @zoom="(p, v) => $emit('zoom', p, v)">
      <template #empty>
        <div class="empty">
          <Icon name="bag" />
          <h3>还没有选购商品</h3>
          <p>{{ review ? '继续选购后再保存清单' : '点击下方「手动补选」添加商品' }}</p>
        </div>
      </template>
    </OrderItems>
    <p v-if="!review" class="notice" role="status">{{ notice }}</p>
    <template #footer>
      <OrderTotal :plan="plan" :exchange="exchange" :review="review"
        :count="person.selection.count.value" :total="person.selection.total.value">
        <button v-if="review" class="primary" @click="$emit('close')">继续选购</button>
        <button v-else class="primary supplement-button" @click="$emit('supplement')">
          <Icon name="plus" />手动补选
        </button>
      </OrderTotal>
    </template>
  </Sheet>
</template>

<style scoped>
.icon { width: 17px; }
.cart-heading { gap: 6px; flex-wrap: wrap; }
.cart-heading .return-group { color: var(--accent); font-weight: 600; }
@media (max-width: 380px) {
  .cart-heading, .cart-heading button { font-size: 12px; }
}
</style>
