<script setup lang="ts">
import { computed, ref } from 'vue'
import { printedNumber, variantName, type Product, type Variant } from '../catalog'
import { giftProgress } from '../checkout'
import type { Exchange } from '../useExchange'
import type { Person } from '../useGroup'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'
import OrderRoster from './OrderRoster.vue'
import ProductImage from './ProductImage.vue'
import QuantityStepper from './QuantityStepper.vue'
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
const { concert, currency, me, friends, people, orders, summary } = props.plan
const { converted, editing, manual, failed, loading, quote } = props.exchange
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
const lines = computed(() => purchasing.value ? summary.value.lines
  : selection.value.lines.value.map(line => ({ ...line, warning: '', allocations: [] })))
const gift = computed(() => giftProgress(total.value, concert.gift))
const names = computed(() => new Map(people.value.map(p => [p.id, p.name])))
const expanded = ref(new Set<string>())
function toggle(id: string) {
  if (expanded.value.has(id)) expanded.value.delete(id)
  else expanded.value.add(id)
}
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
    <OrderRoster v-if="mode === 'people'" :plan="plan" @select="emit('select', $event)" @own="emit('open', 'cart')" />
    <template v-else>
      <p v-if="purchasing && summary.warnings" class="warning" role="status">
        {{ summary.warnings }} 种商品超出单笔限制，数量已保留。{{ gift ? '分单时按每笔金额计算满赠。' : '' }}
      </p>
      <section v-if="gift && count" class="gift" aria-label="满赠进度">
        <div aria-live="polite">
          <strong><Icon name="gift" />{{ purchasing ? '预计' : '' }}{{ gift.name }} × {{ gift.earned }}</strong>
          <span>再选 <b>{{ currency.format(gift.remaining) }}</b> {{ gift.earned ? '多' : '得' }} 1 {{ gift.unit }}</span>
        </div>
        <progress :max="gift.threshold" :value="gift.progress" :aria-label="'下一' + gift.unit + gift.name"
          :aria-valuetext="'还差' + currency.format(gift.remaining)" />
        <p>单笔每满 {{ currency.format(gift.threshold) }} 赠 1 {{ gift.unit }}，{{ gift.note }}</p>
      </section>
      <div v-if="!count" class="empty">
        <Icon name="bag" />
        <h3>{{ purchasing ? '还没有要一起买的商品' : '还没有选购商品' }}</h3>
        <p v-if="purchasing">可以先按人收单，或勾选自己的清单。</p>
        <p v-else>{{ mode === 'guest' ? '点击下方「手动补选」添加商品' : '点击商品旁的 + 加入清单' }}</p>
      </div>
      <div v-for="line in lines" :key="line.variant.id" class="line">
        <button class="thumb" :aria-label="'放大 ' + line.product.name + variantName(line.variant)"
          @click="emit('zoom', line.product, line.variant)">
          <ProductImage :product="line.product" :variant="line.variant" />
        </button>
        <div class="line-info">
          <strong>
            <span class="code">{{ printedNumber(line.variant) ?? line.product.id.padStart(2, '0') }}</span>
            {{ line.product.shortName ?? line.product.name }}
          </strong>
          <p>{{ [concert.members[line.variant.style ?? '']?.name ?? variantName(line.variant), line.product.series].filter(Boolean).join(' · ') }}</p>
          <div class="line-controls">
            <b>{{ currency.format(line.subtotal) }}</b>
            <strong v-if="purchasing" class="combined-count">×{{ line.count }}</strong>
            <QuantityStepper v-else :label="line.product.name + variantName(line.variant)" :count="line.count"
              :can-add="selection.canAdd(line.product, line.variant)" @change="selection.change(line.product, line.variant, $event)" />
          </div>
          <p v-if="line.warning" class="limit-warning">{{ line.warning }}</p>
          <template v-if="purchasing">
            <button class="split" :aria-expanded="expanded.has(line.variant.id)" @click="toggle(line.variant.id)">
              {{ line.allocations.length }} 人分配 <Icon name="down" />
            </button>
            <div v-if="expanded.has(line.variant.id)" class="allocations">
              <button v-for="part in line.allocations" :key="part.id" @click="emit('select', part.id)">
                <bdi>{{ names.get(part.id) }}</bdi> ×{{ part.count }} <Icon name="next" />
              </button>
            </div>
          </template>
        </div>
      </div>
    </template>
    <p v-if="mode !== 'review'" class="notice" role="status">{{ notice }}</p>
    <template #footer="{ close }">
      <div class="checkout">
        <button v-if="mode !== 'review'" class="exchange-toggle" aria-haspopup="dialog" @click="editing = true">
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
          <div class="total">{{ group ? orders.length + ' 人' : '' }}合计 {{ count }} 件<strong>{{ currency.format(total) }}</strong></div>
          <button v-if="mode === 'cart'" class="primary" @click="close">继续选购</button>
          <button v-else-if="mode === 'guest'" class="primary supplement-button" @click="emit('supplement')">
            <Icon name="plus" />手动补选
          </button>
          <button v-else-if="mode === 'review'" class="primary" @click="close">继续选购</button>
          <button v-else-if="purchasing" class="primary" @click="close">返回选购</button>
        </div>
        <div v-if="mode === 'people'" class="group-actions">
          <button class="cancel add-person" @click="emit('open', 'add')"><Icon name="plus" />手动添加</button>
          <button class="primary group-import" @click="emit('import')">导入朋友清单</button>
        </div>
      </div>
    </template>
  </Sheet>
</template>

<style scoped>
.group-tabs, .group-actions { display: flex; gap: 8px; padding-top: 10px; }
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
.combined-count { color: var(--accent); font-size: 18px; }
.split { font-size: 13px; min-height: 34px; color: var(--accent); gap: 4px; }
.split .icon, .allocations .icon { width: 14px; }
.split[aria-expanded=true] .icon { transform: rotate(180deg); }
.allocations { background: var(--page); padding-inline: 9px; border-radius: 10px; }
.allocations button { width: 100%; font-size: 13px; min-height: 42px; color: #425a7d; }
.allocations button + button { border-top: 1px solid var(--line); }
.allocations bdi { text-align: left; margin-right: auto; overflow-wrap: anywhere; }
.warning, .line-info .limit-warning { color: #885312; background: #fff2d5; border-radius: 10px; padding: 7px 9px; font-size: 13px; }
.warning { margin: 0 0 8px; }
.line-info .limit-warning { margin: 6px 0 0; }
@media (max-width: 380px) {
  .cart-heading, .cart-heading button { font-size: 12px; }
  .cart-heading { gap: 2px; }
  .cart-heading button { min-width: 36px; }
}
</style>
