<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { Product, Variant } from '../catalog'
import type { Exchange } from '../useExchange'
import type { Person } from '../useGroup'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'
import OrderItems from './OrderItems.vue'
import OrderRoster from './OrderRoster.vue'
import OrderTotal from './OrderTotal.vue'
import Sheet from './Sheet.vue'

const props = defineProps<{
  plan: Plan
  person: Person
  mode: 'cart' | 'people' | 'purchase' | 'guest' | 'review'
  username: string
  eventLabel: string
  notice: string
  exchange: Exchange
}>()
const emit = defineEmits<{
  close: []
  open: [mode: 'cart' | 'people' | 'purchase' | 'share' | 'clear' | 'add' | 'manage']
  select: [id: string]
  import: []
  supplement: []
  zoom: [product: Product, variant: Variant]
}>()
const { concert, me, friends, orders, summary } = props.plan
const items = useTemplateRef('items')
const purchasing = computed(() => props.mode === 'purchase')
const group = computed(() => purchasing.value || props.mode === 'people')
const canSwitch = computed(() => props.mode === 'cart' || group.value)
// Use one height across the three views so the switch stays under the user's thumb.
const listHeight = computed(() => {
  if (!canSwitch.value) return
  const rows = Math.max(1, me.selection.lines.value.length, friends.value.length, summary.value.lines.length)
  return Math.min(840, 566 + (rows - 1) * 90) + 'px'
})
const title = computed(() => {
  if (group.value) return '代购清单'
  if (props.mode === 'review') return '为' + props.person.name + '选购'
  if (props.mode === 'guest') return props.person.name + '的清单'
  return props.username ? props.username + '的清单' : '我的清单'
})
const selection = computed(() => props.person.selection)
const count = computed(() => group.value ? summary.value.count : selection.value.count.value)
const total = computed(() => group.value ? summary.value.total : selection.value.total.value)
</script>

<template>
  <Sheet :title="title" cart :style="{ '--list-height': listHeight }" @close="emit('close')">
    <template #actions>
      <button v-if="canSwitch" class="sheet-action list-switch" :class="{ 'people-button': !group }"
        @click="emit('open', group ? 'cart' : 'people')">
        <Icon name="exchange" />{{ group ? '我的清单' : '代购清单' }}
      </button>
      <button v-else-if="mode === 'guest'" class="edit-person sheet-action" @click="emit('open', 'manage')">
        <Icon name="edit" />管理
      </button>
    </template>
    <div v-if="group" class="group-tabs" role="group" aria-label="代购视图">
      <button class="orders-tab" :aria-pressed="!purchasing" @click="emit('open', 'people')">
        <Icon name="people" />按人收单
      </button>
      <button class="purchase-tab" :aria-pressed="purchasing" @click="emit('open', 'purchase')">
        <Icon name="bag" />现场采购
      </button>
    </div>
    <div class="cart-heading" :class="{ 'personal-heading': mode === 'cart' }">
      <strong>{{ eventLabel }} · {{ concert.date.replaceAll('-', '.') }}</strong>
      <template v-if="mode === 'cart' && count">
        <button class="clear-button" @click="emit('open', 'clear')">清空</button>
        <button class="share-button" aria-label="分享我的清单" @click="emit('open', 'share')">
          <Icon name="share" />分享
        </button>
      </template>
      <button v-else-if="mode === 'guest'" class="return-group" @click="emit('open', 'people')">返回代购</button>
      <span v-else-if="group && orders.some(p => p.id === 'me')">含我的清单</span>
      <span v-else-if="mode === 'review'">尚未保存</span>
    </div>
    <OrderRoster v-if="mode === 'people'" :plan="plan" @select="emit('select', $event)"
      @own="emit('open', 'cart')" @add="emit('open', 'add')" />
    <OrderItems v-else ref="items" :plan="plan" :person="person" :purchasing="purchasing"
      @select="emit('select', $event)" @zoom="(p, v) => emit('zoom', p, v)">
      <template #empty>
        <div class="empty">
          <Icon name="bag" />
          <h3>{{ purchasing ? '还没有要一起买的商品' : '还没有选购商品' }}</h3>
          <p v-if="purchasing">可以先按人收单，或勾选自己的清单。</p>
          <p v-else>{{ mode === 'guest' ? '点击下方「手动补选」添加商品' : '点击商品旁的 + 加入清单' }}</p>
        </div>
      </template>
    </OrderItems>
    <p v-if="mode !== 'review'" class="notice" role="status">{{ notice }}</p>
    <template #footer="{ close }">
      <OrderTotal :plan="plan" :exchange="exchange" :review="mode === 'review'"
        :people="group ? orders.length : undefined" :count="count" :total="total">
        <button v-if="mode === 'guest'" class="primary supplement-button" @click="emit('supplement')">
          <Icon name="plus" />手动补选
        </button>
        <button v-else-if="!group" class="primary" @click="close">继续选购</button>
        <button v-else-if="mode === 'people'" class="primary group-import" @click="emit('import')">
          <Icon name="plus" />导入朋友清单
        </button>
        <button v-else-if="count" class="primary toggle-all" :aria-expanded="items?.allExpanded" @click="items?.toggleAll()">
          <Icon name="people" />{{ items?.allExpanded ? '收起分配' : '展开分配' }}
        </button>
        <button v-else class="primary" @click="emit('open', 'people')">去收单</button>
      </OrderTotal>
    </template>
  </Sheet>
</template>

<style scoped>
.group-tabs { display: flex; gap: 8px; padding-top: 10px; }
.group-tabs, .personal-heading { position: sticky; top: 0; background: var(--page); z-index: 1; }
.group-tabs { padding-bottom: 3px; }
.group-tabs button { flex: 1; height: 42px; border-radius: 12px; font-size: 14px; color: var(--muted); }
.group-tabs [aria-pressed=true] { background: white; box-shadow: 0 1px 5px #10386f20; color: var(--accent); }
.group-tabs + .cart-heading { color: var(--muted); min-height: 32px; font-size: 13px; flex-wrap: wrap; }
.list-switch { position: relative; }
.list-switch::after { content: ""; position: absolute; inset: -4px 0; }
.icon { width: 17px; }
.cart-heading { gap: 6px; flex-wrap: wrap; }
.cart-heading .clear-button, .cart-heading .return-group { margin-left: auto; }
.cart-heading .share-button, .cart-heading .return-group { color: var(--accent); gap: 4px; font-weight: 600; }
@media (max-width: 380px) {
  .cart-heading, .cart-heading button { font-size: 12px; }
  .cart-heading { gap: 2px; }
  .cart-heading button { min-width: 36px; }
}
</style>
