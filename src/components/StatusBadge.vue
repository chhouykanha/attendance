<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  variant: string
  label?: string
}>()

const styles = computed(() => {
  switch (props.variant) {
    case 'present':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-200/80'
    case 'absent':
      return 'bg-red-50 text-red-700 ring-red-200/80'
    case 'late':
      return 'bg-amber-50 text-amber-700 ring-amber-200/80'
    case 'permission':
      return 'bg-sky-50 text-sky-700 ring-sky-200/80'
    case 'active':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-200/80'
    case 'inactive':
      return 'bg-slate-100 text-slate-600 ring-slate-200/80'
    case 'super_admin':
      return 'bg-purple-50 text-purple-700 ring-purple-200/80'
    case 'admin':
      return 'bg-indigo-50 text-indigo-700 ring-indigo-200/80'
    case 'teacher':
      return 'bg-blue-50 text-blue-700 ring-blue-200/80'
    default:
      return 'bg-slate-100 text-slate-700 ring-slate-200/80'
  }
})

const displayText = computed(() => {
  if (props.label) return props.label
  return props.variant.replace(/_/g, ' ')
})
</script>

<template>
  <span
    class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset"
    :class="styles"
  >
    {{ displayText }}
  </span>
</template>
