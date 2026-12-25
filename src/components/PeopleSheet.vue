<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Person } from '../useGroup'
import type { Plan } from '../usePlanner'
import Sheet from './Sheet.vue'

const props = defineProps<{ plan: Plan; friend: Person }>()
const emit = defineEmits<{ close: []; removed: [] }>()
const removing = ref(false)
const name = ref(props.friend.name)
const fallback = props.friend.name
const proposed = computed(() => name.value.trim() || fallback)
const error = computed(() => props.plan.nameError(proposed.value, props.friend.id)
  || (props.plan.hasNewDraft(proposed.value) ? '该称呼已有未提交的草稿。' : ''))

function save() {
  if (error.value) return
  props.plan.renamePerson(props.friend.id, proposed.value)
  emit('close')
}
</script>

<template>
  <Sheet v-if="removing" key="remove" title="移除代购清单？" @close="removing = false">
    <p class="clear-note">将移除<bdi>「{{ friend.name }}」</bdi>本场的 {{ friend.selection.count.value }} 件商品。<template v-if="plan.hasDraft(friend.id)">未保存的补选也会移除。</template>其他清单不受影响。</p>
    <template #footer>
      <button class="cancel" @click="removing = false">取消</button>
      <button class="primary danger" @click="plan.removePerson(friend.id); emit('removed')">确认移除</button>
    </template>
  </Sheet>
  <Sheet v-else key="name" title="管理代购清单" @close="emit('close')">
    <form id="member-form" @submit.prevent="save">
      <label for="member-name">朋友称呼</label>
      <input id="member-name" v-model="name" :placeholder="fallback" autocomplete="off" maxlength="24"
        enterkeyhint="done" :aria-invalid="!!error" />
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-else>修改本场称呼不影响朋友发来的链接。</p>
      <button type="button" class="remove-person" @click="removing = true">移除清单</button>
    </form>
    <template #footer>
      <button class="cancel" @click="emit('close')">取消</button>
      <button class="primary" form="member-form" type="submit" :disabled="!!error">保存称呼</button>
    </template>
  </Sheet>
</template>

<style scoped>
p { font-size: 13px; color: var(--muted); }
form { padding: 4px 0 16px; }
input { margin: 7px 0; padding: 11px; border-radius: 12px; background: var(--page); border: 1px solid var(--line); }
input:focus { outline: 2px solid var(--accent); }
.remove-person, [role=alert] { color: #b83333; }
.remove-person { min-height: 44px; margin-top: 8px; }
</style>
