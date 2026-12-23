<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import type { Plan, StorageStatus } from './usePlanner'
import { giftProgress, type ExchangeSettings } from './checkout'
import { useExchange } from './useExchange'
import { LIST_HASH } from './share'
import { limitText, matchesProduct, printedNumber, variantName, type Product, type Variant } from './catalog'
import PeopleSheet from './components/PeopleSheet.vue'
import EventPicker from './components/EventPicker.vue'
import ExchangeSheet from './components/ExchangeSheet.vue'
import ProfileSheet from './components/ProfileSheet.vue'
import Icon from './components/Icon.vue'
import ImageViewer from './components/ImageViewer.vue'
import ImportSheet from './components/ImportSheet.vue'
import ProductCard from './components/ProductCard.vue'
import ProductImage from './components/ProductImage.vue'
import QuantityStepper from './components/QuantityStepper.vue'
import ShareSheet from './components/ShareSheet.vue'
import Sheet from './components/Sheet.vue'

const props = defineProps<{
  plan: Plan
  plans: Plan[]
  username: string
  status: StorageStatus
  exchange: ExchangeSettings
}>()
const emit = defineEmits<{ switch: [plan: Plan]; rename: [name: string]; imported: [plan: Plan] }>()
// App keys this page by concert ID, so searches and open sheets belong to this concert only.
const { concert, current, selection, multiple, currency, adjusted } = props.plan
const sender = computed(() => current.value.id === 'me' ? props.username : current.value.name)
const fromCart = ref(false)
const { products, members } = concert
const [artist, ...show] = concert.name.split(' ')
const categories = ['全部分类', ...new Set(products.map(p => p.category))]
const section = shallowRef<typeof concert.sections[number]>()
const category = ref(categories[0])
const searchOpen = ref(false)
const searchInput = ref<HTMLInputElement>()
const query = ref('')
const layout = ref<'grid' | 'list'>('grid')
const panel = shallowRef<'info' | 'cart' | 'profile' | 'events' | 'clear' | 'share' | 'people' | Product>()
const incoming = ref<string>()
const preview = shallowRef<{ product: Product; variant?: Variant }>()
const count = computed(() => selection.value.count.value)
const total = computed(() => selection.value.total.value)
const lines = computed(() => selection.value.lines.value)
const gift = computed(() => giftProgress(total.value, concert.gift))
const exchange = useExchange(concert.currency, props.exchange, total)
const { converted, editing, manual, failed, loading, quote } = exchange
const eventLabel = [concert.location + '站', concert.day].filter(Boolean).join(' ')
const storageWarning = computed(() => {
  if (props.status === 'unavailable') return '本地存储不可用，当前更改仅在此页面保留。'
  if (props.status === 'newer') return '此场清单版本不兼容。请更新页面，当前更改不会覆盖原清单。'
  return ''
})

function switchEvent(next: Plan) {
  panel.value = undefined
  emit('switch', next)
}

function readLink() {
  if (!location.hash.startsWith(LIST_HASH)) {
    incoming.value = undefined
    return
  }
  preview.value = undefined
  if (editing.value) exchange.close(false)
  panel.value = undefined
  incoming.value = location.hash
}
onMounted(() => {
  readLink()
  window.addEventListener('hashchange', readLink)
})
onUnmounted(() => window.removeEventListener('hashchange', readLink))

function closeImport(plan?: Plan) {
  if (location.hash.startsWith(LIST_HASH)) {
    history.replaceState(history.state, '', location.pathname + location.search)
  }
  incoming.value = undefined
  if (plan) emit('imported', plan)
}

function openCart() {
  panel.value = 'cart'
}

function managePeople() {
  fromCart.value = panel.value === 'cart'
  panel.value = 'people'
}

function closePeople() {
  if (fromCart.value) openCart()
  else panel.value = undefined
}

defineExpose({ openCart })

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

const hasBox = computed(() => typeof panel.value === 'object' && panel.value.variants.some(v => v.unit === '盒'))
const subtotal = computed(() => {
  const product = panel.value
  if (typeof product !== 'object') return 0
  return product.variants.reduce((sum, v) => sum + v.price * selection.value.quantity(v), 0)
})
</script>

<template>
  <div class="app" :style="{ '--accent': concert.themeColor }">
    <header class="hero" :class="concert.artworkLayout">
      <img class="sky" :src="concert.cover" alt="" />
      <img class="artwork" :src="concert.artwork" alt="" fetchpriority="high" />
      <div class="topbar wrap">
        <h1 class="branding"><strong>{{ artist }}</strong> {{ show.join(' ') }}</h1>
        <button class="profile-button" :aria-label="username ? '修改用户名，当前为' + username : '设置用户名'"
          @click="panel = 'profile'">
          <span v-if="username">{{ Array.from(username)[0] }}</span>
          <Icon v-else name="user" />
        </button>
        <button class="info-button" aria-label="物贩须知" @click="panel = 'info'"><Icon name="info" />须知</button>
        <button class="cart-button" :aria-label="current.name + '的清单，已选 ' + count + ' 件'" @click="openCart()">
          <Icon name="bag" /><span v-if="count">{{ count }}</span>
        </button>
      </div>
      <div class="details wrap">
        <h2>
          <button class="event-button" :aria-label="'切换演出，当前为' + eventLabel" aria-haspopup="dialog"
            @click="panel = 'events'">
            {{ concert.location }}站物贩 <small v-if="concert.day">{{ concert.day }}</small><Icon name="down" />
          </button>
        </h2>
        <span v-if="!concert.day" class="stripes" aria-hidden="true"></span>
        <span class="venue">{{ concert.venue }}</span>
        <time :datetime="concert.date">{{ concert.date.replaceAll('-', '.') }}</time>
      </div>
    </header>

    <main>
      <p v-if="storageWarning" class="storage-warning" role="alert">{{ storageWarning }}</p>
      <p v-else-if="adjusted" class="storage-warning" role="status">商品或限购已有变化，已按当前规则调整清单，请核对。</p>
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

      <div v-if="multiple" class="shopping-bar">
        <div class="wrap">
          <button class="shopping-person" aria-haspopup="dialog" @click="managePeople">
            <Icon name="people" />为 <bdi>{{ current.name }}</bdi> 选购 <Icon name="down" />
          </button>
        </div>
      </div>
      <section v-if="filtered.length" class="wrap products" :class="layout" aria-label="物贩商品">
        <ProductCard v-for="product in filtered" :key="product.id" :product="product" :currency="currency"
          :count="selection.productCount(product)" @open="panel = product" @add="selection.change(product, product.variants[0], 1)" />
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

    <button v-if="count || multiple" class="summary" :aria-label="'查看清单，已选 ' + count + ' 件，合计 ' + currency.format(total)" @click="openCart()">
      <span class="bag"><Icon name="bag" /><span>{{ count }}</span></span>
      <span class="summary-amount">
        <span>
          <strong>{{ currency.format(total) }}</strong>
          <span v-if="gift?.earned" class="gift-count"><Icon name="gift" />×{{ gift.earned }}</span>
        </span>
        <small v-if="converted">≈ {{ converted }}</small>
      </span>
      <span class="primary"><Icon name="list" />查看清单</span>
    </button>

    <ImportSheet v-if="incoming !== undefined" :key="incoming" :input="incoming" :plans="plans" :for-guest="panel === 'people'"
      :unavailable="status === 'unavailable'" @close="closeImport()" @imported="closeImport" />
    <PeopleSheet v-else-if="panel === 'people'" :plan="plan" @close="closePeople"
      @shop="panel = undefined" @import="incoming = ''" />
    <ShareSheet v-else-if="panel === 'share'" :plan="plan" :username="sender" @close="openCart()" />
    <EventPicker v-else-if="panel === 'events'" :plans="plans" :active="plan" @choose="switchEvent" @close="panel = undefined" />
    <ProfileSheet v-else-if="panel === 'profile'" :username="username" :unavailable="status === 'unavailable'"
      @rename="emit('rename', $event)" @close="panel = undefined" />

    <Sheet v-else-if="panel === 'info'" title="物贩须知" @close="panel = undefined">
      <div class="instructions">
        <h3>{{ concert.name }} · {{ eventLabel }}</h3>
        <p>{{ concert.subtitle }}</p>
        <p>{{ concert.date.replaceAll('-', '.') }} · {{ concert.venue }}</p>
        <p>物贩　{{ concert.saleHall }}　{{ concert.saleHours }}<br />
          演出　{{ concert.showHall }}　{{ concert.showTime }} 开演（预计）</p>
        <p>{{ concert.saleNote }}</p>
        <p v-if="gift">单笔每满 {{ currency.format(gift.threshold) }} 赠 1 {{ gift.unit }}{{ gift.name }}，{{ gift.note }}。</p>
        <h3>选购说明</h3>
        <p>{{ concert.catalogNote }}点击商品可查看大图、款式与限购数量。</p>
        <p>清单仅供选购参考，不能下单或预约。{{ storageWarning || '清单按场次保存在当前浏览器，清除网站数据后会丢失。' }}</p>
        <a :href="concert.lineupUrl" target="_blank" rel="noopener">官方物贩图 <Icon name="external" /></a>
        <a :href="concert.rulesUrl" target="_blank" rel="noopener">现场规则 <Icon name="external" /></a>
      </div>
    </Sheet>

    <Sheet v-else-if="panel === 'clear'" :title="multiple ? '清空这份清单？' : '清空本场清单？'" @close="panel = 'cart'">
      <p class="clear-note">
        将从{{ eventLabel }}<bdi v-if="multiple">「{{ current.name }}」</bdi>的清单中移除 {{ count }} 件商品，其他清单不受影响。
      </p>
      <template #footer>
        <button class="cancel" @click="panel = 'cart'">取消</button>
        <button class="primary danger" @click="selection.clear(); panel = 'cart'">确认清空</button>
      </template>
    </Sheet>

    <ExchangeSheet v-else-if="editing" :exchange="exchange" :amount="currency.format(total)" />
    <Sheet v-else-if="panel === 'cart'" :title="sender ? sender + '的清单' : '我的清单'" cart @close="panel = undefined">
      <template #actions>
        <button class="import-button" aria-label="导入清单" @click="incoming = ''">导入</button>
        <button v-if="count" class="share-button" aria-label="分享清单" @click="panel = 'share'">
          <Icon name="share" />分享
        </button>
      </template>
      <div class="cart-heading">
        <strong>{{ eventLabel }} · {{ concert.date.replaceAll('-', '.') }}</strong>
        <button @click="managePeople"><Icon name="people" />{{ multiple ? '管理成员' : '多人代购' }}</button>
        <button v-if="lines.length" @click="panel = 'clear'">清空</button>
      </div>
      <section v-if="gift && count" class="gift" aria-label="满赠进度">
        <div aria-live="polite">
          <strong><Icon name="gift" />{{ gift.name }} × {{ gift.earned }}</strong>
          <span>再选 <b>{{ currency.format(gift.remaining) }}</b> {{ gift.earned ? '多' : '得' }} 1 {{ gift.unit }}</span>
        </div>
        <progress :max="gift.threshold" :value="gift.progress" :aria-label="'下一' + gift.unit + gift.name"
          :aria-valuetext="'还差' + currency.format(gift.remaining)" />
        <p>单笔每满 {{ currency.format(gift.threshold) }} 赠 1 {{ gift.unit }}，{{ gift.note }}</p>
      </section>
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
                :can-add="selection.canAdd(line.product, line.variant)" @change="selection.change(line.product, line.variant, $event)" />
            </div>
          </div>
        </div>
      </template>
      <p class="notice" role="status">{{ storageWarning || (status === 'saving' ? '正在保存…' : '清单自动保存在本机浏览器') }}</p>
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
            <div class="total">合计 {{ count }} 件<strong>{{ currency.format(total) }}</strong></div>
            <button class="primary" @click="close">继续选购</button>
          </div>
        </div>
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
            <b v-if="!hasBox">{{ currency.format(panel.variants[0].price) }}</b>
            <span>{{ limitText(panel) }}<template v-if="panel.exclusive">，单枚和整盒二选一</template></span>
          </div>
        </div>
      </div>
      <div v-for="variant in panel.variants" :key="variant.id" class="option" :class="{ chosen: selection.quantity(variant) }">
        <button v-if="variant.image" class="option-image" :aria-label="'放大 ' + variantName(variant)"
          @click="preview = { product: panel, variant }">
          <ProductImage :product="panel" :variant="variant" />
        </button>
        <div class="option-info">
          <strong>{{ member(variant)?.name || variantName(variant) || '数量' }}</strong>
          <p v-if="member(variant)"><i :style="{ background: member(variant)?.color }"></i>{{ variantName(variant) }}</p>
          <b v-if="hasBox">{{ currency.format(variant.price) }}</b>
        </div>
        <QuantityStepper :label="panel.name + variantName(variant)" :count="selection.quantity(variant)"
          :can-add="selection.canAdd(panel, variant)" @change="selection.change(panel, variant, $event)" />
      </div>
      <template #footer="{ close }">
        <div class="total"><bdi v-if="multiple">{{ current.name }}</bdi> 已选 {{ selection.productCount(panel) }} 件<strong>{{ currency.format(subtotal) }}</strong></div>
        <button class="primary" @click="close"><Icon name="check" />确认选择</button>
      </template>
    </Sheet>
    <ImageViewer v-if="preview" v-bind="preview" @close="preview = undefined" />
  </div>
</template>
