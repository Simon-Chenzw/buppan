import { createApp } from 'vue'
import App from './App.vue'
import { startPwa } from './pwa'

createApp(App).mount('#app')
startPwa()
