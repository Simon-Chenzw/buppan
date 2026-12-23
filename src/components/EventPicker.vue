<script setup lang="ts">
import type { Plan } from '../usePlanner'
import Sheet from './Sheet.vue'
import Icon from './Icon.vue'

defineProps<{ plans: Plan[]; active: Plan }>()
defineEmits<{ choose: [plan: Plan]; close: [] }>()
</script>

<template>
  <Sheet title="切换演出" @close="$emit('close')">
    <p>每场演出有独立的购物清单。</p>
    <div class="choices">
      <button v-for="item in plans" :key="item.concert.id" class="event-choice"
        :aria-pressed="item === active" :style="{ '--color': item.concert.themeColor }"
        @click="$emit('choose', item)">
        <time :datetime="item.concert.date">
          {{ item.concert.date.slice(0, 4) }}
          <b>{{ item.concert.date.slice(5).replace('-', '.') }}</b>
        </time>
        <span class="event-name">
          <span>{{ item.concert.name }}</span>
          <strong>{{ item.concert.location }}站 {{ item.concert.day }}</strong>
          <span v-if="item.newer.value">需要更新才能读取</span>
          <span v-else-if="item.me.selection.count.value" class="amount">
            我的清单 {{ item.me.selection.count.value }} 件 · {{ item.currency.format(item.me.selection.total.value) }}
          </span>
          <span v-else>{{ item.concert.venue }}</span>
          <span v-if="item.friends.value.length">代购 {{ item.friends.value.length }} 份</span>
        </span>
        <span v-if="item === active" class="current"><Icon name="check" /></span>
      </button>
    </div>
  </Sheet>
</template>

<style scoped>
p { color: var(--muted); font-size: 14px; }
.choices { display: grid; gap: 10px; padding-block: 16px 22px; }
.event-choice {
  padding: 12px;
  gap: 14px;
  border-radius: 16px;
  border: 1px solid var(--line);
  text-align: left;
  justify-content: start;
}
.event-choice[aria-pressed=true] { background: var(--tint); border-color: var(--color); }
time {
  display: grid;
  align-content: center;
  background: var(--color);
  border-radius: 12px;
  width: 66px;
  height: 68px;
  font: 600 13px/1.45 system-ui, sans-serif;
  color: white;
  text-align: center;
  flex: none;
}
time b { font-size: 19px; }
.event-name { display: grid; gap: 1px; font-size: 13px; color: var(--muted); font-weight: 500; }
strong { font-size: 17px; color: #13294c; }
.amount { color: var(--color); font-weight: 650; }
.current {
  margin-left: auto;
  display: grid;
  place-items: center;
  border-radius: 50%;
  width: 24px;
  height: 24px;
  color: white;
  background: var(--color);
  flex: none;
}
.icon { width: 16px; stroke-width: 3; }
@media (max-width: 359px) {
  .event-choice { gap: 9px; padding: 9px; }
  .event-name { font-size: 12px; }
  time { width: 60px; }
}
</style>
