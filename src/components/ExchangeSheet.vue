<script setup lang="ts">
import { currencies } from '../checkout'
import type { Exchange } from '../useExchange'
import Icon from './Icon.vue'
import Sheet from './Sheet.vue'

const props = defineProps<{ exchange: Exchange; amount: string }>()
const { base, detected, choice, target, pair, manual, input, quote, loading, failed, rate,
  converted, refresh, close } = props.exchange
const names = new Intl.DisplayNames('zh-CN', { type: 'currency' })

function editRate() {
  if (!input.value && quote.value) input.value = String(quote.value.rate)
  manual.value = true
}
</script>

<template>
  <Sheet title="汇率设置" @close="close(false)">
    <form id="exchange" @submit.prevent="close(true)">
      <label for="local-currency">本地货币</label>
      <select id="local-currency" v-model="choice">
        <option value="auto">跟随浏览器 · {{ detected ? detected + ' ' + names.of(detected) : '使用原币' }}</option>
        <option value="off">仅显示原币</option>
        <option v-for="code in currencies" :key="code" :value="code">{{ code }} · {{ names.of(code) }}</option>
      </select>
      <template v-if="pair">
        <div class="modes">
          <button type="button" :aria-pressed="!manual" @click="manual = false">自动获取</button>
          <button type="button" :aria-pressed="manual" @click="editRate">手动输入</button>
        </div>
        <div v-if="manual" class="rate">
          <label for="manual-rate">1 {{ base }} =</label>
          <input id="manual-rate" v-model="input" inputmode="decimal" autocomplete="off"
            placeholder="输入汇率" :aria-invalid="!!input && !rate" />
          <b>{{ target }}</b>
        </div>
        <div v-else class="rate">
          <b v-if="quote">1 {{ base }} = {{ quote.rate }} {{ target }}</b>
          <span v-else>{{ loading ? '正在获取汇率…' : '暂无参考汇率' }}</span>
          <button type="button" :disabled="loading" @click="refresh">{{ loading ? '更新中' : '刷新' }}</button>
        </div>
        <div class="source" role="status">
          <template v-if="manual">
            <span v-if="input && !rate" class="error">请输入大于 0 的汇率，最多 6 位整数和 8 位小数。</span>
            <template v-else>手动汇率仅用于 {{ base }} 兑 {{ target }}，不会自动更新。</template>
          </template>
          <template v-else>
            <span v-if="failed && !quote" class="error">获取失败，请重试或手动输入。</span>
            <span v-else-if="failed">使用本地缓存 · </span>
            <a href="https://frankfurter.dev/" target="_blank" rel="noopener noreferrer">Frankfurter <Icon name="external" /></a>
            <span v-if="quote"> · {{ quote.date }}</span>
          </template>
        </div>
      </template>
      <p class="preview">
        <b>{{ amount }}</b>
        <span v-if="converted">≈ {{ converted }}</span>
      </p>
      <p class="hint">现场按 {{ base }} 结算，换算金额仅供参考。</p>
    </form>
    <template #footer>
      <button class="cancel" @click="close(false)">取消</button>
      <button class="primary" type="submit" form="exchange" :disabled="!!pair && manual && !rate">
        <Icon name="check" />保存
      </button>
    </template>
  </Sheet>
</template>

<style scoped>
form { padding: 4px 0 16px; }
label { font-weight: 600; }
input, select {
  background: var(--page);
  border: 1px solid var(--line);
  border-radius: 12px;
  font: inherit;
  font-size: 16px;
  color: inherit;
  padding: 10px;
  min-width: 0;
}
select { display: block; width: 100%; margin: 8px 0 16px; height: 48px; }
input:focus, select:focus-visible { outline: 2px solid var(--accent); }
.modes { display: flex; border-radius: 12px; background: var(--page); padding: 4px; }
.modes button { flex: 1; height: 38px; border-radius: 9px; color: var(--muted); }
.modes [aria-pressed=true] { background: white; color: var(--accent); box-shadow: 0 1px 4px #03285918; }
.rate, .preview { display: flex; align-items: center; gap: 10px; font-variant-numeric: tabular-nums; }
.rate { min-height: 50px; margin-top: 10px; white-space: nowrap; }
.rate button { margin-left: auto; color: var(--accent); min-height: 44px; }
.rate input { flex: 1; }
.source, .hint { font-size: 13px; color: var(--muted); }
.source a { gap: 3px; font-weight: 500; }
.source .icon { width: 13px; height: 13px; }
.error { color: #b83333; margin-right: 6px; }
.preview { border-top: 1px solid var(--line); margin: 12px 0 4px; padding-top: 12px; flex-wrap: wrap; gap: 2px 12px; }
.preview b { font-size: 20px; }
.preview span { font-size: 16px; color: var(--accent); font-weight: 650; }
button:disabled { opacity: .5; cursor: default; }
</style>
