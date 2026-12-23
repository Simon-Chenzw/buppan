<script setup lang="ts">
import { computed } from 'vue'
import { printedNumber, variantName } from '../catalog'
import type { Plan } from '../usePlanner'
import GiftProgress from './GiftProgress.vue'
import Icon from './Icon.vue'

const props = defineProps<{ plan: Plan }>()
defineEmits<{ select: [id: string]; own: [] }>()
const { me, friends, includeMe, currency, concert, orders, summary } = props.plan
const names = computed(() => new Map(orders.value.map(p => [p.id, p.name])))
</script>

<template>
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
  <div v-if="orders.length > 1 || (summary.count && concert.gift)" class="group-summary">
    <details v-if="orders.length > 1">
      <summary>
        商品分配 <small>{{ summary.lines.length }} 款</small>
        <span v-if="summary.warnings" class="warning">{{ summary.warnings }} 种商品需分单</span>
        <Icon name="down" />
      </summary>
      <div v-for="line in summary.lines" :key="line.variant.id" class="allocation">
        <strong>
          <span class="code">{{ printedNumber(line.variant) ?? line.product.id.padStart(2, '0') }}</span>
          {{ line.product.shortName ?? line.product.name }}
          {{ concert.members[line.variant.style ?? '']?.name ?? variantName(line.variant) }}
          ×{{ line.count }}
        </strong>
        <p v-if="line.warning" class="warning">{{ line.warning }}</p>
        <div class="recipients">
          <button v-for="part in line.allocations" :key="part.id" @click="$emit('select', part.id)">
            <bdi>{{ names.get(part.id) }}</bdi> ×{{ part.count }}
          </button>
        </div>
      </div>
    </details>
    <GiftProgress v-if="concert.gift" :plan="plan" :total="summary.total" purchasing compact />
    <p v-if="summary.warnings && concert.gift" class="warning">分单时按每笔金额计算满赠</p>
  </div>
</template>

<style scoped>
.own-row button, label { display: flex; align-items: center; }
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
.group-summary { margin-top: 10px; padding: 0 12px; background: white; border-radius: 14px; }
summary { display: flex; align-items: center; gap: 7px; min-height: 48px; font-weight: 700; cursor: pointer; }
summary::-webkit-details-marker { display: none; }
summary small { margin-right: auto; }
summary .icon { width: 16px; color: var(--muted); }
details[open] summary .icon { transform: rotate(180deg); }
.allocation { padding-top: 9px; border-top: 1px solid var(--line); font-size: 14px; }
.recipients { display: flex; flex-wrap: wrap; column-gap: 16px; }
.recipients button { min-height: 40px; color: var(--accent); font-size: 13px; gap: 4px; }
.recipients bdi { overflow-wrap: anywhere; }
.warning { color: #87450a; font-size: 13px; }
p.warning { padding-block: 4px; }
.group-summary > .gift { padding-block: 10px; }
details + .gift { border-top: 1px solid var(--line); }
.group-summary > .gift + p { padding: 0 0 9px; }
@media (max-width: 380px) {
  .avatar { width: 18vw; }
  label { flex-direction: column; font-size: 12px; gap: 3px; }
}
</style>
