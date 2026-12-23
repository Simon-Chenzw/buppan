<script setup lang="ts">
import { nextTick, useTemplateRef } from 'vue'
import { concerts } from './events'
import MerchPage from './MerchPage.vue'
import { usePlanner, type Plan } from './usePlanner'
import './style.css'

const { plans, active, username, defaultName, exchange, status, ready } = usePlanner(concerts)
const page = useTemplateRef('page')

async function showImported(plan: Plan, guestId?: string) {
  active.value = plan
  await nextTick()
  page.value?.showImported(guestId)
}
</script>

<template>
  <MerchPage v-if="ready" ref="page" :key="active.concert.id" :plan="active" :plans="plans" :status="status" @imported="showImported"
    :username="username" :default-name="defaultName" :exchange="exchange" @rename="username = $event" @switch="active = $event" />
  <p v-else class="empty" role="status">正在读取本地清单…</p>
</template>
