import { defineStore } from 'pinia'
import { ref } from 'vue'

export type ToastType = 'success' | 'error' | 'info'

export interface ToastItem {
  id: number
  type: ToastType
  message: string
}

let nextId = 1

export const useToastStore = defineStore('toast', () => {
  const items = ref<ToastItem[]>([])

  function push(message: string, type: ToastType = 'info', duration = 3800) {
    const id = nextId++
    items.value.push({ id, type, message })

    window.setTimeout(() => {
      dismiss(id)
    }, duration)
  }

  function dismiss(id: number) {
    items.value = items.value.filter(item => item.id !== id)
  }

  function success(message: string) {
    push(message, 'success')
  }

  function error(message: string) {
    push(message, 'error', 5000)
  }

  function info(message: string) {
    push(message, 'info')
  }

  return {
    items,
    push,
    dismiss,
    success,
    error,
    info,
  }
})
