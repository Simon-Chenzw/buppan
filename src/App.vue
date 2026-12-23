<script setup lang="ts">
import { computed, nextTick, ref, shallowRef } from 'vue'
import concert from './events/mygo-9th-hk/event.json'
import { limitText, matchesProduct, printedNumber, variantName, type Product, type Variant } from './catalog'
import { useSelection } from './useSelection'
import Icon from './components/Icon.vue'
import ImageViewer from './components/ImageViewer.vue'
import ProductCard from './components/ProductCard.vue'
import ProductImage from './components/ProductImage.vue'
import QuantityStepper from './components/QuantityStepper.vue'
import Sheet from './components/Sheet.vue'
import './style.css'

const products: Product[] = concert.products
const [artist, ...show] = concert.name.split(' ')
const members: Record<string, { name: string; color: string }> = concert.members
const categories = ['全部分类', ...new Set(products.map(p => p.category))]
const section = shallowRef<typeof concert.sections[number]>()
const category = ref(categories[0])
const searchOpen = ref(false)
const searchInput = ref<HTMLInputElement>()
const query = ref('')
const layout = ref<'grid' | 'list'>('grid')
const panel = shallowRef<'info' | 'cart' | Product>()
const preview = shallowRef<{ product: Product; variant?: Variant }>()
const { quantity, productCount, canAdd, change, lines, count, total } = useSelection(products)
const currency = new Intl.NumberFormat('zh-CN', {
  style: 'currency', currency: concert.currency, minimumFractionDigits: 0,
})
const currencySymbol = currency.formatToParts(0).find(part => part.type === 'currency')?.value ?? concert.currency

function member(variant: Variant) {
  return variant.style ? members[variant.style] : undefined
}

const filtered = computed(() => products.filter(product =>
  (!section.value || section.value.series.includes(product.series))
  && (category.value === categories[0] || product.category === category.value)
  && (matchesProduct(product, query.value)
    || product.variants.some(v => member(v)?.name.includes(query.value.trim()))),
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

const subtotal = computed(() => {
  const product = panel.value
  if (typeof product !== 'object') return 0
  return product.variants.reduce((sum, v) => sum + v.price * quantity(v), 0)
})
</script>

<template>
  <div class="app" :style="{ '--theme': concert.themeColor }">
    <header class="hero">
      <img class="sky" :src="concert.cover" alt="" />
      <img class="artwork" :src="concert.artwork" alt="" fetchpriority="high" />
      <div class="topbar wrap">
        <h1 class="branding"><strong>{{ artist }}</strong> {{ show.join(' ') }}</h1>
        <button class="info-button" aria-label="物贩须知" @click="panel = 'info'"><Icon name="info" />须知</button>
        <button class="cart-button" :aria-label="'我的清单，已选 ' + count + ' 件'" @click="panel = 'cart'">
          <Icon name="bag" /><span v-if="count">{{ count }}</span>
        </button>
      </div>
      <div class="details wrap">
        <h2>{{ concert.location }}站物贩</h2>
        <span class="stripes" aria-hidden="true"></span>
        <span class="venue">{{ concert.venue }}</span>
        <time :datetime="concert.date">{{ concert.date.replaceAll('-', '.') }}</time>
      </div>
    </header>

    <main>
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
              <input ref="searchInput" v-model="query" type="search" placeholder="搜索商品、角色或编号" aria-label="搜索商品、角色或编号" />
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
        <ProductCard v-for="product in filtered" :key="product.id" :product="product" :symbol="currencySymbol"
          :count="productCount(product)" @open="panel = product" @add="change(product, product.variants[0], 1)" />
      </section>
      <div v-else class="empty">
        <Icon name="search" />
        <h2>没有匹配的商品</h2>
        <button @click="section = undefined; clearSearch()">查看全部商品</button>
      </div>
      <footer class="copyright">
        <a :href="concert.lineupUrl" target="_blank" rel="noopener">官方物贩图 <Icon name="external" /></a>
        <span>商品图与演出主视觉 ©BanG Dream! Project</span>
      </footer>
    </main>

    <button v-if="count" class="summary" :aria-label="'查看清单，已选 ' + count + ' 件，合计 ' + currency.format(total)" @click="panel = 'cart'">
      <span class="bag"><Icon name="bag" /><span>{{ count }}</span></span>
      <strong>{{ currency.format(total) }}</strong>
      <span class="primary"><Icon name="list" />查看清单</span>
    </button>

    <Sheet v-if="panel === 'info'" title="物贩须知" @close="panel = undefined">
      <div class="instructions">
        <h3>{{ concert.name }} · {{ concert.location }}站</h3>
        <p>{{ concert.subtitle }}</p>
        <p>{{ concert.date.replaceAll('-', '.') }} · {{ concert.venue }}</p>
        <p>物贩　{{ concert.saleHall }}　{{ concert.saleHours }}<br />
          演出　{{ concert.showHall }}　{{ concert.showTime }} 开演（预计）</p>
        <p>仅限持票观众购买。日间场贩需通过 THE GULU 提前预约，演出结束后另开放 1 小时免预约排队购买。</p>
        <h3>选购说明</h3>
        <p>商品编号与官方物贩图一致，价格以港币（{{ concert.currency }}）计算。点击商品可查看大图、款式与限购数量。</p>
        <p>清单仅用于现场选购参考，不能下单或预约。刷新或关闭页面后清单会清空。</p>
        <a :href="concert.lineupUrl" target="_blank" rel="noopener">官方物贩图 <Icon name="external" /></a>
        <a :href="concert.rulesUrl" target="_blank" rel="noopener">预约及现场规则 <Icon name="external" /></a>
      </div>
    </Sheet>

    <Sheet v-else-if="panel === 'cart'" title="我的清单" cart @close="panel = undefined">
      <div v-if="!lines.length" class="empty">
        <Icon name="bag" />
        <h3>还没有选购商品</h3>
        <p>点击商品旁的 + 加入清单</p>
      </div>
      <template v-else>
        <div v-for="line in lines" :key="line.variant.id" class="line">
          <button class="thumb" :aria-label="'放大 ' + line.product.name + variantName(line.variant)"
            @click="preview = { product: line.product, variant: line.variant }">
            <ProductImage :product="line.product" :variant="line.variant" />
          </button>
          <div class="line-info">
            <strong>
              <span class="code">{{ printedNumber(line.variant) ?? line.product.id.padStart(2, '0') }}</span>
              {{ line.product.shortName ?? line.product.name }}
            </strong>
            <p>{{ [member(line.variant)?.name ?? variantName(line.variant), line.product.series].filter(Boolean).join(' · ') }}</p>
            <div class="line-controls">
              <b>{{ currency.format(line.subtotal) }}</b>
              <QuantityStepper :label="line.product.name + variantName(line.variant)" :count="line.count"
                :can-add="canAdd(line.product, line.variant)" @change="change(line.product, line.variant, $event)" />
            </div>
          </div>
        </div>
        <p class="notice">清单仅保留在当前页面，刷新后会清空。</p>
      </template>
      <template #footer="{ close }">
        <div class="total">合计 {{ count }} 件<strong>{{ currency.format(total) }}</strong></div>
        <button class="primary" @click="close">继续选购</button>
      </template>
    </Sheet>

    <Sheet v-else-if="panel" :title="panel.shortName ?? panel.name" :code="panel.id.padStart(2, '0')" @close="panel = undefined">
      <div class="detail" :class="{ compact: member(panel.variants[0]) }">
        <button class="enlarged" :aria-label="'放大 ' + panel.name" @click="preview = { product: panel }">
          <ProductImage :product="panel" />
          <Icon name="zoom" />
        </button>
        <div class="description">
          <p>{{ panel.series }}<template v-if="panel.shortName"> · {{ panel.name }}</template></p>
          <div class="limits">
            <b v-if="!panel.exclusive">{{ currency.format(panel.variants[0].price) }}</b>
            <span>{{ limitText(panel) }}<template v-if="panel.exclusive">，单枚和整盒二选一</template></span>
          </div>
        </div>
      </div>
      <div v-for="variant in panel.variants" :key="variant.id" class="option" :class="{ chosen: quantity(variant) }">
        <button v-if="variant.image" class="option-image" :aria-label="'放大 ' + variantName(variant)"
          @click="preview = { product: panel, variant }">
          <ProductImage :product="panel" :variant="variant" />
        </button>
        <div class="option-info">
          <strong>{{ member(variant)?.name || variantName(variant) || '数量' }}</strong>
          <p v-if="member(variant)"><i :style="{ background: member(variant)?.color }"></i>{{ variantName(variant) }}</p>
          <b v-if="panel.exclusive">{{ currency.format(variant.price) }}</b>
        </div>
        <QuantityStepper :label="panel.name + variantName(variant)" :count="quantity(variant)"
          :can-add="canAdd(panel, variant)" @change="change(panel, variant, $event)" />
      </div>
      <template #footer="{ close }">
        <div class="total">已选 {{ productCount(panel) }} 件<strong>{{ currency.format(subtotal) }}</strong></div>
        <button class="primary" @click="close"><Icon name="check" />确认选择</button>
      </template>
    </Sheet>
    <ImageViewer v-if="preview" v-bind="preview" @close="preview = undefined" />
  </div>
</template>
