<script setup lang="ts">
import { shallowRef } from 'vue'
import concert from './events/mygo-9th-hk/event.json'
import Icon from './components/Icon.vue'
import Sheet from './components/Sheet.vue'
import './style.css'

const [artist, ...show] = concert.name.split(' ')
const panel = shallowRef<'info'>()
</script>

<template>
  <div class="app" :style="{ '--theme': concert.themeColor }">
    <header class="hero">
      <img class="sky" :src="concert.cover" alt="" />
      <img class="artwork" :src="concert.artwork" alt="" fetchpriority="high" />
      <div class="topbar wrap">
        <h1 class="branding"><strong>{{ artist }}</strong> {{ show.join(' ') }}</h1>
        <button class="info-button" aria-label="物贩须知" @click="panel = 'info'"><Icon name="info" />须知</button>
      </div>
      <div class="details wrap">
        <h2>{{ concert.location }}站物贩</h2>
        <span class="stripes" aria-hidden="true"></span>
        <span class="venue">{{ concert.venue }}</span>
        <time :datetime="concert.date">{{ concert.date.replaceAll('-', '.') }}</time>
      </div>
    </header>

    <main>
      <footer class="copyright">
        <a :href="concert.lineupUrl" target="_blank" rel="noopener">官方物贩图 <Icon name="external" /></a>
        <span>商品图与演出主视觉 ©BanG Dream! Project</span>
      </footer>
    </main>

    <Sheet v-if="panel === 'info'" title="物贩须知" @close="panel = undefined">
      <div class="instructions">
        <h3>{{ concert.name }} · {{ concert.location }}站</h3>
        <p>{{ concert.subtitle }}</p>
        <p>{{ concert.date.replaceAll('-', '.') }} · {{ concert.venue }}</p>
        <p>物贩　{{ concert.saleHall }}　{{ concert.saleHours }}<br />
          演出　{{ concert.showHall }}　{{ concert.showTime }} 开演（预计）</p>
        <p>仅限持票观众购买。日间场贩需通过 THE GULU 提前预约，演出结束后另开放 1 小时免预约排队购买。</p>
        <a :href="concert.lineupUrl" target="_blank" rel="noopener">官方物贩图 <Icon name="external" /></a>
        <a :href="concert.rulesUrl" target="_blank" rel="noopener">预约及现场规则 <Icon name="external" /></a>
      </div>
    </Sheet>

  </div>
</template>
