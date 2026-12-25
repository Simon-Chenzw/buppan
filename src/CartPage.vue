<script setup lang="ts">
import type { Product, Variant } from './catalog'
import type { Exchange } from './useExchange'
import type { Person } from './useGroup'
import type { Plan } from './usePlanner'
import Icon from './components/Icon.vue'
import OrderItems from './components/OrderItems.vue'
import OrderTotal from './components/OrderTotal.vue'

const props = defineProps<{ plan: Plan; draft?: Person; exchange: Exchange }>()
defineEmits<{
  continue: []
  finish: []
  share: []
  clear: []
  details: [product: Product, variant: Variant]
}>()

const person = props.draft ?? props.plan.me
const { count, lines, total } = person.selection
</script>

<template>
  <main class="cart-page">
    <header>
      <div class="cart-nav">
        <button class="continue-shopping" @click="$emit('continue')"><Icon name="next" />继续选购</button>
        <h1>购物车</h1>
        <button v-if="!draft && count" class="share-button" aria-label="分享我的清单" @click="$emit('share')">
          <Icon name="share" />分享
        </button>
      </div>
    </header>
    <div class="cart-body">
      <div class="cart-context">
        <strong>{{ plan.concert.fullName }}</strong>
        <bdi v-if="draft">{{ person.name }}</bdi>
        <span v-if="draft">未保存</span>
        <span v-else>{{ lines.length }} 款 · {{ count }} 件</span>
        <button v-if="!draft && count" class="clear-button" aria-haspopup="dialog" @click="$emit('clear')">清空</button>
      </div>
      <OrderItems :plan="plan" :person="person" @details="(product, variant) => $emit('details', product, variant)">
        <template #empty>
          <div class="empty">
            <Icon name="bag" />
            <h2>购物车是空的</h2>
            <button @click="$emit('continue')">去商城选购</button>
          </div>
        </template>
      </OrderItems>
    </div>
    <footer class="list-footer">
      <OrderTotal :plan="plan" :exchange="exchange" :count="count" :total="total">
        <button v-if="draft" class="primary finish-draft" :disabled="!draft.id && !count" @click="$emit('finish')">
          <Icon name="check" />保存并返回
        </button>
        <button v-else class="primary finish-shopping" @click="$emit('finish')">
          <Icon :name="count ? 'check' : 'list'" />{{ count ? '完成选购' : '返回清单' }}
        </button>
      </OrderTotal>
    </footer>
  </main>
</template>

<style scoped>
.cart-page { display: flex; flex-direction: column; flex: 1; }
header {
  position: sticky;
  z-index: 2;
  top: 0;
  padding-top: env(safe-area-inset-top);
  background: white;
  border-bottom: 1px solid var(--line);
}
.cart-nav, .cart-body { width: var(--list-width); margin-inline: auto; }
.cart-nav {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  min-height: 54px;
}
.cart-nav button { min-height: 44px; font-size: 14px; gap: 4px; color: var(--accent); }
.cart-nav .icon { width: 17px; }
.continue-shopping { justify-self: start; }
.continue-shopping .icon { transform: rotate(180deg); }
.share-button { justify-self: end; }
h1 { font-size: 18px; }
.cart-body { flex: 1; padding-bottom: 14px; }
.cart-context { min-height: 48px; display: flex; align-items: center; gap: 10px; }
.cart-context strong { min-width: 0; overflow-wrap: anywhere; }
.cart-context bdi { flex: 0 0 auto; max-width: 32%; text-overflow: ellipsis; overflow: hidden; white-space: nowrap; }
.cart-context span { font-size: 13px; color: var(--muted); margin-left: auto; flex: none; }
.clear-button { flex: none; min-height: 44px; min-width: 44px; color: var(--muted); font-size: 14px; }
.cart-context + :deep(.line) { margin-top: 0; }
</style>
