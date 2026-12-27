import { apiRequest } from './api'
import type { AccountStatus, Student } from '../types'

export function getStudents(token: string) {
  return apiRequest<Student[]>('students.list', token)
}

export function createStudent(
  token: string,
  data: {
    student_code: string
    name: string
    gender: string
    date_of_birth?: string
    phone?: string
    class_id: string
  },
) {
  return apiRequest<Student>('students.create', token, data)
}

export function updateStudent(
  token: string,
  data: {
    id: string
    student_code?: string
    name?: string
    gender?: string
    date_of_birth?: string
    phone?: string
    class_id?: string
    status?: AccountStatus
  },
) {
  return apiRequest<Student>('students.update', token, data)
}

export function setStudentStatus(
  token: string,
  id: string,
  status: AccountStatus,
) {
  return apiRequest<Student>('students.deactivate', token, { id, status })
}

export function deleteStudent(token: string, id: string) {
  return apiRequest<{ id: string }>('students.delete', token, { id })
}

export function assignStudentsToClass(
  token: string,
  classId: string,
  studentIds: string[],
) {
  return apiRequest<{ class_id: string; updated: number }>(
    'students.assignClass',
    token,
    {
      class_id: classId,
      student_ids: studentIds,
    },
  )
}
