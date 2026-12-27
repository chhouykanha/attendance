<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'

const props = defineProps<{
  page: number
  pageSize: number
  total: number
}>()

const emit = defineEmits<{
  'update:page': [page: number]
}>()

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const startItem = computed(() =>
  props.total === 0 ? 0 : (props.page - 1) * props.pageSize + 1,
)
const endItem = computed(() =>
  Math.min(props.total, props.page * props.pageSize),
)

const visiblePages = computed(() => {
  const max = totalPages.value
  const current = props.page
  const pages: number[] = []

  const start = Math.max(1, current - 2)
  const end = Math.min(max, start + 4)
  for (let i = Math.max(1, end - 4); i <= end; i++) {
    pages.push(i)
  }
  return pages
})
</script>

<template>
  <div
    v-if="total > 0"
    class="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-600"
  >
    <p>
      Showing <span class="font-medium text-slate-900">{{ startItem }}</span>–<span
        class="font-medium text-slate-900"
      >{{ endItem }}</span>
      of <span class="font-medium text-slate-900">{{ total }}</span>
    </p>

    <div class="flex items-center gap-1">
      <button
        @click="emit('update:page', Math.max(1, page - 1))"
        :disabled="page <= 1"
        class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        aria-label="Previous page"
      >
        <ChevronLeft class="h-4 w-4" />
      </button>

      <button
        v-for="p in visiblePages"
        :key="p"
        @click="emit('update:page', p)"
        class="inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-medium transition-colors"
        :class="
          p === page
            ? 'bg-blue-600 text-white shadow-xs'
            : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
        "
      >
        {{ p }}
      </button>

      <button
        @click="emit('update:page', Math.min(totalPages, page + 1))"
        :disabled="page >= totalPages"
        class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        aria-label="Next page"
      >
        <ChevronRight class="h-4 w-4" />
      </button>
    </div>
  </div>
</template>
