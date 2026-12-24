<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'
import Icon from './Icon.vue'

defineProps<{ title: string; code?: string; cart?: boolean; busy?: boolean }>()
defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const heading = useId()
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" :aria-labelledby="heading" @close="$emit('close')"
    @cancel="busy && $event.preventDefault()" @click.self="!busy && dialog?.close()">
    <div class="sheet" :class="{ cart }">
      <header>
        <h2 :id="heading" tabindex="-1" autofocus>{{ title }}<span v-if="code" class="code">{{ code }}</span></h2>
        <div v-if="$slots.actions" class="actions"><slot name="actions" /></div>
        <button type="button" aria-label="关闭" :disabled="busy" @click="dialog?.close()"><Icon name="close" /></button>
      </header>
      <div class="sheet-content">
        <slot />
      </div>
      <footer v-if="$slots.footer"><slot name="footer" :close="() => dialog?.close()" /></footer>
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  --gutter: clamp(16px, 5.1vw, 20px);
  padding: 0;
  width: min(540px, 100% - 2 * var(--safe-side));
  max-width: 100vw;
  max-height: 100dvh;
  border: 0;
  border-radius: 22px;
  background: white;
  color: inherit;
  box-shadow: 0 16px 80px #0c234535;
}
dialog::backdrop { background: #0719328c; }
.sheet { display: flex; flex-direction: column; max-height: min(88dvh, 840px); }
header, footer {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  padding: 16px var(--gutter);
  gap: 12px;
}
header { padding-block: 14px 10px; }
.actions { display: flex; flex: none; gap: 8px; margin-left: auto; }
.cart h2 { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
header button {
  flex: none;
  width: 44px;
  height: 44px;
  margin: -6px;
  border-radius: 50%;
  color: #506889;
  background: radial-gradient(circle, #eff4fb 16px, transparent 16.5px);
}
header button:hover { color: var(--accent); }
header .icon { width: 18px; height: 18px; }
h2:focus { outline: none; }
h2 {
  margin: 0;
  font-size: clamp(18px, 5.4vw, 21px);
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.code {
  display: inline-block;
  margin-left: 16px;
  padding: 0 9px;
  vertical-align: 2px;
  border-radius: 7px;
  font: 650 14px/23px system-ui, sans-serif;
  color: var(--accent);
  background: var(--tint);
}
.sheet-content { overflow-y: auto; overscroll-behavior: contain; padding-inline: var(--gutter); }
.cart .sheet-content { flex: 1 1 auto; background: var(--page); }
footer { border-top: 1px solid var(--line); }
@media (max-width: 640px) {
  dialog { margin: auto auto 0; border-radius: 24px 24px 0 0; }
  .sheet { max-height: 92dvh; padding-bottom: env(safe-area-inset-bottom); }
  .sheet::before {
    content: '';
    flex: none;
    width: 44px;
    height: 5px;
    margin: 10px auto 0;
    background: #d9e2ed;
    border-radius: 3px;
  }
  header { padding-block: 12px 10px; }
}
@media (max-height: 560px) {
  header, footer { padding-block: 8px; }
  .sheet::before { display: none; }
}
</style>
