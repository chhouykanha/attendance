import { apiRequest } from './api'
import type { AttendanceEntry, AttendanceRecord } from '../types'

export function saveAttendance(
  token: string,
  data: {
    class_id: string
    date: string
    records: AttendanceRecord[]
  },
) {
  return apiRequest<{
    saved: number
    date: string
    class_id: string
  }>('attendance.save', token, data)
}

export function getAttendanceList(
  token: string,
  filters: {
    class_id?: string
    date?: string
    start_date?: string
    end_date?: string
    student_id?: string
  } = {},
) {
  return apiRequest<AttendanceEntry[]>('attendance.list', token, filters)
}
