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
  notice: string
  exchange: Exchange
}>()
defineEmits<{
  close: []
  manage: []
  supplement: [product?: Product, variant?: Variant]
}>()
</script>

<template>
  <Sheet :title="person.name + '的清单'" cart @close="$emit('close')">
    <template #actions>
      <button class="edit-person sheet-action" @click="$emit('manage')">
        <Icon name="edit" />管理
      </button>
    </template>
    <div class="guest-heading">
      <strong>{{ plan.concert.fullName }} · {{ plan.concert.dateLabel }}</strong>
      <button class="return-group" @click="$emit('close')">返回代购</button>
    </div>
    <OrderItems :plan="plan" :person="person" mode="summary" @details="(p, v) => $emit('supplement', p, v)">
      <template #empty>
        <div class="empty">
          <Icon name="bag" />
          <h3>还没有选购商品</h3>
          <p>点击下方「补选商品」添加商品</p>
        </div>
      </template>
    </OrderItems>
    <p class="notice" role="status">{{ notice }}</p>
    <template #footer>
      <OrderTotal :plan="plan" :exchange="exchange"
        :count="person.selection.count.value" :total="person.selection.total.value">
        <button class="primary supplement-button" @click="$emit('supplement')">
          <Icon name="plus" />补选商品
        </button>
      </OrderTotal>
    </template>
  </Sheet>
</template>

<style scoped>
.icon { width: 17px; }
.guest-heading { display: flex; justify-content: space-between; align-items: center; gap: 6px; min-height: 44px; font-size: 14px; }
.guest-heading button { min-height: 44px; }
:deep(.sheet-content) { --divider: var(--line); --secondary: var(--muted); background: white; }
.guest-heading strong { overflow-wrap: anywhere; }
.guest-heading .return-group { flex: none; color: var(--accent); font-weight: 600; }
@media (max-width: 380px) {
  .guest-heading, .guest-heading button { font-size: 12px; }
}
</style>
