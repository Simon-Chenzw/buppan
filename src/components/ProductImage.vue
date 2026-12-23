<script setup lang="ts">
import type { Product, Variant } from '../catalog'

defineProps<{ product: Product; variant?: Variant }>()
</script>

<template>
  <img class="product-image" :src="variant?.image ?? product.image" loading="lazy" decoding="async" alt="" />
</template>

<style scoped>
.product-image {
  display: block;
  min-width: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>
