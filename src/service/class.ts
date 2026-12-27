import { apiRequest } from './api'
import type { AccountStatus, SchoolClass } from '../types'

export function getClasses(token: string, includeInactive = false) {
  return apiRequest<SchoolClass[]>('classes.list', token, {
    include_inactive: includeInactive,
  })
}

export function createClass(
  token: string,
  data: {
    name: string
    academic_year: string
    teacher_id?: string
  },
) {
  return apiRequest<SchoolClass>('classes.create', token, data)
}

export function updateClass(
  token: string,
  data: {
    id: string
    name?: string
    academic_year?: string
    teacher_id?: string
    status?: AccountStatus
  },
) {
  return apiRequest<SchoolClass>('classes.update', token, data)
}

export function deleteClass(token: string, id: string) {
  return apiRequest<{ id: string }>('classes.delete', token, { id })
}
