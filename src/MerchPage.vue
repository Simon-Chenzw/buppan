<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { Person } from './useGroup'
import type { Plan, StorageStatus } from './usePlanner'
import { giftProgress, type ExchangeSettings } from './checkout'
import { useExchange } from './useExchange'
import { LIST_HASH } from './share'
import type { Product, Variant } from './catalog'
import ListPage, { type ListView } from './ListPage.vue'
import ShopPage from './ShopPage.vue'
import CartPage from './CartPage.vue'
import GuestSheet from './components/GuestSheet.vue'
import PeopleSheet from './components/PeopleSheet.vue'
import EventPicker from './components/EventPicker.vue'
import ExchangeSheet from './components/ExchangeSheet.vue'
import ProfileSheet from './components/ProfileSheet.vue'
import Icon from './components/Icon.vue'
import ImageViewer from './components/ImageViewer.vue'
import ImportSheet from './components/ImportSheet.vue'
import ShareSheet from './components/ShareSheet.vue'
import PurchaseImageSheet from './components/PurchaseImageSheet.vue'
import Sheet from './components/Sheet.vue'
import { applyUpdate, pwa, updateReady } from './pwa'

const props = defineProps<{
  plan: Plan
  plans: Plan[]
  username: string
  defaultName: string
  status: StorageStatus
  clearData: (withCache: boolean) => Promise<void>
  exchange: ExchangeSettings
}>()
const emit = defineEmits<{ switch: [plan: Plan]; rename: [name: string]; imported: [plan: Plan, guestId: string] }>()

const { concert, me, friends, summary, currency, adjusted } = props.plan
const [artist, ...show] = concert.name.split(' ')
const view = ref<ListView>('mine')
const panel = ref<'info' | 'profile' | 'events' | 'clear' | 'share' | 'purchaseImage' | 'guest' | 'add' | 'manage'>()
const incoming = ref<string>()
const preview = shallowRef<{ product: Product; variant?: Variant }>()
const guestId = ref('')
const guest = computed(() => friends.value.find(p => p.id === guestId.value))
const draft = shallowRef<Person>()
const page = ref<'list' | 'shop' | 'cart'>('list')
const { count, total } = me.selection
const checkoutTotal = computed(() => {
  if (draft.value) return draft.value.selection.total.value
  if (panel.value === 'guest' && guest.value) return guest.value.selection.total.value
  if (page.value !== 'list' || view.value === 'mine') return total.value
  return summary.value.total
})
const gift = computed(() => giftProgress(total.value, concert.gift))
const exchange = useExchange(concert.currency, props.exchange, checkoutTotal)
const { editing } = exchange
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

const notice = computed(() => storageWarning.value || (props.status === 'saving' ? '正在保存…' : '清单自动保存在本机浏览器'))

function zoom(product: Product, variant?: Variant) {
  preview.value = { product, variant }
}

function showOrder(id: string) {
  if (id === me.id) {
    view.value = 'mine'
    window.scrollTo(0, 0)
    return
  }
  guestId.value = id
  panel.value = 'guest'
}

function showImported(id: string) {
  view.value = 'group'
  showOrder(id)
}
defineExpose({ showImported })

function readLink() {
  if (!location.hash.startsWith(LIST_HASH)) {
    incoming.value = undefined
    return
  }
  if (draft.value) return
  preview.value = undefined
  if (editing.value) exchange.close(false)
  panel.value = undefined
  incoming.value = location.hash
}

function closeImport(plan?: Plan, id?: string) {
  if (location.hash.startsWith(LIST_HASH)) {
    history.replaceState(history.state, '', location.pathname + location.search)
  }
  incoming.value = undefined
  if (!plan || !id) return
  if (page.value !== 'list') {
    page.value = 'list'
    history.replaceState(null, '', '/')
    window.scrollTo(0, 0)
  }
  emit('imported', plan, id)
}

// Remember only the navigation path. Names and draft items stay out of history.
let listScroll = 0
let shopScroll = 0
let returning = false
function openShop(order?: Person) {
  listScroll = window.scrollY
  shopScroll = 0
  draft.value = order
  panel.value = undefined
  history.pushState({ shopFromList: true, draft: !!order }, '', '/shop')
  page.value = 'shop'
  window.scrollTo(0, 0)
}

function openCart() {
  shopScroll = window.scrollY
  history.pushState({ shopFromList: !!history.state?.shopFromList, cartFromShop: true, draft: !!draft.value }, '', '/cart')
  page.value = 'cart'
  window.scrollTo(0, 0)
}

function readPage() {
  returning = false
  const path = location.pathname.replace(/\/$/, '')
  let next: typeof page.value = path === '/shop' ? 'shop' : path === '/cart' ? 'cart' : 'list'
  if (next !== 'list' && history.state?.draft && !draft.value) {
    // A refresh or Forward after leaving a draft cannot recreate its owner.
    history.replaceState(null, '', '/')
    view.value = 'group'
    next = 'list'
  }
  if (page.value === next) return
  preview.value = undefined
  incoming.value = undefined
  if (editing.value) exchange.close(false)
  panel.value = undefined
  if (page.value === 'shop' && next === 'cart') shopScroll = window.scrollY
  page.value = next
  if (next === 'list' && draft.value) {
    draft.value = undefined
    if (guest.value) panel.value = 'guest'
  } else if (next !== 'list' && !draft.value) {
    view.value = 'mine'
  }
  nextTick(() => window.scrollTo(0, next === 'list' ? listScroll : next === 'shop' ? shopScroll : 0))
}

function goBack(steps: number, fallback: string) {
  if (returning) return
  if (steps) {
    returning = true
    history.go(-steps)
  } else {
    // Deep links do not necessarily have an in-app Back entry.
    history.replaceState(null, '', fallback)
    readPage()
  }
}

function continueShopping() {
  goBack(history.state?.cartFromShop ? 1 : 0, '/shop')
}

function returnToList() {
  const { shopFromList, cartFromShop } = history.state ?? {}
  goBack(shopFromList ? (cartFromShop ? 2 : 1) : 0, '/')
}

function startDraft(name: string, person?: Person) {
  guestId.value = person?.id ?? ''
  openShop(props.plan.createDraft(name, person))
}

function saveDraft() {
  if (!draft.value || returning) return
  const id = props.plan.saveDraft(draft.value)
  if (!id) return
  guestId.value = id
  returnToList()
}

readPage()
watch([page, view], () => {
  const titles = { shop: '商城', cart: '购物车', list: view.value === 'mine' ? '我的清单' : '代购清单' }
  const title = titles[page.value]
  document.title = title + ' · ' + concert.name + ' ' + eventLabel
}, { immediate: true })

onMounted(() => {
  readLink()
  window.addEventListener('popstate', readPage)
  window.addEventListener('hashchange', readLink)
})
onUnmounted(() => {
  window.removeEventListener('popstate', readPage)
  window.removeEventListener('hashchange', readLink)
})
</script>

<template>
  <div class="app" :style="{ '--accent': concert.themeColor }">
    <header v-if="page === 'shop'" class="hero shop-header" :class="concert.artworkLayout">
      <img class="sky" :src="concert.cover" alt="" />
      <img class="artwork" :src="concert.artwork" alt="" fetchpriority="high" />
      <div v-if="draft" class="wrap draft-bar">
        <button class="cancel-draft" @click="returnToList">取消</button>
        <strong>为<bdi>{{ draft.name }}</bdi>选购</strong>
        <small>{{ eventLabel }}</small>
      </div>
      <div v-else class="wrap shop-top">
        <button class="back-to-list" @click="returnToList"><Icon name="next" />我的清单</button>
        <h1>{{ concert.location }}站商城 <small v-if="concert.day">{{ concert.day }}</small></h1>
        <button class="shop-info" aria-label="物贩须知" @click="panel = 'info'"><Icon name="info" /></button>
      </div>
    </header>
    <header v-else-if="page === 'list'" class="hero" :class="concert.artworkLayout">
      <img class="sky" :src="concert.cover" alt="" />
      <img class="artwork" :src="concert.artwork" alt="" fetchpriority="high" />
      <div class="topbar wrap">
        <h1 class="branding"><strong>{{ artist }}</strong> {{ show.join(' ') }}</h1>
        <button class="profile-button" :class="{ 'using-default': !username }"
          :aria-label="username ? '个人设置，当前用户名为' + username : '个人设置，当前使用默认名'"
          @click="panel = 'profile'">
          <span v-if="username">{{ Array.from(username)[0] }}</span>
          <Icon v-else name="user" />
        </button>
        <button class="info-button" aria-label="物贩须知" @click="panel = 'info'"><Icon name="info" />须知</button>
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

    <p v-if="storageWarning" class="storage-warning" role="alert">{{ storageWarning }}</p>
    <p v-else-if="adjusted" class="storage-warning" role="status">商品或限购已有变化，已按当前规则调整清单，请核对。</p>
    <div v-if="page === 'list' && updateReady && !pwa.dismissed && status !== 'unavailable'" class="update-bar" role="status">
      <Icon name="download" />新版本已就绪
      <button @click="pwa.dismissed = true">稍后</button>
      <button :disabled="status === 'saving'" @click="applyUpdate">立即更新</button>
    </div>
    <p v-else-if="pwa.enabled && !pwa.online" role="status" class="offline-note">
      {{ pwa.offline === 'ready' || pwa.offline === 'preparing' ? '离线模式' : '网络已断开，部分资源可能无法使用' }}
    </p>

    <ListPage v-if="page === 'list'" v-model:view="view" :plan="plan" :exchange="exchange" :notice="storageWarning ? '' : notice"
      @shop="openShop()" @open="panel = $event" @import="incoming = ''" @select="showOrder" @zoom="zoom" />
    <CartPage v-if="page === 'cart'" :plan="plan" :draft="draft" :exchange="exchange" :event-label="eventLabel"
      @continue="continueShopping" @finish="draft ? saveDraft() : returnToList()" @share="panel = 'share'" @zoom="zoom" />
    <KeepAlive v-if="draft">
      <ShopPage v-if="page === 'shop'" :plan="plan" :draft="draft" :exchange="exchange" @cart="openCart" @zoom="zoom" />
    </KeepAlive>
    <KeepAlive>
      <ShopPage v-if="page === 'shop' && !draft" :plan="plan" :exchange="exchange" @cart="openCart" @zoom="zoom" />
    </KeepAlive>

    <ImportSheet v-if="incoming !== undefined" :key="incoming" :input="incoming" :plans="plans"
      :unavailable="status === 'unavailable'" @close="closeImport()" @imported="closeImport" />
    <PeopleSheet v-else-if="panel === 'add' || panel === 'manage'" :plan="plan" :friend="panel === 'manage' ? guest : undefined"
      @close="panel = panel === 'manage' ? 'guest' : undefined" @removed="panel = undefined" @create="startDraft" />
    <ShareSheet v-else-if="panel === 'share'" :plan="plan" :scope="page === 'list' ? view : 'mine'" :event-label="eventLabel" :username="username"
      :default-name="defaultName" :unavailable="status === 'unavailable'"
      @rename="emit('rename', $event)" @close="panel = undefined" />
    <PurchaseImageSheet v-else-if="panel === 'purchaseImage'" :plan="plan"
      :scope="view" @close="panel = undefined" />
    <EventPicker v-else-if="panel === 'events'" :plans="plans" :active="plan" @choose="switchEvent" @close="panel = undefined" />
    <ProfileSheet v-else-if="panel === 'profile'" :username="username" :default-name="defaultName" :status="status"
      :clear-data="clearData" @rename="emit('rename', $event)" @close="panel = undefined" />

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

    <Sheet v-else-if="panel === 'clear'" title="清空我的清单？" @close="panel = undefined">
      <p class="clear-note">
        将从我的{{ eventLabel }}清单中移除 {{ count }} 件商品。朋友的清单不受影响。
      </p>
      <template #footer>
        <button class="cancel" @click="panel = undefined">取消</button>
        <button class="primary danger" @click="me.selection.clear(); panel = undefined">确认清空</button>
      </template>
    </Sheet>

    <ExchangeSheet v-else-if="editing" :exchange="exchange" :amount="currency.format(checkoutTotal)" />
    <GuestSheet v-else-if="panel === 'guest' && guest" :person="guest"
      :plan="plan" :event-label="eventLabel" :exchange="exchange" :notice="notice"
      @close="panel = undefined" @manage="panel = 'manage'" @supplement="guest && startDraft(guest.name, guest)" @zoom="zoom" />
    <ImageViewer v-if="preview" v-bind="preview" @close="preview = undefined" />
  </div>
</template>

<style scoped>
.update-bar {
  width: var(--list-width);
  margin: 8px auto 0;
  display: flex;
  align-items: center;
  padding: 0 12px;
  gap: 6px;
  border-radius: 14px;
  background: white;
  font-size: 14px;
  font-weight: 600;
}
.update-bar .icon, .update-bar button { color: var(--accent); }
.update-bar button { min-height: 44px; min-width: 44px; }
.update-bar button:first-of-type { margin-left: auto; color: var(--muted); }
.offline-note { text-align: center; font-size: 13px; color: var(--muted); padding-top: 5px; }
</style>
