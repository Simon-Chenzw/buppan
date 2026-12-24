<script setup lang="ts">
import { computed } from 'vue'
import { sizeLabels, type SizeGuide } from '../catalog'
import { fitTable } from '../events/sizeReferences'
import Icon from './Icon.vue'

const props = defineProps<{ guide: SizeGuide }>()
const labels = computed(() => sizeLabels(props.guide))
const fit = computed(() => fitTable(props.guide))
const fitTitle = computed(() => fit.value.source ? '同类款' + fit.value.source.kind : '本款建议')

function revealGuide(event: Event) {
  const details = event.currentTarget as HTMLDetailsElement
  if (details.open) details.scrollIntoView({ block: 'start' })
}
</script>

<template>
  <details class="size-guide" @toggle="revealGuide">
    <summary>
      <strong>尺码参考</strong>
      <span>{{ labels.market }}</span>
      <small>{{ fit.rows.length ? '身高 / 体重' : '查看规格' }}</small>
      <Icon name="down" />
    </summary>
    <div class="guide-body">
      <div class="heading">
        <strong>{{ guide.measurements ? '本款尺寸（cm）' : '本款规格' }}</strong>
        <a :href="guide.url" target="_blank" rel="noopener noreferrer">官方资料 <Icon name="external" /></a>
      </div>
      <p>{{ labels.standard }}。{{ guide.note }}</p>
      <table v-if="guide.measurements" aria-label="本款成衣尺寸，单位厘米">
        <thead>
          <tr><th>尺码</th><th>衣长</th><th>平铺胸宽</th><th>肩宽</th><th>袖长</th></tr>
        </thead>
        <tbody>
          <tr v-for="row in guide.measurements" :key="row.size">
            <th scope="row">{{ row.size }}</th>
            <td>{{ row.length }}</td><td>{{ row.width }}</td><td>{{ row.shoulder }}</td><td>{{ row.sleeve }}</td>
          </tr>
        </tbody>
      </table>
      <template v-if="fit.rows.length">
        <div class="heading">
          <strong>{{ fitTitle }}</strong>
          <a v-if="fit.source" :href="fit.source.url" target="_blank" rel="noopener noreferrer">
            {{ fit.source.name }} <Icon name="external" />
          </a>
        </div>
        <table :aria-label="fitTitle + '身高和体重'">
          <thead>
            <tr><th>{{ fit.source ? '参考款尺码' : '尺码' }}</th><th>身高 cm</th><th>体重 kg</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in fit.rows" :key="row.size">
              <th scope="row">{{ row.size }}</th><td>{{ row.height }}</td><td>{{ row.weight }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="fit.source">身高体重来自同类款。{{ guide.measurements ? '建议对比常穿衣服的平铺尺寸。' : '购买前请核对本款尺寸。' }}</p>
      </template>
    </div>
  </details>
</template>

<style scoped>
.size-guide { border-bottom: 1px solid var(--line); font-size: 13px; }
summary, .heading { display: flex; align-items: center; gap: 8px; }
summary {
  min-height: 46px;
  list-style: none;
  cursor: pointer;
  color: var(--accent);
  touch-action: manipulation;
}
summary::-webkit-details-marker { display: none; }
summary:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
summary strong { font-size: 15px; }
summary span { padding: 2px 7px; background: var(--tint); border-radius: 6px; font-weight: 600; }
summary small { margin-left: auto; font-size: 13px; color: var(--muted); }
summary .icon { width: 16px; }
details[open] summary .icon { transform: rotate(180deg); }
.guide-body { padding-bottom: 12px; }
.heading { justify-content: space-between; flex-wrap: wrap; }
.heading strong { font-size: 14px; }
.heading a { min-height: 32px; gap: 4px; }
.heading .icon { width: 14px; height: 14px; }
p { color: #506480; }
p + .heading, table + .heading { margin-top: 8px; }
table {
  margin-top: 6px;
  width: 100%;
  text-align: center;
  border-spacing: 0;
  background: var(--page);
  border-radius: 10px;
  overflow: hidden;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
thead { font-size: 12px; color: #506480; background: var(--tint); }
th, td { padding: 5px 2px; }
tbody tr + tr > * { border-top: 1px solid var(--line); }
table + p { margin-top: 6px; }
@media (max-height: 620px) {
  .heading a { min-height: 28px; }
  th, td { padding-block: 3px; }
}
</style>
