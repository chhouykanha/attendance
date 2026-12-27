<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from './stores/auth'
import AppShell from './components/AppShell.vue'
import ToastContainer from './components/ToastContainer.vue'

const route = useRoute()
const auth = useAuthStore()

const showShell = computed(() => route.path !== '/login' && auth.isAuthenticated)
</script>

<template>
  <AppShell v-if="showShell">
    <router-view />
  </AppShell>
  <router-view v-else />
  <ToastContainer />
</template>
