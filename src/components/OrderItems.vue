<script setup lang="ts">
import { computed } from 'vue'
import { printedNumber, variantName, type Product, type Variant } from '../catalog'
import GiftProgress from './GiftProgress.vue'
import type { Person } from '../useGroup'
import type { Plan } from '../usePlanner'
import ProductImage from './ProductImage.vue'
import QuantityStepper from './QuantityStepper.vue'

const props = defineProps<{ plan: Plan; person: Person; hideGift?: boolean }>()
const emit = defineEmits<{ zoom: [product: Product, variant: Variant] }>()
const { concert, currency } = props.plan
const selection = computed(() => props.person.selection)
</script>

<template>
  <GiftProgress v-if="!hideGift && selection.count.value" :plan="plan" :total="selection.total.value" />
  <slot v-if="!selection.count.value" name="empty" />
  <div v-for="line in selection.lines.value" :key="line.variant.id" class="line">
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
      <p v-if="line.variant.bonus">赠{{ line.variant.bonus }} × {{ line.count }}</p>
      <div class="line-controls">
        <b>{{ currency.format(line.subtotal) }}</b>
        <QuantityStepper :label="line.product.name + variantName(line.variant)" :count="line.count"
          :can-add="selection.canAdd(line.product, line.variant)" @change="selection.change(line.product, line.variant, $event)" />
      </div>
    </div>
  </div>
</template>
