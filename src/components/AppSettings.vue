<script setup lang="ts">
import { ref } from 'vue'
import { install, pwa } from '../pwa'
import Icon from './Icon.vue'

const help = ref(false)
const apple = /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

async function addToHome() {
  if (pwa.canInstall && await install()) return
  help.value = !help.value
}
</script>

<template>
  <section class="app-settings" aria-label="安装应用">
    <button v-if="!pwa.installed" class="row install" :aria-expanded="help" @click="addToHome">
      <Icon name="download" />添加到主屏幕
      <Icon name="next" />
    </button>
    <p v-if="help && !pwa.installed" class="help">
      <template v-if="apple">在 Safari 中点「分享」，选择「添加到主屏幕」，再点「添加」。</template>
      <template v-else>打开浏览器菜单，选择「安装应用」或「添加到主屏幕」。若没有此选项，请用 Chrome 或 Safari 打开。</template>
    </p>
  </section>
</template>

<style scoped>
.app-settings { margin-bottom: 16px; background: var(--page); padding: 0 12px; border-radius: 16px; font-size: 14px; }
.row { display: flex; align-items: center; gap: 9px; width: 100%; }
.row:first-child { padding-block: 12px; }
p { color: var(--muted); font-size: 12px; line-height: 1.6; }
.help { padding: 0 0 10px; }
button { min-height: 44px; font-size: 14px; color: var(--accent); }
.install .icon { width: 17px; }
.install .icon:last-child { margin-left: auto; }
.install[aria-expanded=true] .icon:last-child { transform: rotate(90deg); }
</style>
