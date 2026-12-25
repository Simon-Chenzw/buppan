<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import type { Product, Variant } from './catalog'
import type { Exchange } from './useExchange'
import type { Plan } from './usePlanner'
import GiftProgress from './components/GiftProgress.vue'
import Icon from './components/Icon.vue'
import OrderItems from './components/OrderItems.vue'
import OrderRoster from './components/OrderRoster.vue'
import OrderTotal from './components/OrderTotal.vue'

export type ListView = 'mine' | 'group'
const props = defineProps<{ plan: Plan; exchange: Exchange }>()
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
const hasEntries = computed(() => grouped.value ? friends.value.length > 0 : count.value > 0)
const mineTab = useTemplateRef('mineTab')
const groupTab = useTemplateRef('groupTab')
const editing = ref(false)
watch([view, hasEntries], () => { editing.value = false })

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
      <div class="list-tabs" :class="{ grouped }" role="tablist" aria-label="清单" @keydown="keyTab">
        <button id="mine-tab" ref="mineTab" role="tab" class="mine-tab" aria-controls="list-content"
          :aria-selected="!grouped" :tabindex="grouped ? -1 : 0" @click="switchTo('mine')">我的清单</button>
        <button id="group-tab" ref="groupTab" role="tab" class="group-tab" aria-controls="list-content"
          :aria-selected="grouped" :tabindex="grouped ? 0 : -1" @click="switchTo('group')">代购清单</button>
      </div>
      <button v-if="grouped && hasEntries" class="add-person" aria-haspopup="dialog" @click="emit('open', 'add')">
        <Icon name="plus" />手动添加
      </button>
      <template v-if="!grouped && count">
        <button v-if="editing" class="clear-button" aria-haspopup="dialog" @click="emit('open', 'clear')">清空</button>
        <button class="edit-items" aria-controls="list-content" @click="editing = !editing">{{ editing ? '完成' : '编辑' }}</button>
      </template>
    </div>

    <div id="list-content" role="tabpanel" :aria-labelledby="grouped ? 'group-tab' : 'mine-tab'">
      <OrderRoster v-if="grouped && hasEntries" :plan="plan" @select="emit('select', $event)" @own="switchTo('mine')" />
      <div v-else-if="grouped" class="empty-list">
        <Icon name="people" />
        <h2>还没有朋友的清单</h2>
        <button class="primary group-import" @click="emit('import')">导入朋友清单</button>
        <button class="add-person" aria-haspopup="dialog" @click="emit('open', 'add')">手动添加</button>
      </div>
      <div v-else-if="count" class="product-list">
        <OrderItems :plan="plan" :person="me" :mode="editing ? 'edit' : 'summary'"
          @details="(product, variant) => emit('details', product, variant)" />
      </div>
      <div v-else class="empty-list">
        <button class="samples" aria-label="浏览本场商品" @click="emit('shop')">
          <img v-for="src in samples" :key="src" :src="src" alt="" />
        </button>
        <h2>还没有选购商品</h2>
        <p>本场共 {{ concert.products.length }} 款商品</p>
        <button class="primary shop-button" @click="emit('shop')">去商城选购</button>
      </div>
    </div>

    <footer v-if="hasEntries" class="list-footer">
      <GiftProgress v-if="count" :plan="plan" :total="total" :purchasing="grouped" compact />
      <OrderTotal :plan="plan" :exchange="exchange" :people="grouped ? orders.length : undefined"
        :count="count" :total="total">
        <div class="list-actions">
          <template v-if="count">
            <button class="purchase-image-button" aria-haspopup="dialog" @click="emit('open', 'purchaseImage')">
              <Icon name="receipt" />采购图
            </button>
            <button class="share-button" aria-haspopup="dialog" @click="emit('open', 'share')">
              <Icon name="share" />分享
            </button>
          </template>
          <button v-if="!grouped" class="primary shop-button" @click="emit('shop')">继续选购</button>
          <button v-else class="primary group-import" @click="emit('import')">导入清单</button>
        </div>
      </OrderTotal>
    </footer>
  </main>
</template>

<style scoped>
.list-page {
  --divider: #e9edf3;
  --secondary: #637085;
  display: flex;
  flex-direction: column;
  flex: 1;
  color: #152239;
  background: white;
}
.list-nav, #list-content { width: var(--list-width); margin-inline: auto; }
.list-nav {
  position: sticky;
  top: env(safe-area-inset-top);
  z-index: 2;
  display: flex;
  align-items: center;
  padding-block: 3px;
  gap: 6px;
  background: white;
  border-bottom: 1px solid var(--divider);
  box-shadow: 0 calc(-1 * env(safe-area-inset-top)) white;
}
.list-tabs {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  /* Reserve two 44px actions and their gaps so the tabs never shift during editing. */
  width: min(232px, 100% - 100px);
  margin-right: auto;
  border-radius: 13px;
  background: #eff2f7;
}
.list-tabs::before {
  content: "";
  position: absolute;
  inset: 3px auto 3px 3px;
  width: calc(50% - 3px);
  border-radius: 10px;
  background: var(--accent);
  transition: transform .18s ease;
}
.list-tabs.grouped::before { transform: translateX(100%); }
.list-tabs button { position: relative; min-height: 44px; font-size: 16px; color: #495b73; border-radius: 12px; }
.list-tabs button[aria-selected=true] { color: white; font-weight: 700; }
@media (prefers-reduced-motion: reduce) {
  .list-tabs::before, .list-tabs button { transition: none; }
}
.list-nav > button { min-width: 44px; min-height: 44px; color: var(--accent-dark); font-size: 14px; gap: 3px; }
.list-nav > button:last-child { justify-content: flex-end; }
.list-nav .clear-button { color: var(--secondary); font-weight: 500; }
.list-nav .icon { width: 16px; }
#list-content { flex: 1; display: flex; flex-direction: column; }
.list-footer { border-color: var(--divider); box-shadow: 0 -4px 14px #142c4a06; }
.checkout { flex-wrap: wrap; row-gap: 4px; }
.checkout :deep(.exchange-toggle) { flex-basis: min-content; }
.checkout :deep(.breakdown) { flex-wrap: wrap; row-gap: 0; }
.checkout :deep(.estimate) { overflow: visible; }
.list-footer .gift { padding-bottom: 9px; }
.gift :deep(strong), .gift :deep(b) { color: inherit; font-weight: 600; }
.gift :deep(div > span) { color: var(--secondary); }
.gift :deep(.icon) { color: var(--accent); padding: 0; }
.gift :deep(progress) { height: 3px; margin-top: 6px; }
.list-actions { display: flex; align-items: center; margin-left: auto; gap: 4px; }
.list-actions button:not(.primary) {
  min-height: 46px;
  min-width: 44px;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
  font-weight: 500;
}
.list-actions .icon { stroke-width: 1.8; }
.list-actions .primary, .empty-list .primary {
  min-height: 46px;
  border-radius: 13px;
  width: auto;
  padding-inline: clamp(12px, 4vw, 32px);
  background: var(--accent);
}
.empty-list {
  margin: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-block: 32px calc(56px + env(safe-area-inset-bottom));
  color: var(--secondary);
}
.empty-list > .icon { width: 52px; height: 52px; stroke-width: 1.35; color: var(--accent); }
.empty-list h2 { color: #152239; font-size: 19px; margin: 18px 0 4px; }
.empty-list p { font-size: 14px; }
.empty-list .primary { width: 180px; margin: 22px 0 0; }
.empty-list .add-person { min-height: 44px; margin-top: 4px; font-size: 14px; color: var(--accent-dark); }
.samples { gap: 0; padding: 16px 2px; }
.samples img {
  width: clamp(78px, 23vw, 112px);
  aspect-ratio: 4 / 5;
  object-fit: contain;
  padding: 7px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 5px 18px #1439761a;
  transform: rotate(-13deg) translateY(9px);
}
.samples img:nth-child(2) { transform: translateY(-8px); z-index: 1; margin-inline: -10px; }
.samples img:nth-child(3) { transform: rotate(13deg) translateY(9px); }
@media (max-width: 360px) {
  .list-actions { gap: 0; }
  .list-actions .primary { padding-inline: 12px; }
}
@media (min-width: 520px) {
  .list-actions { gap: 12px; }
}
@media (max-height: 520px) {
  .list-nav { padding-block: 0; }
  .empty-list { padding-block: 12px; }
  .empty-list > .icon { display: none; }
  .empty-list h2 { margin-top: 0; }
  .empty-list .primary { margin-top: 8px; }
  .samples img { width: min(10vw, 16dvh, 74px); padding: 4px; }
}
</style>
