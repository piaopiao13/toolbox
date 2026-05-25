import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    redirect: '/points',
  },
  {
    path: '/points',
    name: 'Points',
    component: () => import('../views/PointsSystem.vue'),
  },
  {
    path: '/decision',
    name: 'Decision',
    component: () => import('../views/DecisionCalc.vue'),
  },
  {
    path: '/data',
    name: 'Data',
    component: () => import('../views/DataManage.vue'),
  },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

export default router
