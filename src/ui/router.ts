import { createRouter, createWebHistory } from 'vue-router'
import { useHours } from './hours'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'today', component: () => import('./pages/TodayPage.vue') },
    // The same page: on a computer the form opens beside the week, on a phone it takes the screen.
    { path: '/agregar', name: 'add', component: () => import('./pages/TodayPage.vue') },
    { path: '/quincena', name: 'fortnight', component: () => import('./pages/FortnightPage.vue') },
    { path: '/ajustes', name: 'settings', component: () => import('./pages/SettingsPage.vue') },
    {
      path: '/bienvenida',
      name: 'welcome',
      component: () => import('./pages/WelcomePage.vue'),
      meta: { bare: true },
    },
    {
      path: '/privacidad',
      name: 'privacy',
      component: () => import('./pages/PrivacyPage.vue'),
      meta: { bare: true },
    },
    { path: '/:rest(.*)*', redirect: '/' },
  ],
  scrollBehavior: (to, from, saved) => saved ?? (to.path === from.path ? undefined : { top: 0 }),
})

router.beforeEach((to) => {
  const { ready, failed } = useHours()
  // What Google sends back is used once (account.ts) and must not stay in the history.
  if (['code', 'error'].some((name) => name in to.query))
    return { path: to.path, query: {}, replace: true }
  if (failed.value || to.name === 'privacy') return true
  if (!ready.value && to.name !== 'welcome') return { name: 'welcome', replace: true }
  if (ready.value && to.name === 'welcome') return { name: 'today', replace: true }
  return true
})
