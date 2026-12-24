import ui from '@nuxt/ui/vue-plugin'
import { createApp } from 'vue'
import App from './ui/App.vue'
import { startHours } from './ui/hours'
import { router } from './ui/router'
import './ui/style.css'

const app = createApp(App)
app.use(ui)

// The first page depends on whether there is anything saved, so the data comes first.
startHours().finally(() => {
  app.use(router)
  app.mount('#app')
})
