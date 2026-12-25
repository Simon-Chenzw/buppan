<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, toRef, watch } from 'vue'
import type { Person } from './useGroup'
import type { ImportPreview } from './importList'
import type { Plan, StorageStatus } from './usePlanner'
import { giftProgress, type ExchangeSettings } from './checkout'
import { useExchange } from './useExchange'
import { eventPath, type EventPage } from './routes'
import type { Product, Variant } from './catalog'
import ListPage, { type ListView } from './ListPage.vue'
import AddPage from './AddPage.vue'
import ShopPage from './ShopPage.vue'
import CartPage from './CartPage.vue'
import GuestSheet from './components/GuestSheet.vue'
import PeopleSheet from './components/PeopleSheet.vue'
import AppNotice from './components/AppNotice.vue'
import ExchangeSheet from './components/ExchangeSheet.vue'
import ProfileButton from './components/ProfileButton.vue'
import Icon from './components/Icon.vue'
import ProductSheet from './components/ProductSheet.vue'
import ShareSheet from './components/ShareSheet.vue'
import PurchaseImageSheet from './components/PurchaseImageSheet.vue'
import Sheet from './components/Sheet.vue'

const props = defineProps<{
  plan: Plan
  section: EventPage
  username: string
  defaultName: string
  status: StorageStatus
  exchange: ExchangeSettings
}>()
const emit = defineEmits<{ events: []; navigate: []; profile: []; rename: [name: string]; import: [preview: ImportPreview] }>()

const { concert, me, friends, summary, currency, adjusted } = props.plan
const view = ref<ListView>('mine')
const panel = ref<'info' | 'clear' | 'share' | 'purchaseImage' | 'guest' | 'add' | 'manage'>()
const details = shallowRef<{ product: Product; initialVariant?: Variant; person: Person }>()
const guestId = ref('')
const guest = computed(() => friends.value.find(p => p.id === guestId.value))
const draft = shallowRef<Person>()
const page = toRef(props, 'section')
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
const storageWarning = computed(() => {
  if (props.status === 'unavailable') return '本地存储不可用，当前更改仅在此页面保留。'
  if (props.status === 'newer') return '此场清单版本不兼容。请更新页面，当前更改不会覆盖原清单。'
  return ''
})

const notice = computed(() => storageWarning.value || (props.status === 'saving' ? '正在保存…' : '清单自动保存在本机浏览器'))

function showProduct(product: Product, initialVariant?: Variant) {
  const person = draft.value ?? (panel.value === 'guest' ? guest.value : me)
  if (person) details.value = { product, initialVariant, person }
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
  if (page.value === 'add') {
    guestId.value = id
    backFromAdd()
  } else showOrder(id)
}
function prepareImport() {
  if (draft.value) return false
  details.value = undefined
  if (editing.value) exchange.close(false)
  panel.value = undefined
  return true
}
defineExpose({ showImported, prepareImport })

// Remember only the navigation path. Names and draft items stay out of history.
let listScroll = 0
let shopScroll = 0
let returning = false

function openAdd() {
  listScroll = window.scrollY
  history.pushState({ addFromList: true }, '', eventPath(concert, 'add'))
  emit('navigate')
}

function backFromAdd() {
  goBack(history.state?.addFromList ? 1 : 0, 'list')
}

function openShop(order?: Person) {
  const fromAdd = page.value === 'add'
  if (!fromAdd) listScroll = window.scrollY
  shopScroll = 0
  draft.value = order
  panel.value = undefined
  const state = { shopFromList: !fromAdd || !!history.state?.addFromList, draft: !!order }
  // Choosing manual entry consumes the add page. Saving or cancelling returns to the roster.
  if (fromAdd) history.replaceState(state, '', eventPath(concert, 'shop'))
  else history.pushState(state, '', eventPath(concert, 'shop'))
  emit('navigate')
}

async function openShopProduct(product: Product, variant: Variant) {
  openShop()
  await nextTick()
  if (page.value === 'shop') showProduct(product, variant)
}

function openCart() {
  shopScroll = window.scrollY
  history.pushState({ shopFromList: !!history.state?.shopFromList, cartFromShop: true, draft: !!draft.value }, '', eventPath(concert, 'cart'))
  emit('navigate')
}

watch(page, (next, previous) => {
  returning = false
  if (next !== 'list' && history.state?.draft && !draft.value) {
    // A refresh or Forward after leaving a draft cannot recreate its owner.
    history.replaceState(null, '', eventPath(concert))
    view.value = 'group'
    emit('navigate')
    return
  }
  details.value = undefined
  if (editing.value) exchange.close(false)
  panel.value = undefined
  if (previous === 'shop' && next === 'cart') shopScroll = window.scrollY
  if (next === 'add') {
    view.value = 'group'
    guestId.value = ''
  } else if (next === 'list' && (draft.value || previous === 'add')) {
    draft.value = undefined
    if (guest.value) panel.value = 'guest'
  } else if (next !== 'list' && !draft.value) {
    view.value = 'mine'
  }
  nextTick(() => window.scrollTo(0, next === 'list' ? listScroll : next === 'shop' ? shopScroll : 0))
}, { immediate: true })

function goBack(steps: number, fallback: EventPage) {
  if (returning) return
  if (steps) {
    returning = true
    history.go(-steps)
  } else {
    // Deep links do not necessarily have an in-app Back entry.
    history.replaceState(null, '', eventPath(concert, fallback))
    emit('navigate')
  }
}

function continueShopping() {
  goBack(history.state?.cartFromShop ? 1 : 0, 'shop')
}

function returnToList() {
  const { shopFromList, cartFromShop } = history.state ?? {}
  goBack(shopFromList ? (cartFromShop ? 2 : 1) : 0, 'list')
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

watch([page, view], () => {
  const titles = { add: '添加清单', shop: '商城', cart: '购物车', list: view.value === 'mine' ? '我的清单' : '代购清单' }
  const title = titles[page.value]
  document.title = title + ' · ' + concert.fullName
}, { immediate: true })

</script>

<template>
  <div class="app" :style="{ '--accent': concert.themeColor }">
    <header v-if="page === 'shop'" class="hero shop-header" :class="concert.artworkLayout">
      <img class="sky" :src="concert.cover" alt="" />
      <img class="artwork" :src="concert.artwork" alt="" fetchpriority="high" />
      <div v-if="draft" class="wrap draft-bar">
        <button class="cancel-draft" @click="returnToList">取消</button>
        <strong>为<bdi>{{ draft.name }}</bdi>选购</strong>
        <small>{{ concert.edition || concert.name }}</small>
      </div>
      <div v-else class="wrap shop-top">
        <button class="back-to-list" @click="returnToList"><Icon name="next" />我的清单</button>
        <h1 :aria-label="concert.fullName + ' · 商城'">
          <span>{{ concert.name }}</span>
          <small v-if="concert.edition">{{ concert.edition }}</small>
        </h1>
        <button class="shop-info" aria-label="物贩须知" @click="panel = 'info'"><Icon name="info" /></button>
      </div>
    </header>
    <header v-else-if="page === 'list'" class="hero" :class="concert.artworkLayout">
      <img class="sky" :src="concert.cover" alt="" />
      <img class="artwork" :src="concert.artwork" alt="" fetchpriority="high" />
      <div class="topbar wrap">
        <button class="back-to-events" aria-label="返回演出列表" @click="emit('events')"><Icon name="next" /></button>
        <ProfileButton :username="username" @click="emit('profile')" />
        <button class="info-button" aria-label="物贩须知" @click="panel = 'info'"><Icon name="info" />须知</button>
      </div>
      <div class="details wrap">
        <h1 class="branding">{{ concert.fullName }}</h1>
        <span class="venue">{{ concert.venue }}</span>
        <span class="event-dates">{{ concert.dateLabel }}</span>
      </div>
    </header>

    <p v-if="storageWarning" class="storage-warning" role="alert">{{ storageWarning }}</p>
    <p v-else-if="adjusted" class="storage-warning" role="status">商品或限购已有变化，已按当前规则调整清单，请核对。</p>
    <AppNotice :status="status" :show-update="page === 'list'" />

    <ListPage v-if="page === 'list'" v-model:view="view" :plan="plan" :exchange="exchange"
      @shop="openShop()" @open="panel = $event" @add="openAdd" @select="showOrder" @details="openShopProduct" />
    <AddPage v-if="page === 'add'" :concert="concert" @back="backFromAdd"
      @manual="panel = 'add'" @import="emit('import', $event)" />
    <CartPage v-if="page === 'cart'" :plan="plan" :draft="draft" :exchange="exchange"
      @continue="continueShopping" @finish="draft ? saveDraft() : returnToList()" @share="panel = 'share'"
      @clear="panel = 'clear'" @details="showProduct" />
    <KeepAlive v-if="draft">
      <ShopPage v-if="page === 'shop'" :plan="plan" :draft="draft" :exchange="exchange" @cart="openCart" @details="showProduct" />
    </KeepAlive>
    <KeepAlive>
      <ShopPage v-if="page === 'shop' && !draft" :plan="plan" :exchange="exchange" @cart="openCart" @details="showProduct" />
    </KeepAlive>

    <PeopleSheet v-if="panel === 'add' || panel === 'manage'" :plan="plan" :friend="panel === 'manage' ? guest : undefined"
      @close="panel = panel === 'manage' ? 'guest' : undefined" @removed="panel = undefined" @create="startDraft" />
    <ShareSheet v-else-if="panel === 'share'" :plan="plan" :scope="page === 'list' ? view : 'mine'" :username="username"
      :default-name="defaultName" :unavailable="status === 'unavailable'"
      @rename="emit('rename', $event)" @close="panel = undefined" />
    <PurchaseImageSheet v-else-if="panel === 'purchaseImage'" :plan="plan"
      :scope="view" @close="panel = undefined" />

    <Sheet v-else-if="panel === 'info'" title="物贩须知" @close="panel = undefined">
      <div class="instructions">
        <h3>{{ concert.fullName }}</h3>
        <p v-if="concert.subtitle">{{ concert.subtitle }}</p>
        <p>{{ concert.dateLabel }} · {{ concert.venue }}<br />
          物贩　{{ concert.saleHall }}<br />
          演出　{{ concert.showHall }}</p>
        <table class="timetable" aria-label="当地时间">
          <thead>
            <tr><th>日期</th><th>售卖时间</th><th>预计开演</th><th>现场规则</th></tr>
          </thead>
          <tbody>
            <tr v-for="performance in concert.performances" :key="performance.showStartsAt">
              <th scope="row"><time :datetime="performance.date">{{ performance.shortDate }}</time></th>
              <td>{{ performance.saleHours }}</td>
              <td>{{ performance.showTime }}</td>
              <td>
                <a :href="performance.rulesUrl" :aria-label="performance.date + ' 现场规则'" target="_blank" rel="noopener">
                  查看 <Icon name="external" />
                </a>
              </td>
            </tr>
          </tbody>
        </table>
        <p>{{ concert.saleNote }}</p>
        <p v-if="gift">单笔每满 {{ currency.format(gift.threshold) }} 赠 1 {{ gift.unit }}{{ gift.name }}，{{ gift.note }}。</p>
        <h3>选购说明</h3>
        <p>{{ concert.catalogNote }}点击商品可查看大图、款式与限购数量。</p>
        <p>清单仅供选购参考，不能下单或预约。{{ storageWarning || '清单保存在当前浏览器，清除网站数据后会丢失。' }}</p>
        <p v-if="concert.imageCredit">{{ concert.imageCredit }}</p>
        <a :href="concert.lineupUrl" target="_blank" rel="noopener">官方物贩图 <Icon name="external" /></a>
      </div>
    </Sheet>

    <Sheet v-else-if="panel === 'clear'" title="清空我的清单？" @close="panel = undefined">
      <p class="clear-note">
        将从我的清单中移除「{{ concert.fullName }}」的 {{ count }} 件商品。朋友的清单不受影响。
      </p>
      <template #footer>
        <button class="cancel" @click="panel = undefined">取消</button>
        <button class="primary danger" @click="me.selection.clear(); panel = undefined">确认清空</button>
      </template>
    </Sheet>

    <ExchangeSheet v-else-if="editing" :exchange="exchange" :amount="currency.format(checkoutTotal)" />
    <GuestSheet v-else-if="panel === 'guest' && guest" :person="guest"
      :plan="plan" :exchange="exchange" :notice="notice"
      @close="panel = undefined" @manage="panel = 'manage'" @supplement="guest && startDraft(guest.name, guest)" @details="showProduct" />
    <ProductSheet v-if="details" :plan="plan" v-bind="details" @close="details = undefined" />
  </div>
</template>
