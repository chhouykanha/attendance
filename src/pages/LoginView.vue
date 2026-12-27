<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { AlertCircle, CheckSquare, Loader2, ShieldCheck } from 'lucide-vue-next'

const auth = useAuthStore()
const router = useRouter()
const email = ref('')
const password = ref('')
const errorMessage = ref('')

async function signIn() {
  errorMessage.value = ''
  try {
    await auth.login(email.value, password.value)
    await router.replace('/')
  } catch (error) {
    errorMessage.value = error instanceof Error
      ? error.message
      : 'Sign-in failed. Check your email and password.'
  }
}
</script>

<template>
  <main class="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-100 p-4">
    <section class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/50">
      <header class="mb-8 text-center">
        <div class="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/25">
          <CheckSquare class="h-7 w-7" />
        </div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">AttendEase</h1>
        <p class="mt-2 text-sm text-slate-500">Sign in with the email and password registered for your account.</p>
      </header>

      <div v-if="errorMessage" role="alert" class="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>

      <form class="space-y-4" @submit.prevent="signIn">
        <div>
          <label for="email" class="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
          <input id="email" v-model.trim="email" type="email" autocomplete="username" required
            class="min-h-12 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
        </div>
        <div>
          <label for="password" class="mb-1.5 block text-sm font-medium text-slate-700">Password</label>
          <input id="password" v-model="password" type="password" autocomplete="current-password" required
            class="min-h-12 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
        </div>
        <button type="submit" :disabled="auth.loading"
          class="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-wait disabled:opacity-70">
          <Loader2 v-if="auth.loading" class="h-5 w-5 animate-spin" />
          <span>{{ auth.loading ? 'Signing in...' : 'Sign in' }}</span>
        </button>
      </form>

      <div class="mt-8 flex items-center justify-center gap-2 border-t border-slate-100 pt-5 text-xs text-slate-500">
        <ShieldCheck class="h-4 w-4 shrink-0 text-emerald-600" />
        <span>Access is limited to active accounts.</span>
      </div>
    </section>
  </main>
</template>
