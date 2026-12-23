<script setup lang="ts">
import { concerts } from './events'
import MerchPage from './MerchPage.vue'
import { usePlanner } from './usePlanner'
import './style.css'

const { plans, active, username, exchange, status, ready } = usePlanner(concerts)
</script>

<template>
  <MerchPage v-if="ready" :key="active.concert.id" :plan="active" :plans="plans" :status="status"
    :username="username" :exchange="exchange" @rename="username = $event" @switch="active = $event" />
  <p v-else class="empty" role="status">正在读取本地清单…</p>
</template>
