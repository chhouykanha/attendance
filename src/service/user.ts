import { apiRequest } from './api'
import type { AccountStatus, User, UserRole } from '../types'

export function getUsers(token: string) {
  return apiRequest<User[]>('users.list', token)
}

export function createUser(
  token: string,
  data: {
    email: string
    name: string
    role: UserRole
    status?: AccountStatus
  },
) {
  return apiRequest<User>('users.create', token, data)
}

export function updateUser(
  token: string,
  data: {
    id: string
    name?: string
    role?: UserRole
    status?: AccountStatus
  },
) {
  return apiRequest<User>('users.update', token, data)
}
