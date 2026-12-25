<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, toRef, useTemplateRef, watch } from 'vue'
import type { Draft, Person } from './useGroup'
import type { ImportAction, ImportPreview, OrderFeedback } from './importList'
import type { Plan, StorageStatus } from './usePlanner'
import { giftProgress, type ExchangeSettings } from './checkout'
import { useExchange } from './useExchange'
import { eventPath, type EventPage } from './routes'
import type { Product, Variant } from './catalog'
import ListPage, { type ListView } from './ListPage.vue'
import AddPage from './AddPage.vue'
import ShopPage from './ShopPage.vue'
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
const panel = ref<'info' | 'clear' | 'share' | 'purchaseImage' | 'guest' | 'manage' | 'discard' | 'conflict'>()
const details = shallowRef<{ product: Product; initialVariant?: Variant; person: Person }>()
const guestId = ref('')
const feedback = ref<OrderFeedback>()
const previousAmount = ref<number>()
const guest = computed(() => friends.value.find(p => p.id === guestId.value))
const draft = shallowRef<Draft>()
const conflict = shallowRef<Draft>()
const shop = useTemplateRef('shop')
const personalShop = useTemplateRef('personalShop')
const draftChanged = computed(() => !!draft.value && props.plan.draftChanged(draft.value))
const draftWarning = computed(() => {
  if (props.status === 'unavailable' || props.status === 'newer') return '无法暂存，刷新后可能丢失修改。'
  return ''
})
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

function showProduct(product: Product, initialVariant?: Variant) {
  details.value = { product, initialVariant, person: draft.value ?? me }
}

function showOrder(id: string) {
  feedback.value = undefined
  previousAmount.value = undefined
  if (id === me.id) {
    view.value = 'mine'
    window.scrollTo(0, 0)
    return
  }
  guestId.value = id
  panel.value = 'guest'
}

function showImported(id: string, action: ImportAction) {
  view.value = 'group'
  previousAmount.value = undefined
  feedback.value = action === 'view' ? undefined : { id, action }
  guestId.value = action === 'view' ? id : ''
  if (page.value === 'add') backFromAdd()
  else if (action === 'view') showOrder(id)
}

watch(view, next => {
  if (next === 'mine') feedback.value = undefined
})

function prepareImport() {
  if (draft.value) return false
  details.value = undefined
  if (editing.value) exchange.close(false)
  panel.value = undefined
  return true
}
// A Back gesture has already popped the shop entry. Restore it only when
// handling a modal or a dirty draft here, without adding another history level.
function interceptBack() {
  if (returning) return false
  if (details.value) details.value = undefined
  else if (editing.value) exchange.close(false)
  else if (panel.value) panel.value = undefined
  else if (!(shop.value ?? personalShop.value)?.closeTray()) {
    if (!draftChanged.value) return false
    panel.value = 'discard'
  }
  history.pushState({ shopFromList: true, draft: !!draft.value }, '', eventPath(concert, 'shop'))
  return true
}
defineExpose({ showImported, prepareImport, interceptBack })

// Remember only the navigation path. Names and draft items stay out of history.
let listScroll = 0
let returning = false

function openAdd() {
  feedback.value = undefined
  listScroll = window.scrollY
  history.pushState({ addFromList: true }, '', eventPath(concert, 'add'))
  emit('navigate')
}

function backFromAdd() {
  goBack(history.state?.addFromList ? 1 : 0, 'list')
}

function openShop(order?: Draft) {
  const fromAdd = page.value === 'add'
  if (!fromAdd) listScroll = window.scrollY
  draft.value = order
  panel.value = undefined
  const state = { shopFromList: true, draft: !!order }
  // Choosing manual entry consumes the add page. Saving or cancelling returns to the roster.
  if (fromAdd && history.state?.addFromList) history.replaceState(state, '', eventPath(concert, 'shop'))
  else {
    if (fromAdd) history.replaceState(null, '', eventPath(concert))
    history.pushState(state, '', eventPath(concert, 'shop'))
  }
  emit('navigate')
}

async function openShopProduct(product: Product, variant: Variant) {
  openShop()
  await nextTick()
  if (page.value === 'shop') showProduct(product, variant)
}

watch(page, (next, previous) => {
  returning = false
  if (next !== 'list' && history.state?.draft && !draft.value) {
    // Offer persisted drafts on the roster. Never turn a resumed shop into a personal order.
    history.replaceState(null, '', eventPath(concert))
    view.value = 'group'
    emit('navigate')
    return
  }
  details.value = undefined
  if (editing.value) exchange.close(false)
  panel.value = undefined
  if (next === 'add') {
    view.value = 'group'
    guestId.value = ''
  } else if (next === 'list' && (draft.value || previous === 'add')) {
    if (draft.value && !draftChanged.value) props.plan.discardDraft(draft.value)
    draft.value = undefined
    if (guest.value) panel.value = 'guest'
  } else if (next !== 'list' && !draft.value) {
    view.value = 'mine'
  }
  nextTick(() => window.scrollTo(0, next === 'list' ? listScroll : 0))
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

function returnToList() {
  goBack(history.state?.shopFromList ? 1 : 0, 'list')
}

async function startDraft(name: string, person?: Person, product?: Product, variant?: Variant) {
  const order = props.plan.createDraft(name, person)
  await resumeDraft(order, product, variant)
}

async function resumeDraft(order: Draft, product?: Product, variant?: Variant) {
  if (props.plan.draftConflict(order)) {
    conflict.value = order
    panel.value = 'conflict'
    return
  }
  previousAmount.value = undefined
  feedback.value = undefined
  guestId.value = order.id
  openShop(order)
  if (product) {
    await nextTick()
    if (page.value === 'shop') showProduct(product, variant)
  }
}

function cancelDraft() {
  if (draftChanged.value) panel.value = 'discard'
  else returnToList()
}

function discardDraft() {
  if (draft.value) props.plan.discardDraft(draft.value)
  panel.value = undefined
  returnToList()
}

function saveDraft() {
  if (!draft.value || !draftChanged.value || !draft.value.selection.count.value || returning) return
  const before = guest.value?.selection.total.value
  const id = props.plan.saveDraft(draft.value)
  if (!id) {
    conflict.value = draft.value
    panel.value = 'conflict'
    return
  }
  if (draft.value.id) previousAmount.value = before
  else feedback.value = { id, action: 'added' }
  returnToList()
}

watch([page, view], () => {
  const titles = { add: '添加清单', shop: '商城', list: view.value === 'mine' ? '我的清单' : '代购清单' }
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
        <button class="cancel-draft" @click="cancelDraft">取消</button>
        <strong>为<bdi>{{ draft.name }}</bdi>{{ draft.id ? '补选' : '选购' }}</strong>
        <small>{{ concert.edition || concert.name }}</small>
      </div>
      <div v-else class="wrap shop-top">
        <button class="back-to-list" @click="returnToList"><Icon name="next" />返回</button>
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

    <ListPage v-if="page === 'list'" v-model:view="view" :feedback="feedback" :plan="plan" :exchange="exchange"
      @resume="resumeDraft" @shop="openShop()" @open="panel = $event" @add="openAdd" @select="showOrder" @details="openShopProduct" />
    <AddPage v-if="page === 'add'" :plan="plan" @back="backFromAdd"
      @manual="startDraft" @import="emit('import', $event)" />
    <ShopPage ref="shop" v-if="page === 'shop' && draft" :draft-warning="draftWarning" :plan="plan" :draft="draft" :draft-changed="draftChanged"
      :storage-status="status" :exchange="exchange" @finish="saveDraft" @details="showProduct" />
    <KeepAlive>
      <ShopPage ref="personalShop" v-if="page === 'shop' && !draft" :plan="plan" :exchange="exchange" :storage-status="status"
        @finish="returnToList" @clear="panel = 'clear'" @details="showProduct" />
    </KeepAlive>

    <PeopleSheet v-if="panel === 'manage' && guest" :plan="plan" :friend="guest"
      @close="panel = 'guest'" @removed="panel = undefined" />
    <ShareSheet v-else-if="panel === 'share'" :plan="plan" :scope="view" :username="username"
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

    <Sheet v-else-if="panel === 'discard' && draft" :title="'放弃给' + draft.name + '的修改？'" @close="panel = undefined">
      <p class="clear-note">
        <template v-if="guest">本次修改将被撤销。原清单仍为 {{ guest.selection.count.value }} 件，合计 {{ currency.format(guest.selection.total.value) }}。</template>
        <template v-else>本次选购的 {{ draft.selection.count.value }} 件商品将被移除，不会加入代购清单。</template>
      </p>
      <template #footer>
        <button class="cancel discard" @click="discardDraft">放弃修改</button>
        <button class="primary" @click="panel = undefined">继续选购</button>
      </template>
    </Sheet>

    <Sheet v-else-if="panel === 'conflict' && conflict" title="原清单已发生变化" @close="panel = undefined">
      <p class="clear-note">「{{ conflict.name }}」的草稿与当前名单不匹配，无法覆盖现有清单。可返回代购清单另存草稿或放弃修改。</p>
      <template #footer>
        <button class="primary" @click="panel = undefined">知道了</button>
      </template>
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
      :plan="plan" :exchange="exchange" :notice="storageWarning" :previous-amount="previousAmount"
      @close="panel = undefined" @manage="panel = 'manage'"
      @supplement="(product, variant) => guest && startDraft(guest.name, guest, product, variant)" />
    <ProductSheet v-if="details" :plan="plan" v-bind="details" @close="details = undefined" />
  </div>
</template>

<style scoped>
.discard { color: #b23329; background: #fff1eb; }
</style>
