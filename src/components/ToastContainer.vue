<script setup lang="ts">
import { useToastStore } from '../stores/toast'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-vue-next'

const toast = useToastStore()
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed top-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2 pointer-events-none px-4 sm:px-0"
    >
      <TransitionGroup name="toast">
        <div
          v-for="item in toast.items"
          :key="item.id"
          class="pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg bg-white"
          :class="{
            'border-emerald-200': item.type === 'success',
            'border-red-200': item.type === 'error',
            'border-blue-200': item.type === 'info',
          }"
        >
          <CheckCircle2
            v-if="item.type === 'success'"
            class="h-5 w-5 shrink-0 text-emerald-600 mt-0.5"
          />
          <AlertCircle
            v-else-if="item.type === 'error'"
            class="h-5 w-5 shrink-0 text-red-600 mt-0.5"
          />
          <Info v-else class="h-5 w-5 shrink-0 text-blue-600 mt-0.5" />

          <p class="flex-1 text-sm font-medium text-slate-800">
            {{ item.message }}
          </p>

          <button
            @click="toast.dismiss(item.id)"
            class="text-slate-400 hover:text-slate-600 transition-colors"
            aria-label="Dismiss notification"
          >
            <X class="h-4 w-4" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.22s ease;
}
.toast-enter-from {
  opacity: 0;
  transform: translateX(20px);
}
.toast-leave-to {
  opacity: 0;
  transform: translateX(20px);
}
</style>
