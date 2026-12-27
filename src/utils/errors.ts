import { isAuthErrorMessage } from '../service/api'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import router from '../router'

export function handleApiError(error: unknown, fallback = 'Operation failed'): string {
  const message = error instanceof Error ? error.message : fallback
  const toast = useToastStore()

  if (isAuthErrorMessage(message)) {
    const auth = useAuthStore()
    auth.logout()
    toast.error('Your session has expired. Please sign in again.')
    router.replace('/login')
    return message
  }

  toast.error(message)
  return message
}
