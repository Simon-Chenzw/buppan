<script setup lang="ts">
import { computed, useId } from 'vue'
import { printedNumber, variantName, type Product, type Variant } from '../catalog'
import GiftProgress from './GiftProgress.vue'
import Icon from './Icon.vue'
import type { Person } from '../useGroup'
import type { Plan } from '../usePlanner'
import ProductImage from './ProductImage.vue'
import QuantityStepper from './QuantityStepper.vue'

const props = withDefaults(defineProps<{ plan: Plan; person: Person; mode?: 'cart' | 'summary' | 'edit' }>(), {
  mode: 'cart',
})
const emit = defineEmits<{ details: [product: Product, variant: Variant] }>()
const { concert, currency } = props.plan
const selection = computed(() => props.person.selection)
const cart = computed(() => props.mode === 'cart')
const amountId = useId()
</script>

<template>
  <GiftProgress v-if="cart && selection.count.value" :plan="plan" :total="selection.total.value" />
  <slot v-if="!selection.count.value" name="empty" />
  <div v-for="line in selection.lines.value" :key="line.variant.id" class="line" :class="cart ? 'cart-line' : 'list-line'">
    <button class="line-description" aria-haspopup="dialog"
      :aria-describedby="cart ? undefined : amountId + line.variant.id"
      @click="emit('details', line.product, line.variant)">
      <span class="thumb"><ProductImage :product="line.product" :variant="line.variant" /></span>
      <span class="line-info">
        <strong>
          <span v-if="cart" class="code">{{ printedNumber(line.variant) ?? line.product.id.padStart(2, '0') }}</span>
          {{ line.product.shortName ?? line.product.name }}
        </strong>
        <Icon v-if="cart" name="next" />
        <span class="variant-text">{{ [concert.members[line.variant.style ?? '']?.name ?? variantName(line.variant), line.product.series].filter(Boolean).join(' · ') }}</span>
        <span v-if="line.variant.bonus" class="variant-text">赠{{ line.variant.bonus }} × {{ line.count }}</span>
        <b v-if="cart">{{ currency.format(line.subtotal) }}</b>
      </span>
    </button>
    <div :id="amountId + line.variant.id" class="line-amount">
      <b v-if="!cart">{{ currency.format(line.subtotal) }}</b>
      <span v-if="mode === 'summary'">× {{ line.count }}</span>
      <QuantityStepper v-else :label="line.product.name + variantName(line.variant)" :count="line.count"
        :can-add="selection.canAdd(line.product, line.variant)" @change="selection.change(line.product, line.variant, $event)" />
    </div>
  </div>
</template>

<style scoped>
.line { display: grid; grid-template-columns: minmax(0, 1fr); }
.line-description { text-align: left; font-weight: 400; gap: inherit; border-radius: 8px; }
.cart-line > * { grid-area: 1 / 1; }
.cart-line .line-amount { place-self: end; display: flex; }
.cart-line .line-info { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; }
.line-info .icon { color: var(--muted); width: 16px; height: 16px; }
.variant-text, .line-info b { grid-column: 1 / -1; }
.line-info b { display: flex; align-items: center; min-height: 36px; }
.list-line {
  position: relative;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  margin: 0;
  border-radius: 0;
  padding: 10px 0;
  gap: clamp(10px, 3.6vw, 18px);
}
.list-line + .list-line { border-top: 1px solid var(--divider); }
/* The full row opens details. The stepper stays above the expanded hit area. */
.list-line .line-description::after { content: ""; position: absolute; inset: 0; }
.list-line .stepper { position: relative; border-radius: 10px; background: #f2f5f9; }
.list-line .stepper :deep(button) { box-shadow: none; background: transparent; color: inherit; }
.list-line .stepper :deep(button:disabled) { color: #abb5c3; }
.list-line .thumb { width: clamp(64px, 19vw, 88px); height: clamp(68px, 19vw, 88px); }
.list-line .line-info { display: grid; gap: 5px; overflow-wrap: anywhere; }
.list-line strong { font-size: 16px; line-height: 1.4; }
.list-line .variant-text { margin: 0; color: var(--secondary); }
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
