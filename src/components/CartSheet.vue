<script setup lang="ts">
import { computed, ref } from 'vue'
import { printedNumber, variantName, type Product, type Variant } from '../catalog'
import { giftProgress } from '../checkout'
import type { Exchange } from '../useExchange'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'
import OrderRoster from './OrderRoster.vue'
import ProductImage from './ProductImage.vue'
import QuantityStepper from './QuantityStepper.vue'
import Sheet from './Sheet.vue'

const props = defineProps<{
  plan: Plan
  username: string
  eventLabel: string
  merged: boolean
  notice: string
  exchange: Exchange
}>()
const emit = defineEmits<{
  close: []
  open: [mode: 'add' | 'manage']
  import: []
  share: []
  clear: []
  merge: [merged: boolean]
  zoom: [product: Product, variant: Variant]
}>()
const { concert, currency, current, people, orders, selection, summary } = props.plan
const { converted, editing, manual, failed, loading, quote } = props.exchange
const title = computed(() => {
  if (props.merged) return '合并采购'
  if (current.value.id !== 'me') return current.value.name + '的清单'
  return props.username ? props.username + '的清单' : '我的清单'
})
const count = computed(() => props.merged ? summary.value.count : selection.value.count.value)
const total = computed(() => props.merged ? summary.value.total : selection.value.total.value)
const lines = computed(() => props.merged ? summary.value.lines
  : selection.value.lines.value.map(line => ({ ...line, warning: '', allocations: [] })))
const gift = computed(() => giftProgress(total.value, concert.gift))
const names = computed(() => new Map(people.value.map(p => [p.id, p.name])))
const expanded = ref(new Set<string>())
function toggle(id: string) {
  if (expanded.value.has(id)) expanded.value.delete(id)
  else expanded.value.add(id)
}

function choose(id: string) {
  props.plan.selectPerson(id)
  emit('merge', false)
}
</script>

<template>
  <Sheet :title="title" cart @close="emit('close')">
    <template #actions>
      <button class="import-button" aria-label="导入清单" @click="emit('import')">导入</button>
      <button v-if="!merged && count && current.id === 'me'" class="share-button" aria-label="分享清单" @click="emit('share')">
        <Icon name="share" />分享
      </button>
    </template>
    <div class="cart-heading">
      <strong>{{ eventLabel }} · {{ concert.date.replaceAll('-', '.') }}</strong>
      <button v-if="merged" class="people-button" @click="emit('open', 'add')">
        <Icon name="plus" />手动添加
      </button>
      <template v-else>
        <button class="people-button" @click="emit('merge', true)"><Icon name="people" />多人代购</button>
        <button v-if="current.id !== 'me'" @click="emit('open', 'manage')">管理</button>
        <button v-if="count" @click="emit('clear')">清空</button>
      </template>
    </div>
    <OrderRoster v-if="merged" :plan="plan" @select="choose" @own="choose('me')" />
    <p v-if="merged && summary.warnings" class="warning" role="status">
      {{ summary.warnings }} 种商品超出单笔限制，数量已保留。{{ gift ? '分单时按每笔金额计算满赠。' : '' }}
    </p>
    <section v-if="gift && count" class="gift" aria-label="满赠进度">
      <div aria-live="polite">
        <strong><Icon name="gift" />{{ merged ? '预计' : '' }}{{ gift.name }} × {{ gift.earned }}</strong>
        <span>再选 <b>{{ currency.format(gift.remaining) }}</b> {{ gift.earned ? '多' : '得' }} 1 {{ gift.unit }}</span>
      </div>
      <progress :max="gift.threshold" :value="gift.progress" :aria-label="'下一' + gift.unit + gift.name"
        :aria-valuetext="'还差' + currency.format(gift.remaining)" />
      <p>单笔每满 {{ currency.format(gift.threshold) }} 赠 1 {{ gift.unit }}，{{ gift.note }}</p>
    </section>
    <div v-if="!count" class="empty">
      <Icon name="bag" />
      <h3>还没有选购商品</h3>
      <p>点击商品旁的 + 加入清单</p>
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
          <strong v-if="merged" class="combined-count">×{{ line.count }}</strong>
          <QuantityStepper v-else :label="line.product.name + variantName(line.variant)" :count="line.count"
            :can-add="selection.canAdd(line.product, line.variant)" @change="selection.change(line.product, line.variant, $event)" />
        </div>
        <p v-if="line.warning" class="limit-warning">{{ line.warning }}</p>
        <template v-if="merged">
          <button class="split" :aria-expanded="expanded.has(line.variant.id)" @click="toggle(line.variant.id)">
            {{ line.allocations.length }} 人分配 <Icon name="down" />
          </button>
          <div v-if="expanded.has(line.variant.id)" class="allocations">
            <button v-for="part in line.allocations" :key="part.id" @click="choose(part.id)">
              <bdi>{{ names.get(part.id) }}</bdi> ×{{ part.count }} <Icon name="next" />
            </button>
          </div>
        </template>
      </div>
    </div>
    <p class="notice" role="status">{{ notice }}</p>
    <template #footer="{ close }">
      <div class="checkout">
        <button class="exchange-toggle" aria-haspopup="dialog" @click="editing = true">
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
        <div class="checkout-total">
          <div class="total">{{ merged ? orders.length + ' 人' : '' }}合计 {{ count }} 件<strong>{{ currency.format(total) }}</strong></div>
          <button class="primary" @click="close">{{ merged ? '返回选购' : '继续选购' }}</button>
        </div>
      </div>
    </template>
  </Sheet>
</template>

<style scoped>
.icon { width: 17px; }
.cart-heading { gap: 6px; flex-wrap: wrap; }
.cart-heading .people-button { margin-left: auto; color: var(--accent); gap: 4px; font-weight: 600; }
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
