export type UserRole = 'super_admin' | 'admin' | 'teacher'

export type AccountStatus = 'active' | 'inactive'

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'permission'

export interface User {
  id: string
  email: string
  name: string
  role: UserRole
  status: AccountStatus
  created_at?: string
  updated_at?: string
}

export interface Student {
  id: string
  student_code: string
  name: string
  gender: string
  date_of_birth: string
  phone: string
  class_id: string
  status: AccountStatus
  created_at?: string
  updated_at?: string
}

export interface SchoolClass {
  id: string
  name: string
  academic_year: string
  teacher_id: string
  teacher_name?: string
  student_count?: number
  status: AccountStatus
  created_at?: string
  updated_at?: string
}

export interface AttendanceRecord {
  student_id: string
  status: AttendanceStatus
  note?: string
}

export interface AttendanceEntry {
  id: string
  student_id: string
  student_name: string
  student_code: string
  class_id: string
  class_name: string
  date: string
  status: AttendanceStatus
  note: string
  marked_by: string
  marked_by_name: string
  created_at?: string
  updated_at?: string
}

export interface AttendanceCounts {
  present: number
  absent: number
  late: number
  permission: number
  total: number
  attendance_rate: number
}

export interface DailyReport {
  date: string
  class_id: string
  summary: AttendanceCounts
  records: AttendanceEntry[]
}

export interface MonthlyReportRow extends AttendanceCounts {
  student_id: string
  student_code: string
  student_name: string
  class_id: string
  class_name: string
  daily: Record<string, AttendanceStatus>
}

export interface MonthlyReport {
  month: string
  class_id: string
  days: string[]
  summary: AttendanceCounts
  rows: MonthlyReportRow[]
}

export interface StudentPercentageRow extends AttendanceCounts {
  student_id: string
  student_code: string
  student_name: string
  class_id: string
  class_name: string
  status: AccountStatus
}

export interface ClassStatsRow extends AttendanceCounts {
  class_id: string
  class_name: string
  academic_year: string
  teacher_name: string
  status: AccountStatus
  active_students: number
  recorded_days: number
}
