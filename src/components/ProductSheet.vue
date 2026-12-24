<script setup lang="ts">
import { computed, onMounted, shallowRef, useTemplateRef } from 'vue'
import { limitText, variantName, type Product, type Variant } from '../catalog'
import type { Person } from '../useGroup'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'
import ImageViewer from './ImageViewer.vue'
import ProductImage from './ProductImage.vue'
import QuantityStepper from './QuantityStepper.vue'
import Sheet from './Sheet.vue'
import SizeGuide from './SizeGuide.vue'

const { plan, product, person, initialVariant } = defineProps<{
  plan: Plan
  product: Product
  person: Person
  initialVariant?: Variant
}>()
defineEmits<{ close: [] }>()

const { currency, concert } = plan
const { selection } = person
const preview = shallowRef<{ product: Product; variant?: Variant }>()
const variedPrices = product.variants.some(v => v.price !== product.variants[0].price)
const subtotal = computed(() => product.variants.reduce(
  (sum, variant) => sum + variant.price * selection.quantity(variant), 0,
))

function member(variant: Variant) {
  return variant.style ? concert.members[variant.style] : undefined
}

const options = useTemplateRef('options')
// The full product photo can finish loading after the sheet opens.
function revealVariant() {
  if (!initialVariant) return
  const row = options.value?.find(el => el.hasAttribute('aria-current'))
  row?.scrollIntoView({ block: 'nearest' })
}
onMounted(revealVariant)
</script>

<template>
  <Sheet :title="product.shortName ?? product.name" :code="product.id.padStart(2, '0')" @close="$emit('close')">
    <div class="detail" :class="{ compact: member(product.variants[0]) }">
      <button class="enlarged" :aria-label="'放大 ' + product.name" @click="preview = { product }">
        <ProductImage :product="product" @load="revealVariant" />
        <Icon name="zoom" />
      </button>
      <div class="description">
        <p>{{ product.series }}<template v-if="product.shortName"> · {{ product.name }}</template></p>
        <div class="limits">
          <b v-if="!variedPrices">{{ currency.format(product.variants[0].price) }}</b>
          <span v-if="limitText(product)">{{ limitText(product) }}<template v-if="product.exclusive">，单枚和整盒二选一</template></span>
        </div>
        <p v-if="product.note">{{ product.note }}</p>
      </div>
    </div>
    <SizeGuide v-if="product.sizeGuide" :guide="product.sizeGuide" />
    <div v-for="variant in product.variants" :key="variant.id" ref="options" class="option"
      :aria-current="variant === initialVariant ? 'true' : undefined" :class="{ chosen: selection.quantity(variant) }">
      <button v-if="variant.image" class="option-image" :aria-label="'放大 ' + variantName(variant)"
        @click="preview = { product, variant }">
        <ProductImage :product="product" :variant="variant" />
      </button>
      <div class="option-info">
        <strong>{{ member(variant)?.name || variantName(variant) || '数量' }}</strong>
        <p v-if="member(variant)"><i :style="{ background: member(variant)?.color }"></i>{{ variantName(variant) }}</p>
        <b v-if="variedPrices">{{ currency.format(variant.price) }}</b>
        <p v-if="variant.bonus && selection.quantity(variant)">赠{{ variant.bonus }} × {{ selection.quantity(variant) }}</p>
      </div>
      <QuantityStepper :label="product.name + variantName(variant)" :count="selection.quantity(variant)"
        :can-add="selection.canAdd(product, variant)" @change="selection.change(product, variant, $event)" />
    </div>
    <template #footer="{ close }">
      <div class="total">
        <bdi v-if="person !== plan.me">{{ person.name }}</bdi> 已选 {{ selection.productCount(product) }} 件
        <strong>{{ currency.format(subtotal) }}</strong>
      </div>
      <button class="primary" @click="close"><Icon name="check" />确认选择</button>
    </template>
  </Sheet>
  <ImageViewer v-if="preview" v-bind="preview" @close="preview = undefined" />
</template>

<style scoped>
.option[aria-current] { scroll-margin-block: 6px; }
.option.chosen[aria-current] { box-shadow: inset 0 0 0 1px var(--accent); }
</style>
