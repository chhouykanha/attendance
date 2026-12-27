const API_URL = import.meta.env.VITE_API_URL

export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
  code?: string
}

export class ApiError extends Error {
  code?: string

  constructor(message: string, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

export function isAuthErrorMessage(message: string): boolean {
  const lower = message.toLowerCase()
  return (
    lower.includes('authentication required') ||
    lower.includes('session expired')
  )
}

export async function apiRequest<T>(
  action: string,
  token: string,
  data: unknown = {},
): Promise<T> {
  if (!API_URL) {
    throw new ApiError('API URL is not configured')
  }

  if (
    API_URL.includes('script.googleapis.com/v1/scripts/')
  ) {
    throw new ApiError(
      'Invalid VITE_API_URL',
    )
  }

  const response = await fetch(API_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action,
      token,
      data,
    }),
  })

  if (!response.ok) {
    throw new ApiError(`HTTP error: ${response.status}`)
  }

  const result: ApiResponse<T> = await response.json()

  if (!result.success) {
    throw new ApiError(result.message || 'Request failed', result.code)
  }

  return result.data
}
