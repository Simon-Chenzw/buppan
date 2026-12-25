<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { printedNumber, variantName } from '../catalog'
import { giftProgress } from '../checkout'
import type { Concert } from '../events'
import { friendTarget, importChanges, previewList, type ImportAction, type ImportPreview } from '../importList'
import { sameList } from '../share'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'
import ProductImage from './ProductImage.vue'
import Sheet from './Sheet.vue'

const props = defineProps<{ plans: Plan[]; current?: Concert; input: string | ImportPreview; unavailable: boolean }>()
const emit = defineEmits<{ close: []; imported: [plan: Plan, guestId: string, action: ImportAction] }>()
const text = ref(typeof props.input === 'string' ? props.input : '')
const error = ref('')
const step = ref<'paste' | 'guest' | 'update'>('paste')
const targetId = ref<string | null>('')
const guestName = ref('')
const fallbackName = ref('')
const proposedName = computed(() => guestName.value.trim() || fallbackName.value)
const preview = shallowRef<ImportPreview & { plan: Plan }>()

function parse() {
  try {
    const list = typeof props.input === 'string'
      ? previewList(text.value, props.plans.map(p => p.concert), props.current)
      : props.input
    const plan = props.plans.find(p => p.concert === list.concert)!
    fallbackName.value = plan.suggestName(list.source)
    targetId.value = friendTarget(plan.friends.value, list.source)
    // Do not silently create a second order when this name already has a draft.
    guestName.value = targetId.value === '' && plan.hasNewDraft(list.source) ? list.source : fallbackName.value
    error.value = ''
    preview.value = { ...list, plan }
    step.value = 'guest'
  } catch (e) {
    error.value = e instanceof Error ? e.message : '无法读取清单，请检查链接。'
  }
}

parse()
const concert = computed(() => preview.value?.concert)
const gift = computed(() => giftProgress(preview.value?.selection.total.value ?? 0, concert.value?.gift))
const friends = computed(() => preview.value?.plan.friends.value ?? [])
const friend = computed(() => friends.value.find(p => p.id === targetId.value))
const nameError = computed(() => {
  if (!preview.value || targetId.value !== '') return ''
  if (preview.value.plan.hasNewDraft(proposedName.value)) return '此称呼有未提交的草稿。请先处理草稿，或换个称呼另存。'
  return preview.value.plan.nameError(proposedName.value)
})
const blocked = computed(() => preview.value?.plan.newer.value)
const duplicate = computed(() => !!preview.value && !!friend.value && sameList(
  friend.value.selection.snapshot.value, preview.value.selection.snapshot.value,
))
const conflict = computed(() => !duplicate.value && !!friend.value && preview.value?.plan.hasDraft(friend.value.id))
const disabled = computed(() => blocked.value || conflict.value || !!nameError.value || targetId.value === null)
const confirming = computed(() => step.value === 'update')
const changes = computed(() => {
  if (!confirming.value || !preview.value || !friend.value) return []
  return importChanges(preview.value.plan.concert.products,
    friend.value.selection.snapshot.value, preview.value.selection.snapshot.value)
})
const title = computed(() => ({
  paste: '导入朋友清单',
  guest: '核对朋友的清单',
  update: '替换' + (friend.value?.name ?? '朋友') + '的清单？',
})[step.value])

function back() {
  error.value = ''
  if (step.value === 'update') step.value = 'guest'
  else emit('close')
}

function saveGuest() {
  if (!preview.value || disabled.value) return
  const { plan, selection, source } = preview.value
  const quantities = selection.snapshot.value
  if (targetId.value === '') {
    const added = plan.addPerson(proposedName.value, quantities, source)
    if (added) emit('imported', plan, added.id, 'added')
    else error.value = '无法添加朋友，请检查称呼和清单。'
    return
  }
  const person = friend.value
  if (!person) return
  if (duplicate.value) {
    emit('imported', plan, person.id, 'view')
    return
  }
  if (step.value !== 'update') {
    step.value = 'update'
    return
  }
  if (!plan.replacePerson(person.id, quantities, source)) {
    error.value = '更新失败，原清单未修改。'
    return
  }
  emit('imported', plan, person.id, 'updated')
}
</script>

<template>
  <Sheet :key="step" :title="title" @close="back">
    <div v-if="step !== 'paste' && preview && concert" class="import-preview" :style="{ '--accent': concert.themeColor }">
      <p class="sender">{{ preview.name ? '来自 ' : '未署名' }}<bdi>{{ preview.name }}</bdi></p>
      <h3>{{ concert.fullName }}</h3>
      <div class="stats">
        <span>{{ concert.dateLabel }} · 共 {{ preview.selection.count.value }} 件</span>
        <strong>{{ preview.plan.currency.format(preview.selection.total.value) }}</strong>
      </div>
      <p v-if="gift?.earned" class="bonus"><Icon name="gift" />{{ gift.name }} × {{ gift.earned }}</p>
      <p v-if="blocked" class="message warning">请先更新应用，再导入本场代购清单。</p>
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
            <label for="import-guest-name">本场称呼</label>
            <input id="import-guest-name" v-model="guestName" maxlength="24" autocomplete="off"
              :placeholder="fallbackName" :aria-invalid="!!nameError" @input="error = ''" />
            <p v-if="nameError" role="alert">{{ nameError }}</p>
          </template>
        </div>
        <div v-if="friend" class="message" :class="{ warning: conflict }">
          <template v-if="conflict"><bdi>{{ friend.name }}</bdi>还有未保存的补选，请先回代购清单处理草稿。</template>
          <template v-else-if="duplicate"><bdi>{{ friend.name }}</bdi>的清单与这份相同，无需重复导入。</template>
          <template v-else>
            {{ friend.name === preview.source || friend.source === preview.source ? '同名也可能是不同的人，' : '' }}请核对本机清单。<br />
            <span class="local"><bdi>{{ friend.name }}</bdi> · {{ friend.selection.count.value }} 件 · {{ preview.plan.currency.format(friend.selection.total.value) }}</span>
          </template>
          <button class="save-as-new" @click="targetId = ''; error = ''">另存为新朋友</button>
        </div>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>

      <p v-if="confirming && friend" class="message warning" role="alert">
        <b><bdi>{{ friend.name }}</bdi>　{{ preview.plan.currency.format(friend.selection.total.value) }} → {{ preview.plan.currency.format(preview.selection.total.value) }}</b>
        原单 {{ friend.selection.count.value }} 件，新单 {{ preview.selection.count.value }} 件。确认后会覆盖本机修改，数量不会叠加。
      </p>
      <div v-for="line in confirming ? changes : preview.selection.lines.value" :key="line.variant.id"
        class="import-line" :class="{ 'change-line': confirming }">
        <ProductImage :product="line.product" :variant="line.variant" />
        <div>
          <b>{{ line.product.shortName ?? line.product.name }}</b>
          <p>{{ printedNumber(line.variant) ?? line.product.id.padStart(2, '0') }}
            {{ variantName(line.variant) || line.product.series }}</p>
          <p v-if="line.variant.bonus && line.count">赠{{ line.variant.bonus }} × {{ line.count }}</p>
        </div>
        <span v-if="'delta' in line">{{ line.previous }} → {{ line.count }}
          <b :class="line.delta > 0 ? 'increase' : 'decrease'">{{ line.delta > 0 ? '+' : '' }}{{ line.delta }}</b>
        </span>
        <span v-else>×{{ line.count }}<b>{{ preview.plan.currency.format(line.subtotal) }}</b></span>
      </div>
    </div>
    <form v-else id="paste-list" @submit.prevent="parse">
      <label for="correct-link">粘贴清单链接{{ current ? '或本场 Token' : '' }}</label>
      <textarea id="correct-link" v-model="text" placeholder="https://…/event/…#list=…" rows="3"
        autocapitalize="off" autocomplete="off" spellcheck="false" @input="error = ''" />
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-else>跨场导入请粘贴完整链接。核对商品并确认后才会保存。</p>
    </form>
    <template #footer>
      <button class="cancel" @click="back">{{ confirming ? '返回' : '取消' }}</button>
      <button v-if="step === 'paste'" class="primary" type="submit" form="paste-list" :disabled="!text.trim()">核对清单</button>
      <button v-else-if="confirming" class="primary danger" :disabled="disabled" @click="saveGuest">确认替换</button>
      <button v-else class="primary" :disabled="disabled" @click="saveGuest">
        {{ duplicate ? '查看清单' : friend ? '核对更新' : '加入代购' }}
      </button>
    </template>
  </Sheet>
</template>

<style scoped>
form, .import-preview { padding-block: 4px 14px; }
p, .stats { color: var(--muted); font-size: 13px; }
.sender { overflow-wrap: anywhere; margin-bottom: 4px; }
h3 { font-size: 16px; overflow-wrap: anywhere; }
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
.warning b { display: block; }
.local { margin-right: 10px; }
.save-as-new { min-height: 44px; margin: -7px 0; color: var(--accent); }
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
