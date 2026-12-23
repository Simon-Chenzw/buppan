<script setup lang="ts">
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'

const props = defineProps<{ plan: Plan }>()
defineEmits<{ select: [id: string]; own: [] }>()
const { me, friends, includeMe, currency } = props.plan
</script>

<template>
  <div class="section-label">朋友的清单 <span>{{ friends.length }} 份</span></div>
  <div class="roster">
    <p v-if="!friends.length" class="intro">导入朋友分享的清单，或手动添加朋友并选购商品。</p>
    <button v-for="person in friends" :key="person.id" class="guest-row" @click="$emit('select', person.id)">
      <span class="avatar" aria-hidden="true">{{ Array.from(person.name)[0] }}</span>
      <span class="identity">
        <bdi>{{ person.name }}</bdi>
        <small>{{ person.selection.count.value }} 件 · {{ person.selection.lines.value.length }} 款</small>
      </span>
      <strong>{{ currency.format(person.selection.total.value) }}</strong>
      <Icon name="next" />
    </button>
  </div>
  <div class="own-row">
    <button @click="$emit('own')">
      <span class="avatar" aria-hidden="true">我</span>
      <span class="identity">我的清单
        <small>{{ me.selection.count.value }} 件 · {{ currency.format(me.selection.total.value) }}</small>
      </span>
    </button>
    <label>一起买<input v-model="includeMe" type="checkbox" role="switch" class="include-me" aria-label="将我的清单计入采购" /></label>
  </div>
</template>

<style scoped>
.section-label, .guest-row, .own-row, .own-row button, label { display: flex; align-items: center; }
.section-label { color: var(--muted); justify-content: space-between; margin: 10px 2px 7px; font-size: 13px; }
.roster, .own-row { background: white; border-radius: 15px; padding-inline: 12px; }
.intro { padding: 18px 4px; font-size: 14px; color: var(--muted); }
.own-row { margin-top: 10px; gap: 8px; }
.own-row button, .guest-row { min-width: 0; text-align: left; width: 100%; padding: 11px 0; }
.guest-row + .guest-row { border-top: 1px solid var(--line); }
.avatar { display: grid; place-items: center; width: 36px; height: 36px; flex: none; border-radius: 50%; color: var(--accent); background: var(--tint); }
.guest-row:nth-child(3n+1) .avatar { background: #eeebff; color: #554293; }
.guest-row:nth-child(3n+2) .avatar { background: #ffeaf2; color: #913061; }
.guest-row:nth-child(3n) .avatar { background: #d9f6f2; color: #136863; }
.identity { flex: 1; min-width: 0; overflow-wrap: anywhere; }
small { display: block; font-size: 12px; color: var(--muted); font-weight: 400; }
strong { font: 700 16px system-ui, sans-serif; }
.icon { width: 15px; color: var(--muted); }
label { cursor: pointer; gap: 7px; font-size: 14px; white-space: nowrap; min-height: 44px; }
input { appearance: none; border-radius: 16px; background: #8394a9; width: 41px; height: 25px; padding: 3px; margin: 0; cursor: pointer; }
input:checked { background: var(--accent); }
input::before { content: ''; display: block; background: white; width: 19px; height: 19px; border-radius: 50%; }
input:checked::before { transform: translateX(16px); }
input:focus-visible { outline: 3px solid #639cff; outline-offset: 2px; }
</style>
