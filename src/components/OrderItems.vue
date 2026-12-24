<script setup lang="ts">
import { computed } from 'vue'
import { printedNumber, variantName, type Product, type Variant } from '../catalog'
import GiftProgress from './GiftProgress.vue'
import Icon from './Icon.vue'
import type { Person } from '../useGroup'
import type { Plan } from '../usePlanner'
import ProductImage from './ProductImage.vue'
import QuantityStepper from './QuantityStepper.vue'

const props = defineProps<{ plan: Plan; person: Person; hideGift?: boolean }>()
const emit = defineEmits<{ details: [product: Product, variant: Variant] }>()
const { concert, currency } = props.plan
const selection = computed(() => props.person.selection)
</script>

<template>
  <GiftProgress v-if="!hideGift && selection.count.value" :plan="plan" :total="selection.total.value" />
  <slot v-if="!selection.count.value" name="empty" />
  <div v-for="line in selection.lines.value" :key="line.variant.id" class="line">
    <button class="line-description" aria-haspopup="dialog"
      @click="emit('details', line.product, line.variant)">
      <span class="thumb"><ProductImage :product="line.product" :variant="line.variant" /></span>
      <span class="line-info">
        <strong>
          <span class="code">{{ printedNumber(line.variant) ?? line.product.id.padStart(2, '0') }}</span>
          {{ line.product.shortName ?? line.product.name }}
        </strong>
        <Icon name="next" />
        <span class="variant-text">{{ [concert.members[line.variant.style ?? '']?.name ?? variantName(line.variant), line.product.series].filter(Boolean).join(' · ') }}</span>
        <span v-if="line.variant.bonus" class="variant-text">赠{{ line.variant.bonus }} × {{ line.count }}</span>
        <b>{{ currency.format(line.subtotal) }}</b>
      </span>
    </button>
    <QuantityStepper :label="line.product.name + variantName(line.variant)" :count="line.count"
      :can-add="selection.canAdd(line.product, line.variant)" @change="selection.change(line.product, line.variant, $event)" />
  </div>
</template>

<style scoped>
.line { display: grid; grid-template-columns: minmax(0, 1fr); }
.line-description, .stepper { grid-area: 1 / 1; }
.line-description { text-align: left; font-weight: 400; gap: inherit; border-radius: 8px; }
.line-info { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; }
.line-info .icon { color: var(--muted); width: 16px; height: 16px; }
.variant-text, .line-info b { grid-column: 1 / -1; }
.line-info b { display: flex; align-items: center; min-height: 36px; }
.stepper { place-self: end; }
</style>
