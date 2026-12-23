<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { variantName, type Product, type Variant } from '../catalog'
import Icon from './Icon.vue'
import ProductImage from './ProductImage.vue'

defineProps<{ product: Product; variant?: Variant }>()
defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" aria-labelledby="image-title" @click="dialog?.close()" @close="$emit('close')">
    <header>
      <strong id="image-title">
        {{ [product.name, variant && variantName(variant)].filter(Boolean).join(' · ') }}
      </strong>
      <button aria-label="关闭大图"><Icon name="close" /></button>
    </header>
    <ProductImage :product="product" :variant="variant" />
  </dialog>
</template>

<style scoped>
dialog {
  width: fit-content;
  min-width: min(320px, 100% - 12px - 2 * var(--safe-side));
  max-width: min(840px, 100% - 12px - 2 * var(--safe-side));
  max-height: 94dvh;
  padding: 4px 8px 12px;
  border: 0;
  border-radius: 14px;
  color: inherit;
  cursor: zoom-out;
}
dialog::backdrop { background: #09132dde; }
header { display: flex; align-items: center; justify-content: space-between; padding-left: 6px; }
button { flex: none; width: 44px; height: 44px; }
.product-image {
  width: auto;
  max-width: 100%;
  height: auto;
  max-height: calc(94dvh - 72px);
  margin-inline: auto;
}
</style>
