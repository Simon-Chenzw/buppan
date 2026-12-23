<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { printedNumber, variantName, type Product, type Variant } from '../catalog'
import { giftProgress } from '../checkout'
import type { Exchange } from '../useExchange'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'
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
  people: []
  import: []
  share: []
  clear: []
  merge: [merged: boolean]
  zoom: [product: Product, variant: Variant]
}>()
const { concert, currency, current, people, multiple, selection, summary } = props.plan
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
const tabs = useTemplateRef('tabs')
const expanded = ref(people.value.length <= 4)

function choose(id: string) {
  props.plan.selectPerson(id)
  emit('merge', false)
}

function revealTab() {
  const row = tabs.value
  if (!row) return
  row.parentElement?.scrollTo({ top: 0 })
  row.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
onMounted(revealTab)
watch([current, () => props.merged], revealTab, { flush: 'post' })
</script>

<template>
  <Sheet :title="title" cart @close="emit('close')">
    <template #actions>
      <button class="import-button" aria-label="导入清单" @click="emit('import')">导入</button>
      <button v-if="!merged && count && current.id === 'me'" class="share-button" aria-label="分享清单" @click="emit('share')">
        <Icon name="share" />分享
      </button>
    </template>
    <div v-if="multiple" ref="tabs" class="person-tabs" role="group" aria-label="切换清单">
      <button class="merge-tab" :aria-pressed="merged" @click="emit('merge', true)">
        <Icon name="people" />汇总
      </button>
      <div class="person-choices">
        <button v-for="person in people" :key="person.id" class="person-tab"
          :aria-pressed="!merged && current.id === person.id" @click="choose(person.id)">
          <bdi>{{ person.name }}</bdi><small>{{ person.selection.count.value }}</small>
        </button>
      </div>
    </div>
    <div class="cart-heading">
      <strong>{{ eventLabel }} · {{ concert.date.replaceAll('-', '.') }}</strong>
      <button class="people-button" @click="emit('people')">
        <Icon name="people" />{{ multiple ? '管理成员' : '多人代购' }}
      </button>
      <button v-if="!merged && count" @click="emit('clear')">清空</button>
    </div>
    <div v-if="merged" class="breakdown">
      <button v-if="people.length > 4" class="toggle-totals" aria-controls="person-totals"
        :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? '收起' : '查看' }} {{ people.length }} 人金额明细 <Icon name="down" />
      </button>
      <div v-show="expanded" id="person-totals">
        <button v-for="person in people" :key="person.id" class="person-total" @click="choose(person.id)">
          <bdi>{{ person.name }}</bdi>
          <span>{{ person.selection.count.value }} 件</span>
          <strong>{{ currency.format(person.selection.total.value) }}</strong>
          <Icon name="next" />
        </button>
      </div>
    </div>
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
        <div v-if="merged" class="allocations">
          <span v-for="part in line.allocations" :key="part.id"><bdi>{{ names.get(part.id) }}</bdi> ×{{ part.count }}</span>
        </div>
        <p v-if="line.warning" class="limit-warning">{{ line.warning }}</p>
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
          <div class="total">{{ merged ? people.length + ' 人' : '' }}合计 {{ count }} 件<strong>{{ currency.format(total) }}</strong></div>
          <button class="primary" @click="close">{{ merged ? '返回选购' : '继续选购' }}</button>
        </div>
      </div>
    </template>
  </Sheet>
</template>

<style scoped>
.person-tabs {
  display: flex;
  position: sticky;
  top: 0;
  background: var(--page);
  padding: 10px 0 3px;
  gap: 6px;
  z-index: 1;
}
.person-choices { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; }
.person-tabs button {
  padding: 0 12px;
  height: 36px;
  gap: 5px;
  border-radius: 12px;
  font-size: 14px;
  color: var(--muted);
  background: white;
  flex: none;
}
.person-tabs button:focus-visible { outline-offset: -3px; }
.person-tabs [aria-pressed=true] { background: var(--accent); color: white; }
.person-tab bdi { max-width: 8em; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.icon { width: 17px; }
.cart-heading { gap: 6px; flex-wrap: wrap; }
.cart-heading .people-button { margin-left: auto; color: var(--accent); gap: 4px; font-weight: 600; }
.breakdown { background: white; border-radius: 14px; padding: 0 12px; margin-bottom: 9px; }
.toggle-totals { width: 100%; min-height: 44px; font-size: 14px; color: var(--accent); }
.toggle-totals[aria-expanded=true] .icon { transform: rotate(180deg); }
.person-total { width: 100%; min-height: 43px; color: var(--muted); font-size: 14px; }
.person-total + .person-total { border-top: 1px solid var(--line); }
.person-total bdi { color: #13294c; text-align: left; margin-right: auto; overflow-wrap: anywhere; }
.person-total span, .person-total strong { white-space: nowrap; }
.person-total strong { color: var(--accent); min-width: 5em; text-align: right; }
.person-total .icon { width: 14px; }
.combined-count { color: var(--accent); font-size: 17px; }
.allocations { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
.allocations span { padding: 2px 6px; border-radius: 6px; color: #425a7d; background: var(--page); font-size: 12px; overflow-wrap: anywhere; }
.warning, .line-info .limit-warning { color: #885312; background: #fff2d5; border-radius: 10px; padding: 7px 9px; font-size: 13px; }
.warning { margin: 0 0 8px; }
.line-info .limit-warning { margin: 6px 0 0; }
@media (max-width: 380px) {
  .cart-heading, .cart-heading button { font-size: 12px; }
  .cart-heading { gap: 2px; }
  .cart-heading button { min-width: 36px; }
}
</style>
