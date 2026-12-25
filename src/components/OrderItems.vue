<script setup lang="ts">
import { computed, useId } from 'vue'
import { variantName, type Product, type Variant } from '../catalog'
import type { Person } from '../useGroup'
import type { Plan } from '../usePlanner'
import ProductImage from './ProductImage.vue'
import QuantityStepper from './QuantityStepper.vue'

const props = withDefaults(defineProps<{ plan: Plan; person: Person; mode?: 'cart' | 'summary' }>(), {
  mode: 'cart',
})
const emit = defineEmits<{ details: [product: Product, variant: Variant] }>()
const { concert, currency } = props.plan
const selection = computed(() => props.person.selection)
const cart = computed(() => props.mode === 'cart')
const amountId = useId()

function lineDescription(product: Product, variant: Variant, subtotal: number) {
  const label = concert.members[variant.style ?? '']?.name ?? variantName(variant)
  return cart.value
    ? [label || product.series, currency.format(subtotal)].join(' · ')
    : [label, product.series].filter(Boolean).join(' · ')
}
</script>

<template>
  <slot v-if="!selection.count.value" name="empty" />
  <div v-for="line in selection.lines.value" :key="line.variant.id" class="line" :class="cart ? 'cart-line' : 'list-line'">
    <button class="line-description" aria-haspopup="dialog"
      :aria-describedby="cart ? undefined : amountId + line.variant.id"
      @click="emit('details', line.product, line.variant)">
      <span class="thumb"><ProductImage :product="line.product" :variant="line.variant" /></span>
      <span class="line-info">
        <strong>{{ line.product.shortName ?? line.product.name }}</strong>
        <span class="variant-text">{{ lineDescription(line.product, line.variant, line.subtotal) }}</span>
        <span v-if="line.variant.bonus" class="variant-text">赠{{ line.variant.bonus }} × {{ line.count }}</span>
      </span>
    </button>
    <div :id="amountId + line.variant.id" class="line-amount">
      <template v-if="!cart">
        <b>{{ currency.format(line.subtotal) }}</b>
        <span>× {{ line.count }}</span>
      </template>
      <QuantityStepper v-else :label="line.product.name + variantName(line.variant)" :count="line.count"
        :can-add="selection.canAdd(line.product, line.variant)" @change="selection.change(line.product, line.variant, $event)" />
    </div>
  </div>
</template>

<style scoped>
.line { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; }
.line-description { text-align: left; font-weight: 400; gap: inherit; border-radius: 8px; }
.line-info { display: grid; gap: 3px; overflow-wrap: anywhere; }
.variant-text { margin: 0; }
.cart-line { margin: 0; padding: 9px 0; border-radius: 0; border-top: 1px solid var(--line); }
.cart-line .thumb { width: clamp(44px, 14vw, 56px); height: 56px; }
.cart-line .line-amount { display: flex; }
.cart-line strong { font-size: 14px; }
.cart-line .variant-text { font-size: 12px; }
.list-line {
  position: relative;
  margin: 0;
  border-radius: 0;
  padding: 10px 0;
  gap: clamp(10px, 3.6vw, 18px);
}
.list-line + .list-line { border-top: 1px solid var(--divider); }
/* The full list row opens the selected variant in the shop. */
.list-line .line-description::after { content: ""; position: absolute; inset: 0; }
.list-line .thumb { width: clamp(64px, 19vw, 88px); height: clamp(68px, 19vw, 88px); }
.list-line .line-info { gap: 5px; }
.list-line strong { font-size: 16px; line-height: 1.4; }
.list-line .variant-text { color: var(--secondary); }
.list-line .line-amount { display: grid; justify-items: end; gap: 4px; font-variant-numeric: tabular-nums; }
.line-amount b { font: 600 16px/1.4 system-ui, sans-serif; }
.line-amount > span { font-size: 14px; font-weight: 500; color: #4a5a70; }
@media (max-width: 359px) {
  .list-line strong, .line-amount b { font-size: 15px; }
}
@media (min-width: 521px) and (max-height: 520px) {
  .list-line { padding: 6px 0; }
  .list-line .thumb { height: 64px; width: 64px; }
}
</style>
