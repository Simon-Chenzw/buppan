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

const props = defineProps<{ plans: Plan[]; input: string; unavailable: boolean; forGuest?: boolean }>()
const emit = defineEmits<{ close: []; imported: [plan: Plan] }>()
const text = ref(props.input)
const error = ref('')
const confirming = ref(false)
const targetId = ref('')
const guestName = ref('')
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
    // A sender name is a hint only. No list changes until the recipient confirms.
    const named = plan.people.value.find(p => p.id !== 'me' && p.name === name)
    // Two friends may order exactly the same goods under different names.
    const identical = plan.people.value.find(p =>
      (!props.forGuest || (!name && p.id !== 'me')) && sameList(p.selection.snapshot.value, quantities))
    targetId.value = named?.id ?? identical?.id ?? (props.forGuest ? '' : plan.current.value.id)
    guestName.value = name
    error.value = ''
    preview.value = { plan, name, selection }
  } catch (e) {
    error.value = e instanceof Error ? e.message : '无法读取清单，请检查链接。'
  }
}

if (text.value) parse()
const concert = computed(() => preview.value?.plan.concert)
const gift = computed(() => giftProgress(preview.value?.selection.total.value ?? 0, concert.value?.gift))
const target = computed(() => preview.value?.plan.people.value.find(p => p.id === targetId.value))
const targetLabel = computed(() => target.value?.id === 'me' ? '我的清单' : `「${target.value?.name}」的清单`)
const nameError = computed(() => targetId.value ? '' : preview.value?.plan.nameError(guestName.value))
const duplicate = computed(() => !!preview.value && !!target.value && sameList(
  target.value.selection.snapshot.value, preview.value.selection.snapshot.value,
))
const conflict = computed(() => !duplicate.value && !!target.value?.selection.count.value)
const title = computed(() => {
  if (!preview.value) return props.forGuest ? '为他人导入' : '导入清单'
  if (!confirming.value) return '清单预览'
  return preview.value.plan.people.value.length === 1 ? '替换本场清单？' : '替换这份清单？'
})
const action = computed(() => {
  if (!targetId.value) return '新增并导入'
  if (duplicate.value) return '查看清单'
  if (confirming.value) return '确认替换'
  return conflict.value ? '替换清单' : '导入清单'
})

function accept() {
  if (!preview.value || nameError.value) return
  if (conflict.value && !confirming.value) {
    confirming.value = true
    return
  }
  const { plan, selection } = preview.value
  if (!targetId.value) {
    if (!plan.addPerson(guestName.value.trim(), selection.snapshot.value)) {
      error.value = '无法添加成员，请检查称呼和清单。'
      return
    }
  } else {
    const person = target.value
    if (!person) return
    if (!duplicate.value) person.selection.restore(selection.snapshot.value)
    plan.selectPerson(person.id)
  }
  emit('imported', plan)
}
</script>

<template>
  <Sheet :title="title" @close="emit('close')">
    <div v-if="preview && concert" class="import-preview" :style="{ '--accent': concert.themeColor }">
      <p v-if="preview.name" class="sender">来自 <bdi>{{ preview.name }}</bdi></p>
      <h3>{{ concert.name }} · {{ concert.location }}站 {{ concert.day }}</h3>
      <div class="stats">
        <span>{{ concert.date.replaceAll('-', '.') }} · 共 {{ preview.selection.count.value }} 件</span>
        <strong>{{ preview.plan.currency.format(preview.selection.total.value) }}</strong>
      </div>
      <p v-if="gift?.earned" class="bonus"><Icon name="gift" />{{ gift.name }} × {{ gift.earned }}</p>
      <div v-if="!confirming" class="destination">
        <label for="import-target">导入到</label>
        <select id="import-target" v-model="targetId" @change="error = ''">
          <option v-for="person in preview.plan.people.value" :key="person.id" :value="person.id">
            {{ person.id === 'me' ? '我的清单' : person.name }}
          </option>
          <option value="">＋ 添加成员</option>
        </select>
        <template v-if="!targetId">
          <label for="import-guest-name">称呼</label>
          <input id="import-guest-name" v-model="guestName" maxlength="24" autocomplete="off"
            placeholder="填写成员称呼" @input="error = ''" />
          <p v-if="error || (guestName && nameError)" role="alert">{{ error || nameError }}</p>
        </template>
      </div>
      <p v-if="duplicate" class="message">与{{ targetLabel }}相同，无需重复导入。</p>
      <p v-else-if="conflict && target" class="message warning" role="alert">
        <b>{{ targetLabel }}</b>已有 {{ target.selection.count.value }} 件，合计 {{ preview.plan.currency.format(target.selection.total.value) }}。
        {{ confirming ? '仅替换此人的本场清单，其他清单不受影响。' : '导入会替换原清单，数量不会叠加。' }}
      </p>
      <p v-if="unavailable" class="message warning">本地存储不可用，导入结果仅在当前页面保留。</p>
      <template v-if="!confirming">
        <div v-for="line in preview.selection.lines.value" :key="line.variant.id" class="import-line">
          <ProductImage :product="line.product" :variant="line.variant" />
          <div>
            <b>{{ line.product.shortName ?? line.product.name }}</b>
            <p>{{ printedNumber(line.variant) ?? line.product.id.padStart(2, '0') }}
              {{ variantName(line.variant) || line.product.series }}</p>
          </div>
          <span>×{{ line.count }}<b>{{ preview.plan.currency.format(line.subtotal) }}</b></span>
        </div>
      </template>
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
      <button v-if="preview" class="primary" :class="{ danger: confirming }" :disabled="!!nameError" @click="accept">
        {{ action }}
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
.destination { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 6px 12px; margin-block: 10px; }
.destination label { font-size: 14px; font-weight: 600; }
.destination p { grid-column: 2; }
.message { padding: 10px; margin: 8px 0; border-radius: 10px; background: var(--page); color: var(--accent); overflow-wrap: anywhere; }
.warning { color: #82450b; background: #fff3d7; }
.import-line { border-top: 1px solid var(--line); font-size: 14px; padding: 9px 0; gap: 10px; }
.import-line img { flex: none; width: 54px; height: 50px; }
.import-line span { text-align: right; margin-left: auto; color: var(--muted); }
.import-line span b { display: block; color: #13294c; }
textarea, input, select {
  display: block;
  width: 100%;
  min-width: 0;
  min-height: 44px;
  padding: 10px;
  background: #f7f8fa;
  color: inherit;
  border: 1px solid #d2d8e0;
  border-radius: 12px;
  font: inherit;
  font-size: 16px;
}
textarea { margin: 8px 0; resize: vertical; overflow-wrap: anywhere; }
textarea:focus, input:focus, select:focus-visible { outline: 2px solid var(--accent); }
p[role=alert]:not(.warning) { color: #b83333; }
button:disabled { background: #edf0f4; color: #647185; cursor: default; }
</style>
