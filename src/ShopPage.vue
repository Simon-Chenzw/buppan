<script setup lang="ts">
import { computed, nextTick, ref, shallowRef } from 'vue'
import type { Person } from './useGroup'
import type { Plan } from './usePlanner'
import type { Exchange } from './useExchange'
import { matchesProduct, type Product } from './catalog'
import Icon from './components/Icon.vue'
import GiftProgress from './components/GiftProgress.vue'
import OrderTotal from './components/OrderTotal.vue'
import ProductCard from './components/ProductCard.vue'

const props = defineProps<{ plan: Plan; draft?: Person; exchange: Exchange }>()
defineEmits<{ cart: []; details: [product: Product] }>()

const { concert, me, currency } = props.plan
const { products, members } = concert
const selection = computed(() => props.draft?.selection ?? me.selection)
const count = computed(() => selection.value.count.value)
const total = computed(() => selection.value.total.value)
// A friend may want to save a draft after removing its last item.
const showCheckout = computed(() => count.value > 0 || !!props.draft)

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

  <footer v-if="showCheckout || concert.gift" class="summary list-footer">
    <GiftProgress :plan="plan" :total="total" compact />
    <OrderTotal v-if="showCheckout" :plan="plan" :count="count" :total="total" :exchange="exchange">
      <button class="primary open-cart" @click="$emit('cart')">
        <Icon name="bag" />查看购物车
      </button>
    </OrderTotal>
  </footer>
</template>
