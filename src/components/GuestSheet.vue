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
  previousAmount?: number
  exchange: Exchange
}>()
defineEmits<{
  close: []
  manage: []
  supplement: [product?: Product, variant?: Variant]
}>()
</script>

<template>
  <Sheet :title="person.name + '的清单'" class="guest-detail" @close="$emit('close')">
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
    <p v-if="previousAmount !== undefined" class="receipt" role="status">
      <Icon name="check" />已更新清单
      <b>{{ plan.currency.format(previousAmount) }} → {{ plan.currency.format(person.selection.total.value) }}</b>
    </p>
    <p v-if="plan.hasDraft(person.id)" class="notice" role="status">有未保存的补选，继续补选可查看草稿。</p>
    <p v-if="notice" class="notice" role="alert">{{ notice }}</p>
    <template #footer>
      <OrderTotal :plan="plan" :exchange="exchange"
        :count="person.selection.count.value" :total="person.selection.total.value">
        <button class="primary supplement-button" @click="$emit('supplement')">
          <Icon name="plus" />{{ plan.hasDraft(person.id) ? '继续补选' : '补选商品' }}
        </button>
      </OrderTotal>
    </template>
  </Sheet>
</template>

<style scoped>
.icon { width: 17px; }
.receipt { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 5px; margin: 6px 0 14px; background: #edf9f6; color: #066555; padding: 10px; border-radius: 10px; font-size: 14px; }
.guest-heading { display: flex; justify-content: space-between; align-items: center; gap: 6px; min-height: 44px; font-size: 14px; }
.guest-heading button { min-height: 44px; }
.guest-detail { --divider: var(--line); --secondary: var(--muted); }
.guest-detail :deep(h2) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.guest-detail :deep(.list-line .thumb) { width: 56px; height: 56px; }
.guest-detail :deep(.list-line strong) { font-size: 15px; }
.guest-heading strong { overflow-wrap: anywhere; }
.guest-heading .return-group { flex: none; color: var(--accent); font-weight: 600; }
@media (max-width: 380px) {
  .guest-heading, .guest-heading button { font-size: 12px; }
}
</style>
