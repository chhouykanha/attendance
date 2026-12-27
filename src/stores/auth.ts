import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { apiRequest } from '../service/api'
import type { User } from '../types'

const TOKEN_KEY = 'attendease_token'
const USER_KEY = 'attendease_user'

function loadStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem(TOKEN_KEY))
  const user = ref<User | null>(loadStoredUser())
  const loading = ref(false)
  const initialized = ref(false)

  const isAuthenticated = computed(() => Boolean(token.value && user.value))
  const isAdmin = computed(
    () => user.value?.role === 'super_admin' || user.value?.role === 'admin',
  )
  const isSuperAdmin = computed(() => user.value?.role === 'super_admin')
  const isTeacher = computed(() => user.value?.role === 'teacher')

  async function login(email: string, password: string) {
    loading.value = true

    try {
      const session = await apiRequest<{ token: string; user: User }>('auth.login', '', { email, password })
      token.value = session.token
      user.value = session.user
      initialized.value = true
      localStorage.setItem(TOKEN_KEY, session.token)
      localStorage.setItem(USER_KEY, JSON.stringify(session.user))
    } finally {
      loading.value = false
    }
  }

  async function verifySession() {
    if (!token.value) {
      initialized.value = true
      return false
    }

    try {
      const profile = await apiRequest<User>('auth.me', token.value)
      user.value = profile
      localStorage.setItem(USER_KEY, JSON.stringify(profile))
      initialized.value = true
      return true
    } catch {
      logout()
      initialized.value = true
      return false
    }
  }

  function logout() {
    token.value = null
    user.value = null
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  }

  return {
    user,
    token,
    loading,
    initialized,
    isAuthenticated,
    isAdmin,
    isSuperAdmin,
    isTeacher,
    login,
    verifySession,
    logout,
  }
})
