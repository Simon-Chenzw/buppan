<script setup lang="ts">
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'

const props = defineProps<{ plan: Plan }>()
defineEmits<{ select: [id: string]; own: []; add: [] }>()
const { me, friends, includeMe, currency } = props.plan
</script>

<template>
  <div class="section-label">
    <strong>朋友的清单 <small>{{ friends.length }} 份</small></strong>
    <button class="add-person" @click="$emit('add')"><Icon name="plus" />手动添加</button>
  </div>
  <div class="roster">
    <p v-if="!friends.length" class="intro">导入朋友的清单，或手动添加并选购。</p>
    <button v-for="person in friends" :key="person.id" class="guest-row line" @click="$emit('select', person.id)">
      <span class="avatar" aria-hidden="true">{{ Array.from(person.name)[0] }}</span>
      <span class="line-info">
        <bdi>{{ person.name }}</bdi>
        <small>{{ person.selection.count.value }} 件 · {{ person.selection.lines.value.length }} 款</small>
        <b>{{ currency.format(person.selection.total.value) }}</b>
      </span>
      <Icon name="next" />
    </button>
  </div>
  <div class="own-row line">
    <button @click="$emit('own')">
      <span class="avatar" aria-hidden="true">我</span>
      <span class="line-info">我的清单
        <small>{{ me.selection.count.value }} 件 · {{ me.selection.lines.value.length }} 款</small>
        <b>{{ currency.format(me.selection.total.value) }}</b>
      </span>
    </button>
    <label>一起买<input v-model="includeMe" type="checkbox" role="switch" class="include-me" aria-label="将我的清单计入采购" /></label>
  </div>
</template>

<style scoped>
.section-label, .own-row button, label { display: flex; align-items: center; }
.section-label { justify-content: space-between; min-height: 50px; }
.section-label small { margin-left: 4px; }
.add-person { min-height: 44px; gap: 3px; color: var(--accent); font-size: 14px; }
.add-person .icon { width: 16px; }
.guest-row:first-child { margin-top: 0; }
.intro { text-align: center; background: white; border-radius: 14px; padding: 26px 8px; font-size: 14px; color: var(--muted); }
.own-row button, .guest-row { min-width: 0; text-align: left; width: 100%; }
.own-row button { gap: inherit; }
.avatar {
  display: grid;
  place-items: center;
  width: min(21vw, 94px);
  height: 54px;
  flex: none;
  font-size: 19px;
  border-radius: 50%;
  color: var(--accent);
  background: radial-gradient(circle, var(--tint) 26px, transparent 27px);
}
.guest-row:nth-child(3n+1) .avatar { --tint: #eeebff; color: #554293; }
.guest-row:nth-child(3n+2) .avatar { --tint: #ffeaf2; color: #913061; }
.guest-row:nth-child(3n) .avatar { --tint: #d9f6f2; color: #136863; }
.line-info { overflow-wrap: anywhere; }
small { font-size: 13px; color: var(--muted); font-weight: 400; }
.line-info small { display: block; margin: 3px 0; }
.guest-row .icon { color: var(--muted); width: 17px; margin-right: 3px; }
label { cursor: pointer; gap: 7px; font-size: 14px; white-space: nowrap; min-height: 44px; padding-right: 4px; }
input { appearance: none; border-radius: 16px; background: #8394a9; width: 41px; height: 25px; padding: 3px; margin: 0; cursor: pointer; }
input:checked { background: var(--accent); }
input::before { content: ''; display: block; background: white; width: 19px; height: 19px; border-radius: 50%; }
input:checked::before { transform: translateX(16px); }
input:focus-visible { outline: 3px solid #639cff; outline-offset: 2px; }
@media (max-width: 380px) {
  .avatar { width: 18vw; }
  label { flex-direction: column; font-size: 12px; gap: 3px; }
}
</style>
