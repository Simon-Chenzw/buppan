<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import concert from './events/mygo-9th-hk/event.json'
import { limitText, variantName, type Product, type Variant } from './catalog'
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
const panel = shallowRef<'info' | Product>()
const preview = shallowRef<{ product: Product; variant?: Variant }>()
const { quantity, productCount, canAdd, change } = useSelection(products)
const currency = new Intl.NumberFormat('zh-CN', {
  style: 'currency', currency: concert.currency, minimumFractionDigits: 0,
})
const currencySymbol = currency.formatToParts(0).find(part => part.type === 'currency')?.value ?? concert.currency

function member(variant: Variant) {
  return variant.style ? members[variant.style] : undefined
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
      </div>
      <div class="details wrap">
        <h2>{{ concert.location }}站物贩</h2>
        <span class="stripes" aria-hidden="true"></span>
        <span class="venue">{{ concert.venue }}</span>
        <time :datetime="concert.date">{{ concert.date.replaceAll('-', '.') }}</time>
      </div>
    </header>

    <main>
      <section class="wrap products grid" aria-label="物贩商品">
        <ProductCard v-for="product in products" :key="product.id" :product="product" :symbol="currencySymbol"
          :count="productCount(product)" @open="panel = product" @add="change(product, product.variants[0], 1)" />
      </section>
      <footer class="copyright">
        <a :href="concert.lineupUrl" target="_blank" rel="noopener">官方物贩图 <Icon name="external" /></a>
        <span>商品图与演出主视觉 ©BanG Dream! Project</span>
      </footer>
    </main>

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
        <a :href="concert.lineupUrl" target="_blank" rel="noopener">官方物贩图 <Icon name="external" /></a>
        <a :href="concert.rulesUrl" target="_blank" rel="noopener">预约及现场规则 <Icon name="external" /></a>
      </div>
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
