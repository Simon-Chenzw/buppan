<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import type { Product } from '../catalog'
import Icon from './Icon.vue'

const props = defineProps<{ product: Product; count: number; currency: Intl.NumberFormat }>()
defineEmits<{ open: []; add: [] }>()

const prices = computed(() => props.product.variants.map(v => v.price))
const price = computed(() => Math.min(...prices.value))
const priceLabel = computed(() => props.currency.formatToParts(price.value)
  .map(part => part.type === 'currency' ? part.value + ' ' : part.value).join(''))
const productLabel = computed(() => /^\d+$/.test(props.product.id) ? props.product.id + ' 号' : props.product.id)
const reviewOptions = computed(() => props.product.variants.length > 1 || !!props.product.sizeGuide)

// Native image lazy loading prefetches several extra screens on mobile.
const photo = useTemplateRef('photo')
const showImage = ref(typeof IntersectionObserver === 'undefined')
let observer: IntersectionObserver | undefined
onMounted(() => {
  if (showImage.value || !photo.value) return
  observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    showImage.value = true
    observer?.disconnect()
  }, { rootMargin: '220px 0px' })
  observer.observe(photo.value)
})
onUnmounted(() => observer?.disconnect())
</script>

<template>
  <article :class="{ selected: count }">
    <button class="product" :aria-label="'查看 ' + productLabel + ' ' + product.name" @click="$emit('open')">
      <span class="number">{{ product.id.padStart(2, '0') }}</span>
      <span v-if="count" class="picked"><Icon name="check" />×{{ count }}</span>
      <span ref="photo" class="photo">
        <img :src="showImage ? product.thumbnail.src : undefined" :width="product.thumbnail.width"
          :height="product.thumbnail.height" alt="" decoding="async" />
      </span>
      <span class="name">{{ product.shortName ?? product.name }}</span>
      <span class="price">
        {{ priceLabel }}<small v-if="prices.some(p => p > price)"> 起</small>
      </span>
    </button>
    <button class="add" :aria-label="(count ? '编辑已选 ' + count + ' 件 ' : reviewOptions ? '选择规格 ' : '添加 ') + product.name"
      @click="count || reviewOptions ? $emit('open') : $emit('add')">
      <Icon :name="count ? 'edit' : 'plus'" />
    </button>
  </article>
</template>

<style scoped>
article {
  --pad: 12px;
  position: relative;
  min-width: 0;
  border-radius: 16px;
  background: white;
  border: 1px solid var(--line);
  box-shadow: 0 2px 4px #1a48740c;
  transition: border-color .15s, box-shadow .15s;
}
article.selected {
  border-color: var(--accent);
  box-shadow: 0 0 0 .5px var(--accent), 0 2px 6px #2167bf18;
}
.product {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  text-align: left;
  gap: 0;
  width: 100%;
  height: 100%;
  padding: 32px var(--pad) 11px;
  border-radius: inherit;
}
.photo { margin: auto -4px; }
.photo img { display: block; width: 100%; height: auto; }
.name { margin: 7px 0 5px; font-size: 16px; line-height: 1.4; font-weight: 700; }
.price {
  font: 700 20px/40px system-ui, sans-serif;
  letter-spacing: -.03em;
  white-space: nowrap;
}
.price small { font: 500 12px/1 system-ui, sans-serif; color: var(--muted); }
.number, .picked {
  position: absolute;
  top: 9px;
  left: 9px;
  background: var(--page);
  color: var(--muted);
  font: 650 13px/21px system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  text-align: center;
  min-width: 32px;
  border-radius: 6px;
}
.picked {
  display: flex;
  align-items: center;
  gap: 5px;
  left: auto;
  right: 9px;
  padding: 0 6px;
  font-size: 12px;
}
.picked .icon { width: 13px; height: 13px; stroke-width: 2.5; }
.add, .selected .number, .picked { color: var(--accent); background: var(--tint); }
.add {
  position: absolute;
  right: var(--pad);
  bottom: 11px;
  border-radius: 50%;
  width: 40px;
  height: 40px;
}
.add::before { content: ""; position: absolute; inset: -3px; }
.add .icon { width: 23px; height: 23px; stroke-width: 2.4; }
.selected .add { color: white; background: var(--accent); }
.selected .add .icon { width: 17px; height: 17px; }
@media (hover: hover) {
  article:hover { border-color: var(--accent); }
  .add:hover { color: white; background: var(--accent-dark); }
}

.list .product {
  display: grid;
  grid-template-columns: min(29%, 136px) 1fr;
  grid-template-rows: auto auto auto;
  column-gap: 12px;
  align-items: center;
  align-content: center;
  padding: 12px 58px 12px 10px;
}
.list .photo {
  grid-area: 1 / 1 / span 3;
  width: 100%;
  margin: 0;
  height: 88px;
}
.list .photo img { height: 100%; object-fit: contain; }
.list .number { position: static; justify-self: start; }
.list .name { margin: 4px 0; }
.list .price { line-height: 1.4; font-size: 18px; }
.list .add { bottom: calc(50% - 20px); }
.list .selected .add { bottom: calc(50% - 33px); }
@media (max-width: 720px) {
  article { --pad: clamp(9px, 3vw, 14px); }
  .name { font-size: clamp(14px, 3.85vw, 17px); }
  .price { font-size: clamp(17px, 4.85vw, 21px); }
}
@media (max-width: 359px) {
  .name { font-size: 13px; }
  .price { font-size: 16px; }
}
</style>
