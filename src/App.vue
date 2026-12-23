<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import { concerts } from './events'
import MerchPage from './MerchPage.vue'
import { usePlanner, type Plan } from './usePlanner'
import './style.css'

const { plans, active, username, defaultName, exchange, status, ready, clearData } = usePlanner(concerts)
const page = useTemplateRef('page')
const cleared = ref('')

async function resetProfile(withCache: boolean) {
  await clearData()
  cleared.value = withCache ? '已清除离线缓存和本机数据' : '已清空本机数据'
  window.setTimeout(() => { cleared.value = '' }, 3000)
}

async function showImported(plan: Plan, guestId: string) {
  active.value = plan
  await nextTick()
  page.value?.showImported(guestId)
}
</script>

<template>
  <MerchPage v-if="ready" ref="page" :key="active.concert.id + defaultName" :plan="active" :plans="plans" :status="status"
    :clear-data="resetProfile" @imported="showImported"
    :username="username" :default-name="defaultName" :exchange="exchange" @rename="username = $event" @switch="active = $event" />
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
