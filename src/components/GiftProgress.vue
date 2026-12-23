<script setup lang="ts">
import { computed } from 'vue'
import { giftProgress } from '../checkout'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'

const props = defineProps<{ plan: Plan; total: number; purchasing?: boolean; compact?: boolean }>()
const { concert, currency } = props.plan
const gift = computed(() => giftProgress(props.total, concert.gift))
</script>

<template>
  <section v-if="gift" class="gift" :class="{ compact }" aria-label="满赠进度">
    <div aria-live="polite">
      <strong><Icon name="gift" />{{ purchasing ? '预计' : '' }}{{ gift.name }}<template v-if="total"> × {{ gift.earned }}</template></strong>
      <span v-if="total">再选 <b>{{ currency.format(gift.remaining) }}</b> {{ gift.earned ? '多' : '得' }} 1 {{ gift.unit }}</span>
      <span v-else>每满 <b>{{ currency.format(gift.threshold) }}</b> 赠 1 {{ gift.unit }}</span>
    </div>
    <progress v-if="total" :max="gift.threshold" :value="gift.progress" :aria-label="'下一' + gift.unit + gift.name"
      :aria-valuetext="'还差' + currency.format(gift.remaining)" />
    <p v-if="!compact">单笔每满 {{ currency.format(gift.threshold) }} 赠 1 {{ gift.unit }}，{{ gift.note }}</p>
  </section>
</template>

<style scoped>
.gift.compact { border: 0; border-radius: 0; padding: 0 0 7px; }
.gift.compact:only-child { padding-bottom: 0; }
.compact strong { font-size: 13px; }
.compact .icon { width: 16px; height: 16px; }
.compact progress { margin: 5px 0 0; height: 4px; }
</style>
