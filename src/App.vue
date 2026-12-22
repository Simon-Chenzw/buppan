<script setup lang="ts">
import concert from './events/mygo-9th-hk/event.json'
</script>

<template>
  <main :style="{ '--theme': concert.themeColor }">
    <header><strong>buppan</strong>演出物贩清单</header>
    <section>
      <img :src="concert.cover" alt="" />
      <h1>{{ concert.name }}</h1>
      <span>{{ concert.location }}站　/　{{ concert.currency }}</span>
    </section>
    <p>物贩清单准备中</p>
  </main>
</template>

<style>
body {
  margin: 0;
  display: grid;
  place-items: center;
  min-height: 100svh;
  background: #f5f8fc;
  color: #152340;
  font: 15px/1.5 system-ui, sans-serif;
}

main { width: min(920px, 100vw - 40px); }
header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; }
strong { color: var(--theme); font-size: 28px; font-style: italic; letter-spacing: -1px; }
section {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding: clamp(24px, 5vw, 50px);
  border-radius: 18px;
  color: white;
  background: var(--theme);
}
img {
  position: absolute;
  inset: 0;
  z-index: -1;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 82% center;
}
h1 { margin: 0 0 8px; font-size: clamp(23px, 7vw, 42px); font-style: italic; letter-spacing: -.04em; }
p { margin: 24px 0; color: #566884; text-align: center; }
@media (max-width: 720px) {
  section { padding-bottom: 110px; background: #0b2262; }
  img { mask-image: linear-gradient(transparent, black 70%); }
}
</style>
