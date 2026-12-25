<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { printedNumber, variantName } from '../catalog'
import type { OrderFeedback } from '../importList'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'

const props = defineProps<{ plan: Plan; feedback?: OrderFeedback }>()
defineEmits<{ select: [id: string]; own: [] }>()
const { me, friends, includeMe, currency, concert, orders, summary } = props.plan
const names = computed(() => new Map(orders.value.map(p => [p.id, p.name])))
const allocation = useTemplateRef('allocation')
function showLimits() {
  const section = allocation.value
  if (!section) return
  section.open = true
  const warning = section.querySelector('.warning')
  warning?.scrollIntoView({ block: 'center' })
  section.querySelector('summary')?.focus({ preventScroll: true })
}
defineExpose({ showLimits })

const roster = useTemplateRef('roster')
watch([roster, () => props.feedback], () => {
  if (!props.feedback || !roster.value) return
  requestAnimationFrame(() => roster.value?.querySelector('.highlight')?.scrollIntoView({ block: 'nearest' }))
}, { flush: 'post' })
</script>

<template>
  <div ref="roster" class="roster">
    <div v-if="me.selection.count.value" class="own-row">
      <button @click="$emit('own')">
        <span class="avatar"><Icon name="user" /></span>
        <span class="line-info">
          我的清单
          <small>{{ me.selection.count.value }} 件 · {{ currency.format(me.selection.total.value) }}</small>
        </span>
      </button>
      <label>一起买<input v-model="includeMe" type="checkbox" role="switch" class="include-me" aria-label="将我的清单计入采购" /></label>
    </div>
    <button v-for="person in friends" :key="person.id" class="guest-row"
      :class="{ highlight: feedback?.id === person.id }" @click="$emit('select', person.id)">
      <span class="avatar" aria-hidden="true">{{ Array.from(person.name)[0] }}</span>
      <span class="line-info">
        <bdi>{{ person.name }}</bdi>
        <span v-if="feedback?.id === person.id" class="badge" role="status">{{ feedback.action === 'added' ? '已加入' : '已更新' }}</span>
        <small>{{ person.selection.lines.value.length }} 款 · {{ person.selection.count.value }} 件</small>
      </span>
      <b>{{ currency.format(person.selection.total.value) }}</b>
      <Icon name="next" />
    </button>
  </div>
  <div v-if="orders.length > 1" class="group-summary">
    <details ref="allocation">
      <summary>
        商品分配 <small>{{ summary.lines.length }} 款</small>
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
  </div>
</template>

<style scoped>
.roster > * + * { border-top: 1px solid var(--divider); }
.own-row, .guest-row, .own-row button, label { display: flex; align-items: center; }
.own-row, .guest-row { min-height: 76px; gap: 12px; }
.own-row button, .guest-row { justify-content: flex-start; width: 100%; min-width: 0; text-align: left; padding: 12px 0; font-size: 16px; }
.own-row button { gap: inherit; }
.avatar {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  flex: none;
  font-size: 17px;
  border-radius: 50%;
  color: var(--accent-dark);
  background: color-mix(in srgb, var(--accent) 7%, white);
}
.line-info { overflow-wrap: anywhere; }
.highlight { background: #edf9f6; border-radius: 12px; padding-inline: 10px; scroll-margin-block: 64px calc(160px + env(safe-area-inset-bottom)); }
.highlight .avatar { background: #d1f4ed; color: #086759; }
.badge { display: inline-block; padding: 1px 5px; border-radius: 6px; font-size: 12px; margin-left: 5px; color: #086759; background: #d1f4ed; }
small { font-size: 13px; color: var(--secondary); font-weight: 400; }
.line-info small { display: block; margin-top: 3px; }
.guest-row > b { font: 600 16px system-ui, sans-serif; }
.guest-row > .icon { color: #8995a6; width: 16px; margin-left: -6px; }
label { flex: none; cursor: pointer; gap: 7px; font-size: 14px; white-space: nowrap; min-height: 44px; padding-right: 4px; }
input { appearance: none; border-radius: 16px; background: #8394a9; width: 41px; height: 25px; padding: 3px; margin: 0; cursor: pointer; }
input:checked { background: var(--accent); }
input::before { content: ''; display: block; background: white; width: 19px; height: 19px; border-radius: 50%; }
input:checked::before { transform: translateX(16px); }
input:focus-visible { outline: 3px solid #639cff; outline-offset: 2px; }
.group-summary { border-top: 1px solid var(--divider); }
summary { display: flex; align-items: center; gap: 7px; min-height: 58px; font-weight: 600; cursor: pointer; }
summary::-webkit-details-marker { display: none; }
summary small { margin-right: auto; }
summary .icon { width: 16px; color: var(--muted); }
details[open] summary .icon { transform: rotate(180deg); }
.allocation { padding-top: 12px; border-top: 1px solid var(--divider); font-size: 14px; }
.code { background: transparent; padding: 0; color: var(--secondary); }
.recipients { display: flex; flex-wrap: wrap; column-gap: 16px; }
.recipients button { min-height: 40px; color: var(--accent); font-size: 13px; gap: 4px; }
.recipients bdi { overflow-wrap: anywhere; }
.warning { color: #87450a; font-size: 13px; }
p.warning { padding-block: 4px; }
@media (max-width: 360px) {
  .own-row, .guest-row { gap: 7px; }
  .avatar { width: 36px; height: 36px; }
  .guest-row > b { font-size: 15px; }
}
</style>
