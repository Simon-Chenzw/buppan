<script setup lang="ts">
import { computed, ref } from 'vue'
import { applyUpdate, checkUpdates, install, pwa, updateReady } from '../pwa'
import Icon from './Icon.vue'

defineProps<{ canReload: boolean }>()
const help = ref(false)
const checked = ref(false)
const updateFailed = computed(() => pwa.update === 'check-failed' || pwa.update === 'install-failed')
const apple = /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const offlineText = {
  unsupported: '此浏览器不支持离线使用',
  preparing: '正在缓存所有场次的商品图…',
  ready: '所有场次均可离线选购和出图',
  failed: '离线资源不完整，请联网重试',
  cleared: '已清除离线缓存',
}

async function addToHome() {
  if (pwa.canInstall && await install()) return
  help.value = !help.value
}
</script>

<template>
  <section class="app-settings" aria-label="应用与离线使用">
    <div class="row">
      <img src="/icons/icon-192.png" alt="" width="40" height="40" />
      <div>
        <strong>buppan</strong>
        <p role="status">{{ offlineText[pwa.offline] }}</p>
      </div>
    </div>
    <button v-if="!pwa.installed" class="row install" :aria-expanded="help" @click="addToHome">
      <Icon name="download" />添加到主屏幕
      <Icon name="next" />
    </button>
    <p v-if="help && !pwa.installed" class="help">
      <template v-if="apple">在 Safari 中点「分享」，选择「添加到主屏幕」，再点「添加」。</template>
      <template v-else>打开浏览器菜单，选择「安装应用」或「添加到主屏幕」。若没有此选项，请用 Chrome 或 Safari 打开。</template>
    </p>
    <div v-if="pwa.offline !== 'unsupported'" class="row version">
      <span role="status">
        <template v-if="updateReady">新版本已就绪</template>
        <template v-else-if="pwa.offline === 'cleared'">离线使用</template>
        <template v-else-if="pwa.update === 'applying'">正在更新…</template>
        <template v-else-if="!pwa.online">当前离线</template>
        <template v-else-if="pwa.update === 'checking'">正在检查更新…</template>
        <template v-else-if="pwa.update === 'check-failed'">检查更新失败</template>
        <template v-else-if="pwa.update === 'install-failed'">新版本安装未完成</template>
        <template v-else-if="checked && pwa.update === 'current'">已是最新版本</template>
        <template v-else>应用更新</template>
      </span>
      <button v-if="updateReady" :disabled="!canReload" @click="applyUpdate">立即更新</button>
      <button v-else-if="pwa.offline === 'cleared'" :disabled="!pwa.online || pwa.update === 'checking'" @click="checkUpdates">重新缓存</button>
      <button v-else :disabled="!pwa.online || pwa.update === 'checking' || pwa.update === 'applying'"
        @click="checked = true; checkUpdates()">
        {{ pwa.offline === 'failed' || updateFailed ? '重试' : '检查更新' }}
      </button>
    </div>
    <p v-if="updateReady && !canReload" class="help">请先保存更改，再刷新应用。</p>
    <p v-else-if="pwa.online && updateFailed && pwa.offline !== 'cleared'" class="help">
      重试仍失败时，可打开<a href="/update/" target="_blank" rel="noopener">更新修复页</a>。
    </p>
  </section>
</template>

<style scoped>
.app-settings { margin-bottom: 16px; background: var(--page); padding: 0 12px; border-radius: 16px; font-size: 14px; }
.row { display: flex; align-items: center; gap: 9px; width: 100%; }
.row:first-child { padding-block: 12px; }
.row + .row, .version { border-top: 1px solid var(--line); }
img { border-radius: 11px; background: white; }
strong { font-size: 16px; }
p { color: var(--muted); font-size: 12px; line-height: 1.6; }
.help { padding: 0 0 10px; }
button { min-height: 44px; font-size: 14px; color: var(--accent); }
button:disabled { color: var(--muted); }
.install .icon { width: 17px; }
.install .icon:last-child { margin-left: auto; }
.install[aria-expanded=true] .icon:last-child { transform: rotate(90deg); }
.version { justify-content: space-between; }
</style>
