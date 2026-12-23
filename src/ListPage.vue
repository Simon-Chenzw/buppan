<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import type { Product, Variant } from './catalog'
import type { Exchange } from './useExchange'
import type { Plan } from './usePlanner'
import Icon from './components/Icon.vue'
import OrderItems from './components/OrderItems.vue'
import OrderRoster from './components/OrderRoster.vue'
import OrderTotal from './components/OrderTotal.vue'

export type ListView = 'mine' | 'people' | 'purchase'
const props = defineProps<{ plan: Plan; exchange: Exchange; notice: string }>()
const emit = defineEmits<{
  shop: []
  open: [mode: 'clear' | 'share' | 'add']
  import: []
  select: [id: string]
  zoom: [product: Product, variant: Variant]
}>()
const view = defineModel<ListView>('view', { required: true })
const { concert, me, orders, summary } = props.plan
const grouped = computed(() => view.value !== 'mine')
const count = computed(() => grouped.value ? summary.value.count : me.selection.count.value)
const total = computed(() => grouped.value ? summary.value.total : me.selection.total.value)
const items = useTemplateRef('items')
const mineTab = useTemplateRef('mineTab')
const groupTab = useTemplateRef('groupTab')
const lastGroup = ref<'people' | 'purchase'>('people')
watch(view, next => {
  if (next !== 'mine') lastGroup.value = next
}, { immediate: true })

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
  switchTo(mine ? 'mine' : lastGroup.value)
  const activeTab = mine ? mineTab : groupTab
  activeTab.value?.focus({ preventScroll: true })
}

// Show a few real items from this performance before the first selection.
const samples = computed(() => ['徽章', '立牌', '收藏'].map((category, index) => {
  const product = concert.products.find(p => p.category === category) ?? concert.products[index]
  return product?.variants[index]?.image ?? product?.thumbnail.src
}).filter(Boolean))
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
          :aria-selected="grouped" :tabindex="grouped ? 0 : -1" @click="switchTo(lastGroup)">
          <Icon name="people" />代购清单
        </button>
      </div>
      <div v-if="grouped" class="group-tabs" role="group" aria-label="代购视图">
        <button class="orders-tab" :aria-pressed="view === 'people'" @click="switchTo('people')">按人收单</button>
        <button class="purchase-tab" :aria-pressed="view === 'purchase'" @click="switchTo('purchase')">现场采购</button>
      </div>
    </div>

    <div id="list-content" role="tabpanel" :aria-labelledby="grouped ? 'group-tab' : 'mine-tab'">
      <OrderRoster v-if="view === 'people'" :plan="plan" @select="emit('select', $event)"
        @own="switchTo('mine')" @add="emit('open', 'add')" />
      <template v-else>
        <div v-if="!grouped && count" class="list-heading">
          <strong>已选商品 <small>{{ me.selection.lines.value.length }} 款</small></strong>
          <button class="clear-button" @click="emit('open', 'clear')">清空</button>
          <button class="share-button" aria-label="分享我的清单" @click="emit('open', 'share')">
            <Icon name="share" />分享
          </button>
        </div>
        <div v-else-if="grouped && count" class="list-heading">
          <strong>合并采购 <small>{{ summary.lines.length }} 款</small></strong>
          <small>{{ orders.some(p => p.id === 'me') ? '含我的清单' : '仅朋友的清单' }}</small>
        </div>
        <OrderItems :key="view" ref="items" :plan="plan" :person="me" :purchasing="grouped"
          @select="emit('select', $event)" @zoom="(product, variant) => emit('zoom', product, variant)">
          <template #empty>
            <div v-if="grouped" class="empty">
              <Icon name="people" />
              <h3>还没有要一起买的商品</h3>
              <p>在「按人收单」中添加朋友，或勾选自己的清单。</p>
            </div>
            <div v-else class="empty-list">
              <button class="samples" aria-label="浏览本场商品" @click="emit('shop')">
                <img v-for="src in samples" :key="src" :src="src" alt="" />
              </button>
              <h3>还没有选购商品</h3>
              <p>本场共 {{ concert.products.length }} 款商品，选好后会自动加入清单</p>
            </div>
          </template>
        </OrderItems>
      </template>
      <p v-if="notice && (count || grouped)" class="notice" role="status">{{ notice }}</p>
    </div>

    <footer class="list-footer">
      <OrderTotal :plan="plan" :exchange="exchange" :people="grouped ? orders.length : undefined"
        :count="count" :total="total">
        <button v-if="!grouped" class="primary shop-button" @click="emit('shop')">
          <Icon name="bag" />{{ count ? '继续选购' : '去商城选购' }}
        </button>
        <button v-else-if="view === 'people'" class="primary group-import" @click="emit('import')">
          <Icon name="plus" />导入朋友清单
        </button>
        <button v-else-if="count" class="primary toggle-all" :aria-expanded="items?.allExpanded" @click="items?.toggleAll()">
          <Icon name="people" />{{ items?.allExpanded ? '收起分配' : '展开分配' }}
        </button>
        <button v-else class="primary" @click="switchTo('people')">去收单</button>
      </OrderTotal>
    </footer>
  </main>
</template>

<style scoped>
.list-page {
  --list-width: min(700px, 100% - 2 * (var(--safe-side) + var(--gutter)));
  display: flex;
  flex-direction: column;
  flex: 1;
}
.list-nav, #list-content, .list-footer .checkout { width: var(--list-width); margin-inline: auto; }
.list-nav {
  position: sticky;
  top: env(safe-area-inset-top);
  z-index: 2;
  background: var(--page);
  padding-top: 12px;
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
.group-tabs { display: flex; border-bottom: 1px solid var(--line); }
.group-tabs button { position: relative; flex: 1; height: 46px; color: var(--muted); font-size: 14px; }
.group-tabs [aria-pressed=true] { color: var(--accent); }
.group-tabs [aria-pressed=true]::after {
  content: "";
  position: absolute;
  bottom: 0;
  width: 30px;
  height: 3px;
  border-radius: 4px;
  background: currentColor;
}
#list-content { flex: 1; display: flex; flex-direction: column; padding-bottom: 12px; }
.list-heading { display: flex; align-items: center; gap: 8px; min-height: 50px; }
.list-heading strong { margin-right: auto; }
.list-heading small { font-size: 13px; color: var(--muted); font-weight: 400; margin-left: 4px; }
.list-heading button { min-height: 44px; min-width: 44px; font-size: 14px; color: var(--muted); }
.list-heading .share-button { color: var(--accent); gap: 4px; }
.share-button .icon { width: 17px; }
.list-heading + :deep(.line) { margin-top: 0; }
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
.list-footer {
  position: sticky;
  bottom: 0;
  z-index: 2;
  background: white;
  padding: 4px 0 calc(12px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
  box-shadow: 0 -4px 20px #123a7309;
}
.list-footer .checkout { margin-top: 0; }
.list-footer .primary { width: 48%; gap: 6px; }
@media (max-width: 380px) {
  .list-footer .primary { font-size: 14px; }
  .list-footer .icon { width: 16px; }
  .empty-list p { font-size: 13px; }
}
@media (max-height: 650px) {
  .empty-list { padding-block: 10px; }
  .empty-list h3 { margin-block: 10px 4px; }
}
@media (min-width: 521px) and (max-height: 520px) {
  .list-nav { padding-top: 6px; }
  .empty-list { display: grid; grid-template-columns: auto auto; column-gap: 4vw; text-align: left; padding-block: 0; }
  .samples { grid-row: 1 / 3; padding-block: 8px; }
  .samples img { width: min(10vw, 16dvh, 74px); padding: 4px; }
  .empty-list h3 { align-self: end; margin: 0 0 4px; }
  .list-footer { padding-bottom: calc(4px + env(safe-area-inset-bottom)); }
  .list-footer .checkout {
    display: grid;
    grid-template-columns: 1fr minmax(0, 1.4fr) 1fr;
    gap: 10px;
    align-items: center;
  }
  .list-footer :deep(.checkout-total) { display: contents; }
  .list-footer :deep(.exchange-toggle) {
    grid-area: 1 / 2;
    flex-direction: column;
    justify-content: center;
    border: 0;
    margin: 0;
    font-size: 12px;
  }
  .list-footer .primary { width: 100%; min-height: 44px; font-size: 14px; }
}
</style>
