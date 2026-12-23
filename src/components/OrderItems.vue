<script setup lang="ts">
import { computed, ref } from 'vue'
import { printedNumber, variantName, type Product, type Variant } from '../catalog'
import { giftProgress } from '../checkout'
import type { Person } from '../useGroup'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'
import ProductImage from './ProductImage.vue'
import QuantityStepper from './QuantityStepper.vue'

const props = defineProps<{ plan: Plan; person: Person; purchasing?: boolean }>()
const emit = defineEmits<{ select: [id: string]; zoom: [product: Product, variant: Variant] }>()
const { concert, currency, people, summary } = props.plan
const selection = computed(() => props.person.selection)
const count = computed(() => props.purchasing ? summary.value.count : selection.value.count.value)
const total = computed(() => props.purchasing ? summary.value.total : selection.value.total.value)
const lines = computed(() => props.purchasing ? summary.value.lines
  : selection.value.lines.value.map(line => ({ ...line, warning: '', allocations: [] })))
const gift = computed(() => giftProgress(total.value, concert.gift))
const names = computed(() => new Map(people.value.map(p => [p.id, p.name])))
const expanded = ref(new Set<string>())
function toggle(id: string) {
  if (expanded.value.has(id)) expanded.value.delete(id)
  else expanded.value.add(id)
}

const allExpanded = computed(() => lines.value.length > 0 && lines.value.every(line => expanded.value.has(line.variant.id)))
function toggleAll() {
  expanded.value = allExpanded.value ? new Set() : new Set(lines.value.map(line => line.variant.id))
}
defineExpose({ allExpanded, toggleAll })
</script>

<template>
  <p v-if="purchasing && summary.warnings" class="warning" role="status">
    {{ summary.warnings }} 种商品超出单笔限制，数量已保留。{{ gift ? '分单时按每笔金额计算满赠。' : '' }}
  </p>
  <section v-if="gift && count" class="gift" aria-label="满赠进度">
    <div aria-live="polite">
      <strong><Icon name="gift" />{{ purchasing ? '预计' : '' }}{{ gift.name }} × {{ gift.earned }}</strong>
      <span>再选 <b>{{ currency.format(gift.remaining) }}</b> {{ gift.earned ? '多' : '得' }} 1 {{ gift.unit }}</span>
    </div>
    <progress :max="gift.threshold" :value="gift.progress" :aria-label="'下一' + gift.unit + gift.name"
      :aria-valuetext="'还差' + currency.format(gift.remaining)" />
    <p>单笔每满 {{ currency.format(gift.threshold) }} 赠 1 {{ gift.unit }}，{{ gift.note }}</p>
  </section>
  <slot v-if="!count" name="empty" />
  <div v-for="line in lines" :key="line.variant.id" class="line">
    <button class="thumb" :aria-label="'放大 ' + line.product.name + variantName(line.variant)"
      @click="emit('zoom', line.product, line.variant)">
      <ProductImage :product="line.product" :variant="line.variant" />
    </button>
    <div class="line-info">
      <strong>
        <span class="code">{{ printedNumber(line.variant) ?? line.product.id.padStart(2, '0') }}</span>
        {{ line.product.shortName ?? line.product.name }}
      </strong>
      <p>{{ [concert.members[line.variant.style ?? '']?.name ?? variantName(line.variant), line.product.series].filter(Boolean).join(' · ') }}</p>
      <div class="line-controls">
        <b>{{ currency.format(line.subtotal) }}</b>
        <strong v-if="purchasing" class="combined-count">×{{ line.count }}</strong>
        <QuantityStepper v-else :label="line.product.name + variantName(line.variant)" :count="line.count"
          :can-add="selection.canAdd(line.product, line.variant)" @change="selection.change(line.product, line.variant, $event)" />
      </div>
      <p v-if="line.warning" class="limit-warning">{{ line.warning }}</p>
      <template v-if="purchasing">
        <button class="split" :aria-expanded="expanded.has(line.variant.id)" @click="toggle(line.variant.id)">
          {{ line.allocations.length }} 人分配 <Icon name="down" />
        </button>
        <div v-if="expanded.has(line.variant.id)" class="allocations">
          <button v-for="part in line.allocations" :key="part.id" @click="emit('select', part.id)">
            <bdi>{{ names.get(part.id) }}</bdi> ×{{ part.count }} <Icon name="next" />
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.combined-count { color: var(--accent); font-size: 18px; }
.split { font-size: 13px; min-height: 34px; color: var(--accent); gap: 4px; }
.split .icon, .allocations .icon { width: 14px; }
.split[aria-expanded=true] .icon { transform: rotate(180deg); }
.allocations { background: var(--page); padding-inline: 9px; border-radius: 10px; }
.allocations button { width: 100%; font-size: 13px; min-height: 42px; color: #425a7d; }
.allocations button + button { border-top: 1px solid var(--line); }
.allocations bdi { text-align: left; margin-right: auto; overflow-wrap: anywhere; }
.warning, .line-info .limit-warning { color: #885312; background: #fff2d5; border-radius: 10px; padding: 7px 9px; font-size: 13px; }
.warning { margin: 0 0 8px; }
.line-info .limit-warning { margin: 6px 0 0; }
</style>
