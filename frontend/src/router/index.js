import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: () => import('@/views/Dashboard.vue')
  },
  {
    path: '/heatmap',
    name: 'Heatmap',
    component: () => import('@/views/Heatmap.vue')
  },
  {
    path: '/report',
    name: 'Report',
    component: () => import('@/views/Report.vue')
  },
  {
    path: '/prediction',
    name: 'Prediction',
    component: () => import('@/views/Prediction.vue')
  },
  {
    path: '/optimization',
    name: 'Optimization',
    component: () => import('@/views/Optimization.vue')
  },
  {
    path: '/daily-report',
    name: 'DailyReport',
    component: () => import('@/views/DailyReport.vue')
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
