<script setup lang="ts">
import { computed } from 'vue'
import { printedNumber, variantName } from '../catalog'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'

const props = defineProps<{ plan: Plan }>()
defineEmits<{ select: [id: string]; own: [] }>()
const { me, friends, includeMe, currency, concert, orders, summary } = props.plan
const names = computed(() => new Map(orders.value.map(p => [p.id, p.name])))
</script>

<template>
  <div class="roster">
    <div class="own-row">
      <button @click="$emit('own')">
        <span class="avatar"><Icon name="user" /></span>
        <span class="line-info">
          我的清单
          <small>{{ me.selection.count.value }} 件 · {{ currency.format(me.selection.total.value) }}</small>
        </span>
      </button>
      <label>一起买<input v-model="includeMe" type="checkbox" role="switch" class="include-me" aria-label="将我的清单计入采购" /></label>
    </div>
    <button v-for="person in friends" :key="person.id" class="guest-row" @click="$emit('select', person.id)">
      <span class="avatar" aria-hidden="true">{{ Array.from(person.name)[0] }}</span>
      <span class="line-info">
        <bdi>{{ person.name }}</bdi>
        <small>{{ person.selection.lines.value.length }} 款 · {{ person.selection.count.value }} 件</small>
      </span>
      <b>{{ currency.format(person.selection.total.value) }}</b>
      <Icon name="next" />
    </button>
    <div v-if="!friends.length" class="intro">
      <Icon name="people" />
      <h3>还没有朋友的清单</h3>
      <p>导入朋友发来的清单，或手动添加。</p>
    </div>
  </div>
  <div v-if="orders.length > 1" class="group-summary">
    <details>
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
        <p v-if="line.variant.bonus">赠{{ line.variant.bonus }} × {{ line.count }}</p>
        <p v-if="line.warning" class="warning">{{ line.warning }}</p>
        <div class="recipients">
          <button v-for="part in line.allocations" :key="part.id" @click="$emit('select', part.id)">
            <bdi>{{ names.get(part.id) }}</bdi> ×{{ part.count }}
          </button>
        </div>
      </div>
    </details>
    <p v-if="summary.warnings && concert.gift" class="warning">分单时按每笔金额计算满赠</p>
  </div>
</template>

<style scoped>
.roster { background: white; border-radius: 16px; padding-inline: var(--gutter); }
.roster > * + * { border-top: 1px solid var(--line); }
.own-row, .guest-row, .own-row button, label { display: flex; align-items: center; }
.own-row, .guest-row { min-height: 72px; gap: 10px; }
.own-row button, .guest-row { justify-content: flex-start; width: 100%; min-width: 0; text-align: left; padding: 10px 0; }
.own-row button { gap: inherit; }
.avatar {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  flex: none;
  font-size: 17px;
  border-radius: 50%;
  color: var(--accent);
  background: var(--tint);
}
.guest-row:nth-of-type(3n+1) .avatar { background: #eeebff; color: #554293; }
.guest-row:nth-of-type(3n+2) .avatar { background: #ffeaf2; color: #913061; }
.guest-row:nth-of-type(3n) .avatar { background: #d9f6f2; color: #136863; }
.line-info { overflow-wrap: anywhere; }
small { font-size: 13px; color: var(--muted); font-weight: 400; }
.line-info small { display: block; margin-top: 3px; }
.guest-row > b { font: 700 16px system-ui, sans-serif; }
.guest-row > .icon { color: var(--muted); width: 16px; }
.intro { padding: 28px 0; text-align: center; color: var(--muted); font-size: 14px; }
.intro .icon { width: 38px; height: 38px; color: var(--accent); stroke-width: 1.5; }
.intro h3 { font-size: 16px; color: #13294c; margin: 6px 0 3px; }
label { flex: none; cursor: pointer; gap: 7px; font-size: 14px; white-space: nowrap; min-height: 44px; padding-right: 4px; }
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
.group-summary > .warning { padding: 0 0 10px; }
@media (max-width: 360px) {
  .own-row, .guest-row { gap: 7px; }
  .avatar { width: 36px; height: 36px; }
  .guest-row > b { font-size: 15px; }
}
@media (max-height: 640px) {
  .intro { padding: 14px 0; }
  .intro .icon { display: none; }
}
</style>
