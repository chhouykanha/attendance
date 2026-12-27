import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import type { UserRole } from '../types'

import LoginView from '../pages/LoginView.vue'
import Dashboard from '../pages/Dashboard.vue'
import Students from '../pages/Students.vue'
import Classes from '../pages/Classes.vue'
import Attendance from '../pages/Attendance.vue'
import Reports from '../pages/Reports.vue'
import Users from '../pages/Users.vue'

const router = createRouter({
  history: createWebHistory(),

  routes: [
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: { title: 'Sign In' },
    },
    {
      path: '/',
      name: 'dashboard',
      component: Dashboard,
      meta: { requiresAuth: true, title: 'Dashboard' },
    },
    {
      path: '/attendance',
      name: 'attendance',
      component: Attendance,
      meta: { requiresAuth: true, title: 'Attendance' },
    },
    {
      path: '/students',
      name: 'students',
      component: Students,
      meta: { requiresAuth: true, title: 'Students' },
    },
    {
      path: '/classes',
      name: 'classes',
      component: Classes,
      meta: { requiresAuth: true, title: 'Classes' },
    },
    {
      path: '/reports',
      name: 'reports',
      component: Reports,
      meta: { requiresAuth: true, title: 'Reports' },
    },
    {
      path: '/users',
      name: 'users',
      component: Users,
      meta: {
        requiresAuth: true,
        roles: ['super_admin', 'admin'] as UserRole[],
        title: 'User Management',
      },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()

  if (!auth.initialized && auth.token) {
    await auth.verifySession()
  } else if (!auth.initialized) {
    auth.initialized = true
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return '/login'
  }

  if (to.path === '/login' && auth.isAuthenticated) {
    return '/'
  }

  const roles = to.meta.roles as UserRole[] | undefined

  if (roles && (!auth.user || !roles.includes(auth.user.role))) {
    return '/'
  }

  return true
})

export default router
