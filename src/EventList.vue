<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import type { Concert } from './events'
import type { Plan, StorageStatus } from './usePlanner'
import { compareShows, nextSale } from './schedule'
import { eventPath } from './routes'
import AppNotice from './components/AppNotice.vue'
import ProfileButton from './components/ProfileButton.vue'
import Icon from './components/Icon.vue'

const props = defineProps<{ plans: Plan[]; username: string; status: StorageStatus }>()
const emit = defineEmits<{ choose: [plan: Plan]; profile: [] }>()
const shows = [...props.plans].sort((a, b) => compareShows(a.concert, b.concert))
const concerts = shows.map(plan => plan.concert)
const now = ref(Date.now())
const next = computed(() => nextSale(concerts, now.value))
const list = useTemplateRef('list')

function weekday(date: string) {
  return '周' + '日一二三四五六'[new Date(date).getUTCDay()]
}

function saleLabel(concert: Concert) {
  if (now.value >= Date.parse(concert.saleEndsAt)) return '场贩已结束'
  if (now.value >= Date.parse(concert.saleStartsAt)) return '场贩中'
  const sale = concert.saleStartsAt
  const day = sale.startsWith(concert.date) ? '' : sale.slice(5, 10).replace('-', '.') + ' '
  return day + sale.slice(11, 16) + ' 开售'
}

function choose(event: MouseEvent, plan: Plan) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  emit('choose', plan)
}

// Keep the highlighted sale up to date without moving focus while someone is browsing.
let timer: number
function refresh() {
  window.clearTimeout(timer)
  now.value = Date.now()
  const changes = concerts.flatMap(c => [Date.parse(c.saleStartsAt), Date.parse(c.saleEndsAt)])
  const boundary = Math.min(...changes.filter(time => time > now.value))
  if (Number.isFinite(boundary)) timer = window.setTimeout(refresh, Math.min(boundary - now.value, 2147483647))
}

onMounted(() => {
  refresh()
  document.addEventListener('visibilitychange', refresh)
  const card = list.value?.querySelector<HTMLElement>('.upcoming') ?? list.value?.querySelector<HTMLElement>('li:last-child a')
  if (card && document.activeElement === document.body && !location.hash) {
    card.focus({ preventScroll: true })
    card.scrollIntoView({ block: 'nearest' })
  }
})
onUnmounted(() => {
  window.clearTimeout(timer)
  document.removeEventListener('visibilitychange', refresh)
})
</script>

<template>
  <div class="app directory">
    <header>
      <div class="brand"><img src="/buppan.svg" alt="" width="34" height="34" />buppan</div>
      <ProfileButton :username="username" @click="emit('profile')" />
    </header>
    <AppNotice :status="status" show-update />
    <main>
      <div class="heading">
        <h1>演出列表</h1>
        <span>时间均为当地时间</span>
      </div>
      <ol ref="list">
        <li v-for="(plan, i) in shows" :key="plan.concert.id">
          <a class="event-card" :class="{ upcoming: plan.concert === next }"
            :href="eventPath(plan.concert)" :style="{ '--color': plan.concert.themeColor }"
            :aria-current="plan.concert === next ? 'true' : undefined" @click="choose($event, plan)">
            <div class="visual" :class="{ 'kobe-art': plan.concert.artworkLayout === 'kobe' }">
              <img alt="" :src="plan.concert.artwork" :loading="plan.concert === next || i === 0 ? 'eager' : 'lazy'" />
              <time :datetime="plan.concert.showStartsAt">
                <span>{{ plan.concert.date.slice(0, 4) }}</span>
                <b>{{ plan.concert.date.slice(5).replace('-', '.') }}</b>
                <span>{{ weekday(plan.concert.date) }} · {{ plan.concert.showTime }}</span>
              </time>
            </div>
            <div class="info">
              <h2><span class="event-name">{{ plan.concert.name }}</span> <span class="city">{{ plan.concert.location }}站</span>
                <small v-if="plan.concert.day">{{ plan.concert.day }}</small>
              </h2>
              <div class="meta">
                <span class="place"><Icon name="pin" />{{ plan.concert.venue }}</span>
                <time class="sale" :datetime="plan.concert.saleStartsAt">{{ saleLabel(plan.concert) }}</time>
              </div>
              <Icon name="next" class="arrow" />
            </div>
          </a>
        </li>
      </ol>
    </main>
  </div>
</template>

<style scoped>
.directory {
  --list-width: min(680px, 100% - 2 * (var(--safe-side) + var(--gutter)));
  padding: env(safe-area-inset-top) 0 calc(22px + env(safe-area-inset-bottom));
}
header, main { width: var(--list-width); margin-inline: auto; }
header, .brand, .heading, .meta, .place, .sale, h2 { display: flex; align-items: center; }
header, .heading, .meta { justify-content: space-between; }
header { padding: 16px 2px 0 0; }
.brand { font: italic 900 26px/1 system-ui, sans-serif; letter-spacing: -.05em; color: #1956d7; gap: 6px; }
.profile-button { background: white; color: var(--accent); border-color: var(--line); width: 36px; height: 36px; }
.profile-button.using-default::before { border-color: white; }
.heading { margin: 20px 0 12px; align-items: baseline; }
h1 { font-size: 22px; letter-spacing: .02em; }
.heading span { font-size: 12px; color: var(--muted); }
ol { list-style: none; padding: 0; margin: 0; display: grid; gap: 14px; }
.event-card {
  position: relative;
  display: block;
  color: inherit;
  background: white;
  border-radius: 18px;
  overflow: hidden;
  box-shadow: 0 3px 14px #1636660c, 0 0 0 1px #13294c09;
  scroll-margin-block: 18px;
}
.event-card.upcoming { box-shadow: 0 0 0 2px var(--color), 0 6px 20px #1d63de20; }
.event-card:focus-visible { outline-offset: 4px; }
.event-card.upcoming:focus-visible { outline: 2px solid var(--color); outline-offset: -1px; }
.visual {
  height: clamp(100px, 29vw, 166px);
  background: #102858;
  position: relative;
  overflow: hidden;
  isolation: isolate;
}
.visual img {
  position: absolute;
  z-index: -2;
  width: 103%;
  right: 0;
  height: 100%;
  object-fit: cover;
  object-position: right 19%;
}
.visual.kobe-art img { width: 123%; right: -4.2%; object-position: right 26%; }
.visual::after {
  content: "";
  position: absolute;
  z-index: -1;
  inset: 0;
  background: linear-gradient(90deg, color-mix(in srgb, var(--color) 44%, #08193e) 6%, #0b2045 23%, transparent 37%);
}
.visual time {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  color: white;
  height: 100%;
  padding-left: 4.5%;
  font: 600 clamp(12px, 3.4vw, 17px)/1.25 system-ui, sans-serif;
}
.visual time span:first-child { letter-spacing: .13em; }
.visual b { font: 800 clamp(28px, 8vw, 48px)/1.2 system-ui, sans-serif; letter-spacing: -.04em; margin: 1px 0 4px; }
.info { position: relative; padding: 10px 39px 12px 15px; }
h2 { font-size: clamp(15px, 4.2vw, 19px); gap: 7px; flex-wrap: wrap; }
.city { color: var(--color); }
h2 small { font: 750 11px/1.6 system-ui, sans-serif; border-radius: 5px; padding-inline: 6px; color: var(--color); background: color-mix(in srgb, var(--color) 10%, white); }
.meta { margin-top: 5px; color: var(--muted); font-size: 13px; font-weight: 500; flex-wrap: wrap; gap: 3px 8px; }
.place { gap: 4px; }
.place .icon { width: 15px; height: 15px; }
.sale { font-variant-numeric: tabular-nums; gap: 6px; }
.upcoming .sale, .upcoming .arrow { color: var(--color); font-weight: 700; }
.upcoming .sale::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--color); }
.arrow { position: absolute; right: 12px; top: calc(50% - 10px); color: #758ca8; }
@media (max-width: 359px) {
  .info { padding: 9px 28px 11px 11px; }
  h2 { gap: 5px; font-size: 14px; }
  .arrow { right: 6px; width: 18px; }
  .meta { font-size: 12px; }
}
@media (max-width: 639px) and (max-height: 709px) {
  header { padding-top: 8px; }
  .heading { margin: 10px 0 8px; }
  h1 { font-size: 19px; }
  ol { gap: 10px; }
  .visual { height: clamp(76px, 33dvh - 114px, 29vw); }
  .event-card { scroll-margin-block: 10px; }
}
@media (min-width: 640px) {
  .directory { --list-width: min(820px, 100% - 2 * (var(--safe-side) + var(--gutter))); }
  header { padding-top: 26px; }
  .event-card { display: grid; grid-template-columns: 54% 1fr; align-items: stretch; }
  .visual { height: 100%; min-height: clamp(115px, 17vw, 152px); }
  .visual time { font-size: clamp(12px, 1.65vw, 16px); }
  .visual b { font-size: clamp(27px, 3.9vw, 36px); }
  .info { padding: 16px 38px 16px clamp(16px, 2.5vw, 24px); align-self: center; }
  h2 { line-height: 1.3; row-gap: 4px; }
  .event-name { width: 100%; }
  .meta { font-size: 14px; flex-direction: column; align-items: flex-start; gap: 6px; }
  .arrow { right: 18px; }
}
</style>
