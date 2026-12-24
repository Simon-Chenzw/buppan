<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { Product, Variant } from './catalog'
import type { Exchange } from './useExchange'
import type { Plan } from './usePlanner'
import GiftProgress from './components/GiftProgress.vue'
import Icon from './components/Icon.vue'
import OrderItems from './components/OrderItems.vue'
import OrderRoster from './components/OrderRoster.vue'
import OrderTotal from './components/OrderTotal.vue'

export type ListView = 'mine' | 'group'
const props = defineProps<{ plan: Plan; exchange: Exchange; notice: string }>()
const emit = defineEmits<{
  shop: []
  open: [mode: 'clear' | 'share' | 'add' | 'purchaseImage']
  import: []
  select: [id: string]
  details: [product: Product, variant: Variant]
}>()
const view = defineModel<ListView>('view', { required: true })
const { concert, me, friends, orders, summary } = props.plan
const grouped = computed(() => view.value === 'group')
const count = computed(() => grouped.value ? summary.value.count : me.selection.count.value)
const total = computed(() => grouped.value ? summary.value.total : me.selection.total.value)
const mineTab = useTemplateRef('mineTab')
const groupTab = useTemplateRef('groupTab')

function switchTo(next: ListView) {
  if (view.value === next) return
  view.value = next
  window.scrollTo(0, 0)
}

function keyTab(event: KeyboardEvent) {
  const { key } = event
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return
  event.preventDefault()
  const mine = key === 'Home' || (key !== 'End' && grouped.value)
  switchTo(mine ? 'mine' : 'group')
  const activeTab = mine ? mineTab : groupTab
  activeTab.value?.focus({ preventScroll: true })
}

// Show a few real items from this performance before the first selection.
const sampleImages = concert.products.map((product, index) => product.variants[index]?.image ?? product.thumbnail.src)
const samples = [...new Set(sampleImages)].slice(0, 3)
</script>

<template>
  <main class="list-page">
    <div class="list-nav">
      <div class="list-tabs" role="tablist" aria-label="清单" :class="{ grouped }" @keydown="keyTab">
        <button id="mine-tab" ref="mineTab" role="tab" class="mine-tab" aria-controls="list-content"
          :aria-selected="!grouped" :tabindex="grouped ? -1 : 0" @click="switchTo('mine')">
          <Icon name="list" />我的清单
        </button>
        <button id="group-tab" ref="groupTab" role="tab" class="group-tab" aria-controls="list-content"
          :aria-selected="grouped" :tabindex="grouped ? 0 : -1" @click="switchTo('group')">
          <Icon name="people" />代购清单
        </button>
      </div>
    </div>

    <div id="list-content" role="tabpanel" :aria-labelledby="grouped ? 'group-tab' : 'mine-tab'">
      <div v-if="grouped || count" class="list-heading">
        <GiftProgress v-if="count" :plan="plan" :total="total" :purchasing="grouped" compact />
        <template v-if="grouped">
          <h2>收单明细 <small>{{ friends.length }} 位朋友</small></h2>
          <button class="add-person" @click="emit('open', 'add')"><Icon name="plus" />手动添加</button>
        </template>
        <template v-else>
          <h2>已选商品 <small>{{ me.selection.lines.value.length }} 款</small></h2>
          <button class="clear-button" @click="emit('open', 'clear')"><Icon name="trash" />清空</button>
        </template>
      </div>
      <OrderRoster v-if="grouped" :plan="plan" @select="emit('select', $event)" @own="switchTo('mine')" />
      <div v-else-if="count" class="product-list">
        <OrderItems :plan="plan" :person="me" hide-gift @details="(product, variant) => emit('details', product, variant)" />
      </div>
      <div v-else class="empty-list">
        <button class="samples" aria-label="浏览本场商品" @click="emit('shop')">
          <img v-for="src in samples" :key="src" :src="src" alt="" />
        </button>
        <h3>还没有选购商品</h3>
        <p>本场共 {{ concert.products.length }} 款商品，选好后会自动加入清单</p>
      </div>
      <p v-if="notice && (count || grouped)" class="notice" role="status"><Icon name="check" />{{ notice }}</p>
    </div>

    <footer class="list-footer" :class="{ populated: count }">
      <OrderTotal :plan="plan" :exchange="exchange" :people="grouped ? orders.length : undefined"
        :count="count" :total="total" :stacked="!!count">
        <div class="list-actions">
          <template v-if="count">
            <button class="purchase-image-button" aria-haspopup="dialog" @click="emit('open', 'purchaseImage')">
              <Icon name="receipt" />采购图
            </button>
            <button class="share-button" aria-haspopup="dialog" @click="emit('open', 'share')">
              <Icon name="share" />分享图
            </button>
          </template>
          <button v-if="!grouped" class="primary shop-button" @click="emit('shop')">
            <Icon name="bag" />{{ count ? '继续选购' : '去商城选购' }}
          </button>
          <button v-else class="primary group-import" @click="emit('import')">
            <Icon name="plus" />{{ count ? '导入清单' : '导入朋友清单' }}
          </button>
        </div>
      </OrderTotal>
    </footer>
  </main>
</template>

<style scoped>
.list-page {
  display: flex;
  flex-direction: column;
  flex: 1;
}
.list-nav, #list-content { width: var(--list-width); margin-inline: auto; }
.list-nav {
  position: sticky;
  top: env(safe-area-inset-top);
  z-index: 2;
  background: var(--page);
  padding-block: 10px 4px;
}
.list-tabs {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: white;
  border-radius: 16px;
  padding: 4px;
  box-shadow: 0 2px 8px #163e7a0d;
}
.list-tabs::before {
  content: "";
  position: absolute;
  inset: 4px auto 4px 4px;
  width: calc(50% - 4px);
  border-radius: 12px;
  background: var(--accent);
  box-shadow: 0 2px 6px var(--tint);
  transition: transform .2s ease;
}
.list-tabs.grouped::before { transform: translateX(100%); }
.list-tabs button { height: 42px; position: relative; color: var(--muted); font-size: 16px; border-radius: 12px; }
.list-tabs button[aria-selected=true] { color: white; }
.list-tabs .icon { width: 19px; }
@media (prefers-reduced-motion: reduce) {
  .list-tabs::before, .list-tabs button { transition: none; }
}
#list-content { flex: 1; display: flex; flex-direction: column; padding-bottom: 12px; }
.list-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; }
.list-heading > .gift { width: 100%; margin-top: 6px; padding: 10px 13px; border-radius: 14px; }
.list-heading h2 { display: flex; align-items: center; gap: 8px; font-size: 16px; }
.list-heading small { font-size: 13px; color: var(--muted); font-weight: 500; }
.list-heading button { min-height: 44px; min-width: 44px; font-size: 14px; color: var(--accent); gap: 4px; }
.list-heading .clear-button { color: var(--muted); }
.list-heading .icon { width: 17px; }
.product-list { background: white; border-radius: 16px; padding-inline: var(--gutter); }
.product-list :deep(.line) { margin: 0; border-radius: 0; padding: 10px 0; gap: 12px; }
.product-list :deep(.line + .line) { border-top: 1px solid var(--line); }
.product-list :deep(.thumb) { height: clamp(76px, 22vw, 94px); }
.product-list :deep(.variant-text) { margin: 2px 0; }
.product-list :deep(.stepper button) { border-radius: 50%; background: var(--tint); box-shadow: none; }
.product-list :deep(.stepper button:last-child:enabled) { background: var(--accent); }
.product-list :deep(.stepper button:disabled) { background: #f1f4f9; }
.notice .icon { width: 15px; height: 15px; margin-right: 5px; vertical-align: -2px; }
.populated { padding-top: 0; }
.list-actions { width: 44%; max-width: 210px; }
.populated .list-actions {
  display: grid;
  grid-template-columns: 1fr 1fr 1.4fr;
  width: 100%;
  max-width: none;
  gap: 8px;
}
.list-actions button { border-radius: 13px; gap: 5px; font-size: 15px; min-height: 46px; }
.list-actions button:not(.primary) { color: var(--accent-dark); background: var(--tint); }
.list-actions .primary { width: 100%; max-width: none; }
.list-actions .icon { width: 19px; }
@media (max-width: 360px) {
  .list-actions button { gap: 3px; font-size: 14px; }
  .list-actions .icon { width: 16px; }
  .product-list :deep(.line) { gap: 8px; }
}
.empty-list { margin: auto; padding-block: 32px; text-align: center; color: var(--muted); }
.empty-list h3 { color: #13294c; font-size: 19px; margin-block: 22px 6px; }
.empty-list p { font-size: 14px; }
.samples { gap: 0; padding: 16px 2px; }
.samples img {
  width: clamp(78px, 23vw, 112px);
  aspect-ratio: 4 / 5;
  object-fit: contain;
  padding: 7px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 6px 18px #14397621;
  transform: rotate(-13deg) translateY(9px);
}
.samples img:nth-child(2) { transform: translateY(-8px); z-index: 1; margin-inline: -10px; }
.samples img:nth-child(3) { transform: rotate(13deg) translateY(9px); }
@media (max-width: 380px) {
  .empty-list p { font-size: 13px; }
}
@media (max-height: 650px) {
  .empty-list { padding-block: 10px; }
  .empty-list h3 { margin-block: 10px 4px; }
}
@media (min-width: 521px) and (max-height: 520px) {
  .list-nav { padding-top: 6px; }
  .list-heading { margin-bottom: 4px; }
  .list-heading > .gift { order: 1; width: 54%; margin-top: 0; padding: 7px 10px; }
  .product-list :deep(.line) { padding: 6px 0; grid-template-columns: minmax(0, 1fr) auto; }
  .product-list :deep(.thumb) { width: 64px; height: 64px; }
  .product-list :deep(.line-info) { grid-template-columns: minmax(0, 1fr) auto auto; column-gap: 8px; }
  .product-list :deep(.variant-text) { grid-column: 1 / 3; }
  .product-list :deep(.line-info b) { grid-area: 1 / 3 / 3 / 4; }
  .product-list :deep(.stepper) { grid-area: 1 / 2; align-self: center; }
  .populated .list-actions { width: 62%; }
  .populated { padding-top: 4px; }
  .empty-list { display: grid; grid-template-columns: auto auto; column-gap: 4vw; text-align: left; padding-block: 0; }
  .samples { grid-row: 1 / 3; padding-block: 8px; }
  .samples img { width: min(10vw, 16dvh, 74px); padding: 4px; }
  .empty-list h3 { align-self: end; margin: 0 0 4px; }
}
</style>
