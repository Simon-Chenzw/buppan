<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import type { Person } from '../useGroup'
import type { Plan } from '../usePlanner'
import Icon from './Icon.vue'
import Sheet from './Sheet.vue'

const props = defineProps<{ plan: Plan }>()
const emit = defineEmits<{ close: []; shop: []; import: [] }>()
const { people, current, currency, concert } = props.plan
const mode = ref<'list' | 'name' | 'remove'>('list')
const target = shallowRef<Person>()
const name = ref('')
const error = computed(() => props.plan.nameError(name.value, target.value?.id))

function edit(person?: Person) {
  target.value = person
  name.value = person?.name ?? ''
  mode.value = 'name'
}

function save() {
  if (error.value) return
  if (target.value) {
    props.plan.renamePerson(target.value.id, name.value)
    mode.value = 'list'
  } else if (props.plan.addPerson(name.value)) {
    emit('shop')
  }
}

function choose(id: string) {
  props.plan.selectPerson(id)
  emit('shop')
}
</script>

<template>
  <Sheet v-if="mode === 'list'" key="list" title="多人代购" @close="emit('close')">
    <p class="hint">{{ concert.location }}站 {{ concert.day }} · 选择成员后即可为对方选购。</p>
    <div class="roster">
      <div v-for="person in people" :key="person.id" class="member" :class="{ active: current.id === person.id }">
        <button class="choose" :aria-pressed="current.id === person.id" @click="choose(person.id)">
          <span class="avatar">{{ Array.from(person.name)[0] }}</span>
          <span class="identity">
            <bdi>{{ person.name }}</bdi>
            <small>{{ person.selection.count.value }} 件 · {{ currency.format(person.selection.total.value) }}</small>
          </span>
          <Icon v-if="current.id === person.id" name="check" />
        </button>
        <button v-if="person.id !== 'me'" class="edit-person" :aria-label="'管理' + person.name" @click="edit(person)">
          <Icon name="edit" />
        </button>
      </div>
    </div>
    <template #footer>
      <button class="cancel" @click="emit('import')">为他人导入</button>
      <button class="primary add-person" @click="edit()"><Icon name="plus" />添加成员</button>
    </template>
  </Sheet>

  <Sheet v-else-if="mode === 'name'" key="name" :title="target ? '管理成员' : '添加成员'" @close="mode = 'list'">
    <form id="member-form" @submit.prevent="save">
      <label for="member-name">本场称呼</label>
      <input id="member-name" v-model="name" placeholder="输入昵称或备注" autocomplete="off"
        maxlength="24" enterkeyhint="done" :aria-invalid="!!name && !!error" />
      <p v-if="name && error" role="alert">{{ error }}</p>
      <p v-else class="hint">仅用于本场清单，分享时默认隐藏。</p>
      <button v-if="target" type="button" class="remove-person" @click="mode = 'remove'">移除成员</button>
    </form>
    <template #footer>
      <button class="cancel" @click="mode = 'list'">取消</button>
      <button class="primary" form="member-form" type="submit" :disabled="!!error">{{ target ? '保存称呼' : '添加并选购' }}</button>
    </template>
  </Sheet>

  <Sheet v-else-if="target" key="remove" title="移除成员？" @close="mode = 'name'">
    <p class="clear-note">将移除<bdi>「{{ target.name }}」</bdi>和该成员本场的 {{ target.selection.count.value }} 件商品。其他清单不受影响。</p>
    <template #footer>
      <button class="cancel" @click="mode = 'name'">取消</button>
      <button class="primary danger" @click="plan.removePerson(target.id); mode = 'list'">确认移除</button>
    </template>
  </Sheet>
</template>

<style scoped>
.hint, small, [role=alert] { font-size: 13px; font-weight: 400; color: var(--muted); }
.roster { display: grid; gap: 8px; margin: 12px 0 18px; }
.member { display: flex; align-items: center; border: 1px solid var(--line); border-radius: 14px; }
.active { border-color: var(--accent); background: var(--page); }
.choose { flex: 1; text-align: left; justify-content: start; padding: 10px; min-width: 0; gap: 10px; }
.avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  color: var(--accent);
  background: var(--tint);
}
.active .avatar { background: var(--accent); color: #fff; }
.identity { display: grid; flex: 1; min-width: 0; }
bdi { overflow-wrap: anywhere; }
.choose .icon { color: var(--accent); stroke-width: 3; }
.edit-person { width: 44px; height: 44px; color: var(--muted); }
.edit-person .icon { width: 17px; }
form { padding: 4px 0 16px; }
input { margin: 7px 0; padding: 11px; border-radius: 12px; background: var(--page); border: 1px solid var(--line); }
input:focus { outline: 2px solid var(--accent); }
.remove-person, [role=alert] { color: #b83333; }
.remove-person { min-height: 44px; margin-top: 8px; }
.primary:disabled { background: #edf0f4; color: #647185; cursor: default; }
</style>
