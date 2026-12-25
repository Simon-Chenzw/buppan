<script setup lang="ts">
import { computed, nextTick, onDeactivated, ref, shallowRef } from 'vue'
import type { Person } from './useGroup'
import type { Plan, StorageStatus } from './usePlanner'
import type { Exchange } from './useExchange'
import { matchesProduct, type Product, type Variant } from './catalog'
import Icon from './components/Icon.vue'
import GiftProgress from './components/GiftProgress.vue'
import OrderItems from './components/OrderItems.vue'
import ProductCard from './components/ProductCard.vue'
import Sheet from './components/Sheet.vue'
import ShopTotal from './components/ShopTotal.vue'

const props = withDefaults(defineProps<{
  plan: Plan
  exchange: Exchange
  storageStatus?: StorageStatus
  draft?: Person
  draftChanged?: boolean
  draftWarning?: string
}>(), { draftChanged: true })
const emit = defineEmits<{ finish: []; clear: []; details: [product: Product, variant?: Variant] }>()

const { concert, me, currency } = props.plan
const { products, members } = concert
const selection = computed(() => props.draft?.selection ?? me.selection)
const count = computed(() => selection.value.count.value)
const total = computed(() => selection.value.total.value)
const original = computed(() => props.plan.friends.value.find(p => p.id === props.draft?.id))
const transient = computed(() => props.storageStatus === 'unavailable' || props.storageStatus === 'newer')
const expanded = ref(false)

const caption = computed(() => {
  if (!props.draft) {
    if (transient.value) return '仅本页保留'
    return props.storageStatus === 'saving' ? '正在保存…' : count.value ? '已自动保存' : '尚未选购'
  }
  if (!original.value) return '共 ' + selection.value.lines.value.length + ' 款商品'
  const difference = total.value - original.value.selection.total.value
  if (!difference) return '与原单同价'
  return (difference > 0 ? '比原单多 ' : '比原单少 ') + currency.format(Math.abs(difference))
})
const checkout = computed(() => ({
  plan: props.plan,
  exchange: props.exchange,
  count: count.value,
  total: total.value,
  caption: caption.value,
  action: !props.draft ? '查看我的清单' : props.draft.id ? '保存修改' : '加入代购',
  disabled: !!props.draft && (!count.value || props.draftChanged === false),
}))
const draftNote = computed(() => props.draftWarning || (original.value && !count.value
  ? '如需移除整份清单，请取消补选后点「管理」。' : ''))
const trayHint = computed(() => {
  if (draftNote.value) return draftNote.value
  if (!count.value) return '还没有选购商品，收起后继续挑选。'
  if (!props.draft) return transient.value ? '本次调整仅在当前页面保留。' : '调整数量会自动保存到我的清单。'
  if (original.value) return '原清单仍是 ' + original.value.selection.count.value + ' 件。保存后才会更新代购合计。'
  return '点「加入代购」后，这 ' + count.value + ' 件才会计入合计。'
})

function closeTray() {
  if (!expanded.value) return false
  expanded.value = false
  return true
}

function finish() {
  closeTray()
  emit('finish')
}

defineExpose({ closeTray })
onDeactivated(closeTray)

const categories = ['全部分类', ...new Set(products.map(p => p.category))]
const section = shallowRef<typeof concert.sections[number]>()
const category = ref(categories[0])
const searchOpen = ref(false)
const searchInput = ref<HTMLInputElement>()
const query = ref('')
const layout = ref<'grid' | 'list'>('grid')

const filtered = computed(() => products.filter(product =>
  (!section.value || section.value.series.includes(product.series))
  && (category.value === categories[0] || product.category === category.value)
  && (matchesProduct(product, query.value)
    || product.variants.some(v => v.style && members[v.style]?.name.includes(query.value.trim()))),
))

function clearSearch() {
  category.value = categories[0]
  query.value = ''
}

async function toggleSearch() {
  searchOpen.value = !searchOpen.value
  if (!searchOpen.value) return clearSearch()
  await nextTick()
  searchInput.value?.focus()
}
</script>

<template>
  <main class="storefront">
    <div class="toolbar">
      <div class="tabs wrap">
        <nav aria-label="物贩系列">
          <button :aria-pressed="!section" @click="section = undefined">全部 <small>{{ products.length }}</small></button>
          <button v-for="item in concert.sections" :key="item.name" :aria-pressed="section === item"
            @click="section = item">{{ item.name }}</button>
        </nav>
        <button class="search-toggle" :aria-expanded="searchOpen" aria-controls="filters"
          :aria-label="searchOpen ? '关闭搜索和筛选' : '搜索和筛选'" @click="toggleSearch">
          <Icon :name="searchOpen ? 'close' : 'search'" />
        </button>
      </div>
      <div v-show="searchOpen" id="filters" class="wrap" @keydown.esc="toggleSearch">
        <div class="tools">
          <label class="search">
            <Icon name="search" />
            <input ref="searchInput" v-model="query" type="search" placeholder="搜索商品、款式或编号" aria-label="搜索商品、款式或编号" />
          </label>
          <div class="layouts">
            <button aria-label="网格视图" :aria-pressed="layout === 'grid'" @click="layout = 'grid'"><Icon name="grid" /></button>
            <button aria-label="列表视图" :aria-pressed="layout === 'list'" @click="layout = 'list'"><Icon name="list" /></button>
          </div>
        </div>
        <nav class="categories" aria-label="商品分类">
          <button v-for="item in categories" :key="item" :aria-pressed="category === item"
            @click="category = item">{{ item }}</button>
        </nav>
      </div>
    </div>

    <section v-if="filtered.length" class="wrap products" :class="layout" aria-label="物贩商品">
      <ProductCard v-for="product in filtered" :key="product.id" :product="product" :currency="currency"
        :count="selection.productCount(product)" @open="$emit('details', product)" @add="selection.change(product, product.variants[0], 1)" />
    </section>
    <div v-else class="empty">
      <Icon name="search" />
      <h2>没有匹配的商品</h2>
      <button @click="section = undefined; clearSearch()">查看全部商品</button>
    </div>
    <footer class="copyright">
      <a :href="concert.lineupUrl" target="_blank" rel="noopener">官方物贩图 <Icon name="external" /></a>
      <span>图片版权归各自权利人所有</span>
    </footer>
  </main>

  <footer class="summary list-footer">
    <template v-if="draft">
      <p v-if="draftNote" class="draft-note" role="alert">{{ draftNote }}</p>
      <div v-else class="draft-state" role="status">
        <strong>草稿未计入代购</strong>
        <span v-if="original">原 {{ original.selection.count.value }} 件 → 现 {{ count }} 件</span>
        <span v-else>正在为<bdi>{{ draft.name }}</bdi>选购</span>
      </div>
    </template>
    <GiftProgress v-else :plan="plan" :total="total" compact />
    <ShopTotal v-bind="checkout" @toggle="expanded = true" @finish="finish" />
  </footer>

  <Sheet v-if="expanded" class="review-tray" :title="draft ? draft.name + '的草稿' : '已选商品'" @close="closeTray">
    <template v-if="!draft && count" #actions>
      <button class="clear-button" @click="emit('clear')">清空</button>
    </template>
    <p class="tray-hint" :class="{ warning: draftNote }" role="status">{{ trayHint }}</p>
    <OrderItems :plan="plan" :person="draft ?? me" @details="(p, v) => emit('details', p, v)" />
    <template #footer="{ close }">
      <ShopTotal v-bind="checkout" expanded @toggle="close" @finish="finish" />
    </template>
  </Sheet>
</template>

<style scoped>
.draft-state, .draft-note {
  margin: -9px auto 9px;
  padding: 7px max(50% - 350px, var(--safe-side) + var(--gutter));
  font-size: 13px;
}
.draft-state {
  display: flex;
  align-items: center;
  gap: 10px;
  justify-content: space-between;
  background: #edf8f6;
  color: #006b5d;
  border-bottom: 1px solid #d6eae7;
}
.draft-state strong { flex: none; }
.draft-state strong::before {
  content: '';
  display: inline-block;
  width: 7px;
  height: 7px;
  background: #0d9182;
  border-radius: 50%;
  margin-right: 6px;
}
.draft-state span { display: flex; min-width: 0; white-space: nowrap; }
.draft-state bdi, .review-tray :deep(h2) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.review-tray :deep(footer) { padding-block: 10px; }
.tray-hint { font-size: 13px; margin-bottom: 12px; padding: 8px 12px; border-radius: 8px; color: #415e84; background: var(--page); }
.draft-note, .warning { background: #fff3d7; color: #79400b; }
.clear-button { min-width: 44px; min-height: 44px; margin-block: -6px; font-size: 14px; color: var(--muted); }
@media (min-width: 521px) and (max-height: 520px) {
  .draft-state, .draft-note { margin-block: -4px 4px; padding-block: 4px; }
  .review-tray :deep(footer) { padding-block: 5px; }
}
</style>
