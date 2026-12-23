<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { printedNumber, variantName } from '../catalog'
import { giftProgress } from '../checkout'
import { decodeList, sameList } from '../share'
import type { Plan } from '../usePlanner'
import { useSelection } from '../useSelection'
import Icon from './Icon.vue'
import ProductImage from './ProductImage.vue'
import Sheet from './Sheet.vue'

const props = defineProps<{ plans: Plan[]; input: string; unavailable: boolean }>()
const emit = defineEmits<{ close: []; imported: [plan: Plan] }>()
const text = ref(props.input)
const error = ref('')
const confirming = ref(false)
const preview = shallowRef<{
  plan: Plan
  name: string
  selection: ReturnType<typeof useSelection>
}>()

function parse() {
  try {
    const { concert, name, quantities } = decodeList(text.value, props.plans.map(p => p.concert))
    const plan = props.plans.find(p => p.concert === concert)!
    if (plan.newer.value) throw new Error('本场清单需要更新版本才能读取，暂时无法导入。')
    const selection = useSelection(concert.products)
    if (!selection.restore(quantities)) throw new Error('清单中的数量或规格不符合本场限购规则，无法导入。')
    preview.value = { plan, name, selection }
  } catch (e) {
    error.value = e instanceof Error ? e.message : '无法读取清单，请检查链接。'
  }
}

if (text.value) parse()
const concert = computed(() => preview.value?.plan.concert)
const gift = computed(() => giftProgress(preview.value?.selection.total.value ?? 0, concert.value?.gift))
const duplicate = computed(() => !!preview.value && sameList(
  preview.value.plan.selection.value.snapshot.value, preview.value.selection.snapshot.value,
))
const conflict = computed(() => !duplicate.value && !!preview.value?.plan.selection.value.count.value)

function accept() {
  if (!preview.value) return
  if (conflict.value && !confirming.value) {
    confirming.value = true
    return
  }
  const { plan, selection } = preview.value
  if (!duplicate.value) plan.selection.value.restore(selection.snapshot.value)
  emit('imported', plan)
}
</script>

<template>
  <Sheet :title="confirming ? '替换本场清单？' : preview ? '清单预览' : '导入清单'" @close="emit('close')">
    <div v-if="preview && concert" class="import-preview" :style="{ '--accent': concert.themeColor }">
      <p v-if="preview.name" class="sender">来自 <bdi>{{ preview.name }}</bdi></p>
      <h3>{{ concert.name }} · {{ concert.location }}站 {{ concert.day }}</h3>
      <div class="stats">
        <span>{{ concert.date.replaceAll('-', '.') }} · 共 {{ preview.selection.count.value }} 件</span>
        <strong>{{ preview.plan.currency.format(preview.selection.total.value) }}</strong>
      </div>
      <p v-if="gift?.earned" class="bonus"><Icon name="gift" />{{ gift.name }} × {{ gift.earned }}</p>
      <p v-if="duplicate" class="message">与本场已有清单相同，无需重复导入。</p>
      <p v-else-if="conflict" class="message warning">
        本场已有 {{ preview.plan.selection.value.count.value }} 件，合计 {{ preview.plan.currency.format(preview.plan.selection.value.total.value) }}。
        {{ confirming ? '原清单将被替换，其他场次不受影响。' : '导入会替换本场清单，数量不会叠加。' }}
      </p>
      <p v-if="unavailable" class="message warning">本地存储不可用，导入结果仅在当前页面保留。</p>
      <div v-for="line in preview.selection.lines.value" :key="line.variant.id" class="import-line">
        <ProductImage :product="line.product" :variant="line.variant" />
        <div>
          <b>{{ line.product.shortName ?? line.product.name }}</b>
          <p>{{ printedNumber(line.variant) ?? line.product.id.padStart(2, '0') }}
            {{ variantName(line.variant) || line.product.series }}</p>
        </div>
        <span>×{{ line.count }}<b>{{ preview.plan.currency.format(line.subtotal) }}</b></span>
      </div>
    </div>
    <form v-else id="paste-list" @submit.prevent="parse">
      <label for="list-link">粘贴清单链接或分享码</label>
      <textarea id="list-link" v-model="text" placeholder="https://…/#list=…" rows="3"
        autocapitalize="off" autocomplete="off" spellcheck="false" @input="error = ''" />
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-else>预览并确认后才会修改本地清单。</p>
    </form>
    <template #footer>
      <button class="cancel" @click="emit('close')">取消</button>
      <button v-if="preview" class="primary" :class="{ danger: confirming }" @click="accept">
        {{ duplicate ? '查看本场清单' : confirming ? '确认替换' : conflict ? '替换本场清单' : '导入清单' }}
      </button>
      <button v-else class="primary" type="submit" form="paste-list" :disabled="!text.trim()">预览清单</button>
    </template>
  </Sheet>
</template>

<style scoped>
form, .import-preview { padding-block: 4px 14px; }
p, .stats { color: var(--muted); font-size: 13px; }
.sender { overflow-wrap: anywhere; margin-bottom: 4px; }
h3 { font-size: 16px; }
.stats, .bonus, .import-line { display: flex; align-items: center; gap: 6px; }
.stats { justify-content: space-between; flex-wrap: wrap; margin: 4px 0 8px; }
.stats strong { font: 700 20px system-ui, sans-serif; color: var(--accent); }
.bonus { color: var(--accent); font-weight: 600; margin-bottom: 10px; }
.bonus .icon { width: 16px; }
.message { padding: 10px; margin: 8px 0; border-radius: 10px; background: var(--page); color: var(--accent); }
.warning { color: #82450b; background: #fff3d7; }
.import-line { border-top: 1px solid var(--line); font-size: 14px; padding: 9px 0; gap: 10px; }
.import-line img { flex: none; width: 54px; height: 50px; }
.import-line span { text-align: right; margin-left: auto; color: var(--muted); }
.import-line span b { display: block; color: #13294c; }
textarea {
  display: block;
  resize: vertical;
  width: 100%;
  margin: 8px 0;
  padding: 10px;
  background: #f7f8fa;
  color: inherit;
  border: 1px solid #d2d8e0;
  border-radius: 12px;
  font: inherit;
  font-size: 16px;
  overflow-wrap: anywhere;
}
textarea:focus { outline: 2px solid var(--accent); }
p[role=alert] { color: #b83333; }
button:disabled { background: #edf0f4; color: #647185; cursor: default; }
</style>
