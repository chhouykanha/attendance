<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import {
  LayoutDashboard,
  ClipboardCheck,
  Users,
  GraduationCap,
  BookOpen,
  BarChart3,
  LogOut,
  Menu,
  X,
  CheckSquare,
} from 'lucide-vue-next'
import StatusBadge from './StatusBadge.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const sidebarOpen = ref(false)

interface NavItem {
  label: string
  to: string
  icon: unknown
  adminOnly?: boolean
}

const navItems = computed<NavItem[]>(() => {
  const items: NavItem[] = [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard },
    { label: 'Attendance', to: '/attendance', icon: ClipboardCheck },
    { label: 'Students', to: '/students', icon: GraduationCap },
    { label: 'Classes', to: '/classes', icon: BookOpen },
    { label: 'Reports', to: '/reports', icon: BarChart3 },
    { label: 'Users', to: '/users', icon: Users, adminOnly: true },
  ]
  return items.filter(item => !item.adminOnly || auth.isAdmin)
})

const pageTitle = computed(() => (route.meta.title as string) || 'AttendEase')

const initials = computed(() => {
  const name = auth.user?.name || auth.user?.email || 'U'
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() || '')
    .join('')
})

function isActive(path: string) {
  return path === '/' ? route.path === '/' : route.path.startsWith(path)
}

function handleLogout() {
  auth.logout()
  router.replace('/login')
}
</script>

<template>
  <div class="min-h-screen flex bg-slate-50">
    <!-- Mobile backdrop -->
    <div
      v-if="sidebarOpen"
      class="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
      @click="sidebarOpen = false"
    />

    <!-- Sidebar -->
    <aside
      class="fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-white border-r border-slate-200 transition-transform duration-200 lg:static lg:translate-x-0"
      :class="sidebarOpen ? 'translate-x-0' : '-translate-x-full'"
    >
      <div class="flex h-16 items-center justify-between px-5 border-b border-slate-100">
        <router-link to="/" class="flex items-center gap-2.5" @click="sidebarOpen = false">
          <div
            class="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm"
          >
            <CheckSquare class="h-5 w-5" />
          </div>
          <div class="leading-tight">
            <p class="text-sm font-bold text-slate-900 tracking-tight">AttendEase</p>
            <p class="text-[11px] font-medium text-slate-400">School Attendance</p>
          </div>
        </router-link>

        <button
          @click="sidebarOpen = false"
          class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
          aria-label="Close menu"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <router-link
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          @click="sidebarOpen = false"
          class="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors"
          :class="
            isActive(item.to)
              ? 'bg-blue-50 text-blue-700'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
          "
        >
          <component
            :is="item.icon"
            class="h-4.5 w-4.5 shrink-0"
            :class="isActive(item.to) ? 'text-blue-600' : 'text-slate-400'"
          />
          <span>{{ item.label }}</span>
        </router-link>
      </nav>

      <div class="border-t border-slate-100 p-3 space-y-3">
        <div class="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
          <div
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600/10 text-xs font-bold text-blue-700"
          >
            {{ initials }}
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold text-slate-900">
              {{ auth.user?.name }}
            </p>
            <p class="truncate text-xs text-slate-500">
              {{ auth.user?.email }}
            </p>
          </div>
        </div>

        <button
          @click="handleLogout"
          class="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors"
        >
          <LogOut class="h-4 w-4" />
          Sign out
        </button>
      </div>
    </aside>

    <!-- Main Content -->
    <div class="flex-1 flex flex-col min-w-0">
      <header
        class="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 backdrop-blur px-4 sm:px-6 lg:px-8"
      >
        <div class="flex items-center gap-3">
          <button
            @click="sidebarOpen = true"
            class="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Open menu"
          >
            <Menu class="h-5 w-5" />
          </button>
          <h1 class="text-lg font-semibold text-slate-900 truncate">
            {{ pageTitle }}
          </h1>
        </div>

        <div class="flex items-center gap-3">
          <StatusBadge v-if="auth.user?.role" :variant="auth.user.role" />
        </div>
      </header>

      <main class="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
        <slot />
      </main>
    </div>
  </div>
</template>
