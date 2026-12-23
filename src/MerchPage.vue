<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import type { Person } from './useGroup'
import type { Plan, StorageStatus } from './usePlanner'
import { giftProgress, type ExchangeSettings } from './checkout'
import { useExchange } from './useExchange'
import { LIST_HASH } from './share'
import type { Product, Variant } from './catalog'
import ListPage from './ListPage.vue'
import ShopPage from './ShopPage.vue'
import CartSheet from './components/CartSheet.vue'
import PeopleSheet from './components/PeopleSheet.vue'
import EventPicker from './components/EventPicker.vue'
import ExchangeSheet from './components/ExchangeSheet.vue'
import ProfileSheet from './components/ProfileSheet.vue'
import Icon from './components/Icon.vue'
import ImageViewer from './components/ImageViewer.vue'
import ImportSheet from './components/ImportSheet.vue'
import ShareSheet from './components/ShareSheet.vue'
import Sheet from './components/Sheet.vue'

const props = defineProps<{
  plan: Plan
  plans: Plan[]
  username: string
  defaultName: string
  status: StorageStatus
  exchange: ExchangeSettings
}>()
const emit = defineEmits<{ switch: [plan: Plan]; rename: [name: string]; imported: [plan: Plan, guestId: string] }>()
// App keys this page by concert ID, so searches and open sheets belong to this concert only.
const { concert, me, friends, summary, currency, adjusted } = props.plan
const guestId = ref('')
const guest = computed(() => friends.value.find(p => p.id === guestId.value))
const guestOrigin = ref<'people' | 'purchase'>('people')
const draft = shallowRef<Person>()
const [artist, ...show] = concert.name.split(' ')
const panel = shallowRef<'info' | 'cart' | 'profile' | 'events' | 'clear' | 'share' | 'people'
  | 'purchase' | 'guest' | 'add' | 'manage' | 'review'>()
const incoming = ref<string>()
const preview = shallowRef<{ product: Product; variant?: Variant }>()
const { count, total } = me.selection
const cartPerson = computed(() => panel.value === 'guest' && guest.value ? guest.value : draft.value ?? me)
const checkoutTotal = computed(() => panel.value === 'people' || panel.value === 'purchase'
  ? summary.value.total : cartPerson.value.selection.total.value)
const gift = computed(() => giftProgress(total.value, concert.gift))
const exchange = useExchange(concert.currency, props.exchange, checkoutTotal)
const { converted, editing } = exchange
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

function readLink() {
  if (!location.hash.startsWith(LIST_HASH)) {
    incoming.value = undefined
    return
  }
  if (draft.value) return
  shop.value?.closeDetail()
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

function closeImport(plan?: Plan, id?: string) {
  if (location.hash.startsWith(LIST_HASH)) {
    history.replaceState(history.state, '', location.pathname + location.search)
  }
  incoming.value = undefined
  if (plan && id) emit('imported', plan, id)
}

function showOrder(id: string) {
  if (id === me.id) {
    panel.value = 'cart'
    return
  }
  guestOrigin.value = panel.value === 'purchase' ? 'purchase' : 'people'
  guestId.value = id
  panel.value = 'guest'
}

function showImported(id: string) {
  showOrder(id)
  guestOrigin.value = 'people'
}

defineExpose({ showImported })

const shop = ref<InstanceType<typeof ShopPage>>()
let previousScroll = 0
async function startDraft(name: string, person?: Person) {
  previousScroll = window.scrollY
  draft.value = props.plan.createDraft(name, person)
  panel.value = undefined
  await nextTick()
  window.scrollTo(0, 0)
}

async function finishDraft(save: boolean) {
  const order = draft.value
  if (!order) return
  const id = save ? props.plan.saveDraft(order) : order.id
  if (save && !id) return
  draft.value = undefined
  await nextTick()
  window.scrollTo(0, previousScroll)
  if (id) guestId.value = id
  if (!order.id) guestOrigin.value = 'people'
  panel.value = id ? 'guest' : 'people'
  if (location.hash.startsWith(LIST_HASH)) readLink()
}

function zoom(product: Product, variant?: Variant) {
  preview.value = { product, variant }
}
</script>

<template>
  <div class="app" :style="{ '--accent': concert.themeColor }">
    <header v-if="draft" class="draft-bar">
      <div class="wrap">
        <button class="cancel-draft" @click="finishDraft(false)">取消</button>
        <strong>为<bdi>{{ draft.name }}</bdi>选购</strong>
        <small>{{ eventLabel }}</small>
      </div>
    </header>
    <header v-else class="hero" :class="concert.artworkLayout">
      <img class="sky" :src="concert.cover" alt="" />
      <img class="artwork" :src="concert.artwork" alt="" fetchpriority="high" />
      <div class="topbar wrap">
        <h1 class="branding"><strong>{{ artist }}</strong> {{ show.join(' ') }}</h1>
        <button class="profile-button" :class="{ 'using-default': !username }"
          :aria-label="username ? '修改用户名，当前为' + username : '设置用户名，当前使用默认名'"
          @click="panel = 'profile'">
          <span v-if="username">{{ Array.from(username)[0] }}</span>
          <Icon v-else name="user" />
        </button>
        <button class="info-button" aria-label="物贩须知" @click="panel = 'info'"><Icon name="info" />须知</button>
        <button class="group-button" aria-label="代购清单" @click="panel = 'people'"><Icon name="people" />代购</button>
        <button class="cart-button" :aria-label="'我的清单，已选 ' + count + ' 件'" @click="panel = 'cart'">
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

    <p v-if="storageWarning" class="storage-warning" role="alert">{{ storageWarning }}</p>
    <p v-else-if="adjusted" class="storage-warning" role="status">商品或限购已有变化，已按当前规则调整清单，请核对。</p>

    <ShopPage v-if="draft" :plan="plan" :draft="draft" converted=""
      @review="panel = 'review'" @finish="finishDraft(true)" @zoom="zoom" />
    <KeepAlive>
      <ShopPage v-if="!draft" ref="shop" :plan="plan" :converted="checkoutTotal === total ? converted : ''"
        @back="panel = 'cart'" @zoom="zoom" />
    </KeepAlive>

    <ImportSheet v-if="incoming !== undefined" :key="incoming" :input="incoming" :plans="plans"
      :unavailable="status === 'unavailable'" @close="closeImport()" @imported="closeImport" />
    <PeopleSheet v-else-if="panel === 'add' || panel === 'manage'" :plan="plan" :friend="panel === 'manage' ? guest : undefined"
      @close="panel = panel === 'manage' ? 'guest' : 'people'" @removed="panel = 'people'" @create="startDraft" />
    <ShareSheet v-else-if="panel === 'share'" :plan="plan" :event-label="eventLabel" :username="username"
      :default-name="defaultName" :unavailable="status === 'unavailable'"
      @rename="emit('rename', $event)" @close="panel = 'cart'" />
    <EventPicker v-else-if="panel === 'events'" :plans="plans" :active="plan" @choose="switchEvent" @close="panel = undefined" />
    <ProfileSheet v-else-if="panel === 'profile'" :username="username" :default-name="defaultName" :unavailable="status === 'unavailable'"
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

    <Sheet v-else-if="panel === 'clear'" title="清空我的清单？" @close="panel = 'cart'">
      <p class="clear-note">
        将从我的{{ eventLabel }}清单中移除 {{ count }} 件商品。朋友的清单不受影响。
      </p>
      <template #footer>
        <button class="cancel" @click="panel = 'cart'">取消</button>
        <button class="primary danger" @click="me.selection.clear(); panel = 'cart'">确认清空</button>
      </template>
    </Sheet>

    <ExchangeSheet v-else-if="editing" :exchange="exchange" :amount="currency.format(checkoutTotal)" />
    <Sheet v-else-if="panel === 'cart' || panel === 'people' || panel === 'purchase'"
      :title="eventLabel + ' · ' + concert.date.replaceAll('-', '.')" cart @close="panel = undefined">
      <ListPage :plan="plan" :exchange="exchange" :notice="notice" :view="panel === 'cart' ? 'mine' : panel"
        @update:view="panel = $event === 'mine' ? 'cart' : $event" @shop="panel = undefined"
        @open="panel = $event" @import="incoming = ''" @select="showOrder" @zoom="zoom" />
    </Sheet>
    <CartSheet v-else-if="panel === 'guest' || panel === 'review'" :person="cartPerson" :review="panel === 'review'"
      :plan="plan" :event-label="eventLabel" :exchange="exchange" :notice="notice"
      @close="panel = panel === 'guest' ? guestOrigin : undefined" @manage="panel = 'manage'"
      @supplement="guest && startDraft(guest.name, guest)" @zoom="zoom" />
    <ImageViewer v-if="preview" v-bind="preview" @close="preview = undefined" />
  </div>
</template>
