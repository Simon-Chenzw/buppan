<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { printedNumber, variantName } from '../catalog'
import { giftProgress } from '../checkout'
import { cleanName } from '../identity'
import { anonymousName, friendTarget, importChanges } from '../importList'
import { decodeList, sameList } from '../share'
import type { Plan } from '../usePlanner'
import { useSelection } from '../useSelection'
import Icon from './Icon.vue'
import ProductImage from './ProductImage.vue'
import Sheet from './Sheet.vue'

const props = defineProps<{ plans: Plan[]; input: string; unavailable: boolean; forGuest?: boolean }>()
const emit = defineEmits<{ close: []; imported: [plan: Plan, guestId?: string] }>()
const text = ref(props.input)
const error = ref('')
const step = ref<'paste' | 'preview' | 'guest' | 'mine' | 'update'>('paste')
const targetId = ref<string | null>('')
const guestName = ref('')
const fallbackName = ref('')
const proposedName = computed(() => guestName.value.trim() || fallbackName.value)
const preview = shallowRef<{
  plan: Plan
  name: string
  source: string
  selection: ReturnType<typeof useSelection>
}>()

function parse() {
  try {
    const decoded = decodeList(text.value, props.plans.map(p => p.concert))
    const { concert, quantities } = decoded
    const plan = props.plans.find(p => p.concert === concert)!
    const selection = useSelection(concert.products)
    if (!selection.restore(quantities)) throw new Error('清单中的数量或规格不符合本场限购规则，无法导入。')
    const name = cleanName(decoded.name)
    const source = name || anonymousName(concert.id, quantities)
    fallbackName.value = plan.suggestName(source)
    guestName.value = fallbackName.value
    targetId.value = friendTarget(plan.friends.value, source, quantities)
    error.value = ''
    preview.value = { plan, name, source, selection }
    step.value = props.forGuest ? 'guest' : 'preview'
  } catch (e) {
    error.value = e instanceof Error ? e.message : '无法读取清单，请检查链接。'
  }
}

if (text.value) parse()
const concert = computed(() => preview.value?.plan.concert)
const gift = computed(() => giftProgress(preview.value?.selection.total.value ?? 0, concert.value?.gift))
const friends = computed(() => preview.value?.plan.friends.value ?? [])
const friend = computed(() => friends.value.find(p => p.id === targetId.value))
const target = computed(() => step.value === 'mine' ? preview.value?.plan.me : friend.value)
const nameError = computed(() => targetId.value === '' ? preview.value?.plan.nameError(proposedName.value) : '')
const blocked = computed(() => preview.value?.plan.newer.value)
const duplicate = computed(() => !!preview.value && !!friend.value && sameList(
  friend.value.selection.snapshot.value, preview.value.selection.snapshot.value,
))
const confirming = computed(() => step.value === 'mine' || step.value === 'update')
const changes = computed(() => {
  if (!confirming.value || !preview.value || !target.value) return []
  return importChanges(preview.value.plan.concert.products,
    target.value.selection.snapshot.value, preview.value.selection.snapshot.value)
})
const title = computed(() => ({
  paste: props.forGuest ? '导入朋友的清单' : '导入清单',
  preview: '清单预览',
  guest: '帮 TA 代购',
  mine: '替换我的清单？',
  update: '更新代购清单？',
})[step.value])

function back() {
  error.value = ''
  if (step.value === 'update') step.value = 'guest'
  else if (step.value === 'mine' || (step.value === 'guest' && !props.forGuest)) step.value = 'preview'
  else if (step.value !== 'paste' && !props.input) step.value = 'paste'
  else emit('close')
}

function saveMine() {
  if (!preview.value || blocked.value) return
  const { plan, selection } = preview.value
  const mine = plan.me.selection
  if (!sameList(mine.snapshot.value, selection.snapshot.value)) {
    if (mine.count.value && step.value !== 'mine') {
      step.value = 'mine'
      return
    }
    mine.restore(selection.snapshot.value)
  }
  emit('imported', plan)
}

function saveGuest() {
  if (!preview.value || blocked.value || targetId.value === null || nameError.value) return
  const { plan, selection, source } = preview.value
  const quantities = selection.snapshot.value
  if (targetId.value === '') {
    const added = plan.addPerson(proposedName.value, quantities, source)
    if (added) emit('imported', plan, added.id)
    else error.value = '无法添加朋友，请检查称呼和清单。'
    return
  }
  const person = friend.value
  if (!person) return
  if (!duplicate.value) {
    if (step.value !== 'update') {
      step.value = 'update'
      return
    }
    if (!plan.replacePerson(person.id, quantities, source)) {
      error.value = '更新失败，原清单未修改。'
      return
    }
  }
  emit('imported', plan, person.id)
}
</script>

<template>
  <Sheet :key="step" :title="title" @close="back">
    <div v-if="step !== 'paste' && preview && concert" class="import-preview" :style="{ '--accent': concert.themeColor }">
      <p class="sender">{{ preview.name ? '来自 ' : '未署名' }}<bdi>{{ preview.name }}</bdi></p>
      <h3>{{ concert.name }} · {{ concert.location }}站 {{ concert.day }}</h3>
      <div class="stats">
        <span>{{ concert.date.replaceAll('-', '.') }} · 共 {{ preview.selection.count.value }} 件</span>
        <strong>{{ preview.plan.currency.format(preview.selection.total.value) }}</strong>
      </div>
      <p v-if="gift?.earned" class="bonus"><Icon name="gift" />{{ gift.name }} × {{ gift.earned }}</p>
      <p v-if="blocked" class="message warning">本场清单需要更新版本才能读取，暂时只能预览。</p>
      <p v-else-if="unavailable" class="message warning">本地存储不可用，导入结果仅在当前页面保留。</p>

      <template v-if="step === 'guest'">
        <div class="destination">
          <template v-if="friends.length">
            <label for="import-target">代购对象</label>
            <select id="import-target" v-model="targetId" @change="error = ''">
              <option v-if="targetId === null" :value="null" disabled>有多位同名朋友，请选择</option>
              <option value="">＋ 新朋友</option>
              <option v-for="person in friends" :key="person.id" :value="person.id">{{ person.name }}</option>
            </select>
          </template>
          <template v-if="targetId === ''">
            <label for="import-guest-name">用户名</label>
            <input id="import-guest-name" v-model="guestName" maxlength="24" autocomplete="off"
              :placeholder="fallbackName" :aria-invalid="!!nameError" @input="error = ''" />
            <p v-if="nameError" role="alert">{{ nameError }}</p>
          </template>
        </div>
        <div v-if="friend" class="message">
          <bdi>{{ friend.name }}</bdi>{{ duplicate ? ' 的清单与这份相同，无需重复导入。' : ' 已有清单，请核对更新。' }}
          <button class="save-as-new" @click="targetId = ''; error = ''">另存为新朋友</button>
        </div>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>

      <p v-if="confirming && target" class="message warning" role="alert">
        <b v-if="step === 'mine'">我的清单</b>
        <b v-else>「<bdi>{{ target.name }}</bdi>」的代购清单</b>
        原有 {{ target.selection.count.value }} 件，合计 {{ preview.plan.currency.format(target.selection.total.value) }}。
        新清单会覆盖本地修改，数量不会叠加。
      </p>
      <div v-for="line in confirming ? changes : preview.selection.lines.value" :key="line.variant.id"
        class="import-line" :class="{ 'change-line': confirming }">
        <ProductImage :product="line.product" :variant="line.variant" />
        <div>
          <b>{{ line.product.shortName ?? line.product.name }}</b>
          <p>{{ printedNumber(line.variant) ?? line.product.id.padStart(2, '0') }}
            {{ variantName(line.variant) || line.product.series }}</p>
        </div>
        <span v-if="'delta' in line">{{ line.previous }} → {{ line.count }}
          <b :class="line.delta > 0 ? 'increase' : 'decrease'">{{ line.delta > 0 ? '+' : '' }}{{ line.delta }}</b>
        </span>
        <span v-else>×{{ line.count }}<b>{{ preview.plan.currency.format(line.subtotal) }}</b></span>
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
      <template v-if="step === 'preview'">
        <button class="primary save-mine" :disabled="blocked" @click="saveMine">存到我的清单</button>
        <button class="save-guest" :disabled="blocked" @click="step = 'guest'">帮 TA 代购</button>
      </template>
      <template v-else>
        <button class="cancel" @click="back">{{ step === 'paste' ? '取消' : '返回' }}</button>
        <button v-if="step === 'paste'" class="primary" type="submit" form="paste-list" :disabled="!text.trim()">预览清单</button>
        <button v-else-if="confirming" class="primary danger" :disabled="blocked" @click="step === 'mine' ? saveMine() : saveGuest()">
          {{ step === 'mine' ? '确认替换' : '确认更新' }}
        </button>
        <button v-else class="primary" :disabled="blocked || !!nameError || targetId === null" @click="saveGuest">
          {{ duplicate ? '查看清单' : friend ? '核对更新' : '确认代购' }}
        </button>
      </template>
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
.message { padding: 10px; margin: 8px 0; border-radius: 10px; background: var(--page); font-size: 14px; overflow-wrap: anywhere; }
.warning { color: #82450b; background: #fff3d7; }
.save-as-new { min-height: 44px; margin: -7px 0; color: var(--accent); }
.save-guest { flex: 1; min-height: 50px; border-radius: 14px; background: var(--tint); color: var(--accent); }
.import-line { border-top: 1px solid var(--line); font-size: 14px; padding: 9px 0; gap: 10px; }
.import-line img { flex: none; width: 54px; height: 50px; }
.import-line span { flex: none; text-align: right; margin-left: auto; color: var(--muted); }
.import-line span b { display: block; color: #13294c; }
.import-line .increase { color: var(--accent); }
.import-line .decrease { color: #b83333; }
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
