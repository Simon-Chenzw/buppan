<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { concerts } from './events'
import { eventPath, eventRoute, type EventPage } from './routes'
import { LIST_HASH } from './share'
import EventPicker from './components/EventPicker.vue'
import MerchPage from './MerchPage.vue'
import ImportSheet from './components/ImportSheet.vue'
import ProfileSheet from './components/ProfileSheet.vue'
import { usePlanner, type Plan } from './usePlanner'
import './style.css'

const { plans, active, username, defaultName, exchange, status, ready, clearData } = usePlanner(concerts)
const page = useTemplateRef('page')
const section = ref<EventPage | 'home'>('home')
const incoming = ref<string>()
const profile = ref(false)
const cleared = ref('')

function readRoute() {
  if (!ready.value) return
  const route = eventRoute(location.pathname, concerts, active.value.concert)
  const path = route ? eventPath(route.concert, route.page) : '/'
  if (location.pathname !== path) history.replaceState(history.state, '', path + location.search + location.hash)
  profile.value = false
  incoming.value = undefined
  section.value = route?.page ?? 'home'
  if (route) active.value = plans.find(item => item.concert === route.concert)!
  else document.title = '演出列表 · buppan'
}

async function readLink() {
  await nextTick()
  if (location.hash.startsWith(LIST_HASH) && page.value?.prepareImport() !== false) {
    profile.value = false
    incoming.value = location.hash
  } else incoming.value = undefined
}

function readLocation() {
  readRoute()
  void readLink()
}

watch(ready, loaded => { if (loaded) readLocation() })
onMounted(() => {
  window.addEventListener('popstate', readLocation)
  window.addEventListener('hashchange', readLink)
})
onUnmounted(() => {
  window.removeEventListener('popstate', readLocation)
  window.removeEventListener('hashchange', readLink)
})

function openEvent(plan: Plan) {
  history.pushState({ fromEvents: true }, '', eventPath(plan.concert))
  readRoute()
  window.scrollTo(0, 0)
}

function backToEvents() {
  if (history.state?.fromEvents) return history.back()
  history.pushState(null, '', '/')
  readRoute()
}

async function resetProfile(withCache: boolean) {
  await clearData()
  cleared.value = withCache ? '已清除离线缓存和本机数据' : '已清空本机数据'
  window.setTimeout(() => { cleared.value = '' }, 3000)
}

watch(defaultName, () => {
  profile.value = false
  incoming.value = undefined
})

function closeImport() {
  if (location.hash.startsWith(LIST_HASH)) {
    history.replaceState(history.state, '', location.pathname + location.search)
  }
  incoming.value = undefined
}

async function showImported(plan: Plan, guestId: string) {
  closeImport()
  if (section.value !== 'list' || active.value !== plan) {
    history.replaceState(null, '', eventPath(plan.concert))
    readRoute()
    window.scrollTo(0, 0)
  }
  await nextTick()
  page.value?.showImported(guestId)
}
</script>

<template>
  <template v-if="ready">
    <div v-if="section === 'home'" class="app">
      <EventPicker v-if="incoming === undefined" :plans="plans" :active="active"
        @choose="openEvent" @close="openEvent(active)" />
    </div>
    <MerchPage v-else ref="page" :key="active.concert.id + defaultName" :plan="active" :section="section"
      :status="status" :username="username" :default-name="defaultName" :exchange="exchange"
      @rename="username = $event" @events="backToEvents" @navigate="readRoute" @profile="profile = true" @import="incoming = ''" />
    <div v-if="profile || incoming !== undefined" class="panels"
      :style="section !== 'home' ? { '--accent': active.concert.themeColor } : {}">
      <ImportSheet v-if="incoming !== undefined" :key="incoming" :input="incoming" :plans="plans"
        :unavailable="status === 'unavailable'" @close="closeImport" @imported="showImported" />
      <ProfileSheet v-else :username="username" :default-name="defaultName" :status="status"
        :clear-data="resetProfile" @rename="username = $event" @close="profile = false" />
    </div>
  </template>
  <p v-else class="empty" role="status">正在读取本地清单…</p>
  <p v-if="cleared" class="cleared" role="status">{{ cleared }}</p>
</template>

<style scoped>
.cleared {
  position: fixed;
  z-index: 4;
  top: calc(env(safe-area-inset-top) + 12px);
  left: 50%;
  transform: translateX(-50%);
  padding: 10px 16px;
  border-radius: 14px;
  background: #13294c;
  color: white;
  font-size: 14px;
  white-space: nowrap;
  pointer-events: none;
}
</style>
