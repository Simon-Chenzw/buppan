<script setup lang="ts">
const paths = {
  scan: 'M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M3 12h18',
  clipboard: 'M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 3h6v4H9zM9 13h6m-3-3v6',
  receipt: 'M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2V3Zm4 6h6m-6 5h6',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7',
  image: 'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM3 17l6-6 4 4 3-3 5 5M17 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z',
  share: 'M12 15V3m-4 4 4-4 4 4M7 10H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-2',
  copy: 'M9 9h12v12H9zM15 6V3H3v12h3',
  download: 'M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4',
  gift: 'M3 8h18v4H3ZM5 12v9h14v-9M12 8v13M12 8H8a3 3 0 1 1 3-3Zm0 0h4a3 3 0 1 0-3-3Z',
  exchange: 'M3 7h17l-4-4M21 17H4l4 4',
  next: 'm9 6 6 6-6 6',
  people: 'M14 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M8 3a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8 0a3.5 3.5 0 0 1 0 7m1 3a5 5 0 0 1 5 5v2',
  user: 'M16 7.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4.5 21v-1a6 6 0 0 1 6-6h3a6 6 0 0 1 6 6v1',
  down: 'm6 9 6 6 6-6',
  bag: 'M5.5 7.5h13a1.5 1.5 0 0 1 1.5 1.4l.7 10.5a1.5 1.5 0 0 1-1.5 1.6H4.8a1.5 1.5 0 0 1-1.5-1.6L4 8.9a1.5 1.5 0 0 1 1.5-1.4ZM8.5 10V6a3.5 3.5 0 1 1 7 0v4',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v5.5M12 7.5v.2',
  pin: 'M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  zoom: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5M7 10.5h7M10.5 7v7',
  grid: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  list: 'M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  close: 'm5 5 14 14M5 19 19 5',
  check: 'm4 12 5 5L20 6',
  edit: 'm4 16 12-12a2.83 2.83 0 0 1 4 4L8 20l-5 1 1-5Zm10-10 4 4',
  external: 'M10 5H5v14h14v-5M11 13 21 3M13 3h8v8',
}
defineProps<{ name: keyof typeof paths }>()
</script>

<template>
  <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="paths[name]" />
  </svg>
</template>
