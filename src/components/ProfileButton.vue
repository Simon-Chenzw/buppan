<script setup lang="ts">
import Icon from './Icon.vue'
defineProps<{ username: string }>()
</script>

<template>
  <button class="profile-button" :class="{ 'using-default': !username }"
    :aria-label="username ? '个人设置，当前用户名为' + username : '个人设置，当前使用默认名'">
    <span v-if="username">{{ Array.from(username)[0] }}</span>
    <Icon v-else name="user" />
  </button>
</template>
