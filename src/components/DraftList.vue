<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { Draft } from '../useGroup'
import type { Plan } from '../usePlanner'
import Sheet from './Sheet.vue'

const { plan } = defineProps<{ plan: Plan }>()
const emit = defineEmits<{ resume: [draft: Draft] }>()
const { pendingDrafts, friends, currency, draftError } = plan
const selected = shallowRef<Draft>()
const rows = computed(() => pendingDrafts.value.map(draft => ({
  draft, friend: friends.value.find(p => p.id === draft.id), conflict: plan.draftConflict(draft),
})))
const suggested = computed(() => selected.value && plan.suggestName(selected.value.name))

function recover() {
  const old = selected.value
  if (!old || !suggested.value) return
  const next = plan.createDraft(suggested.value)
  next.selection.restore(old.selection.snapshot.value)
  plan.discardDraft(old)
  selected.value = undefined
  emit('resume', next)
}
</script>

<template>
  <p v-if="draftError" role="alert">部分草稿已不符合本场商品或限购规则，无法恢复。已确认的清单不受影响。</p>
  <div v-for="{ draft, friend, conflict } in rows" :key="draft.id || 'new:' + draft.name" class="draft-row">
    <div>
      <strong><bdi>{{ draft.name }}</bdi>有一份未保存的{{ draft.id ? '补选' : '清单' }}</strong>
      <p>{{ draft.selection.count.value }} 件 · {{ currency.format(draft.selection.total.value) }}
        <span v-if="conflict">原清单已变化</span>
        <span v-else-if="friend">原单仍按 {{ currency.format(friend.selection.total.value) }} 计入</span>
        <span v-else>未计入代购</span>
      </p>
    </div>
    <button v-if="conflict" @click="selected = draft">处理草稿</button>
    <button v-else @click="emit('resume', draft)">{{ draft.id ? '继续补选' : '继续选购' }}</button>
  </div>
  <Sheet v-if="selected" title="原清单已发生变化" @close="selected = undefined">
    <p class="clear-note">「{{ selected.name }}」的草稿无法覆盖当前清单。<template v-if="selected.selection.count.value">可以新建「{{ suggested }}」继续选购，确认后才会加入代购。</template></p>
    <template #footer>
      <button class="cancel discard" @click="plan.discardDraft(selected); selected = undefined">放弃草稿</button>
      <button v-if="selected.selection.count.value" class="primary" @click="recover">另存为新朋友</button>
      <button v-else class="primary" @click="selected = undefined">返回</button>
    </template>
  </Sheet>
</template>

<style scoped>
.draft-row { display: flex; align-items: center; gap: 10px; justify-content: space-between; margin: 12px 0 0; padding: 10px 12px; border-radius: 13px; color: #09685b; background: #edf9f6; }
.draft-row strong { font-size: 15px; overflow-wrap: anywhere; }
.draft-row p { margin-top: 4px; font-size: 12px; color: #35675f; }
.draft-row p span { display: inline-block; }
.draft-row button { flex: none; min-height: 44px; padding: 0 10px; color: white; background: #007569; border-radius: 11px; font-size: 14px; }
.discard, [role=alert] { background: #fff1eb; color: #a6352d; }
[role=alert] { margin-top: 8px; padding: 8px; font-size: 14px; }
</style>
