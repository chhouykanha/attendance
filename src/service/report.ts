import { apiRequest } from './api'
import type {
  ClassStatsRow,
  DailyReport,
  MonthlyReport,
  StudentPercentageRow,
} from '../types'

export function getDailyReport(
  token: string,
  params: { date: string; class_id?: string },
) {
  return apiRequest<DailyReport>('reports.daily', token, params)
}

export function getMonthlyReport(
  token: string,
  params: { month: string; class_id?: string },
) {
  return apiRequest<MonthlyReport>('reports.monthly', token, params)
}

export function getStudentPercentageReport(
  token: string,
  params: { class_id?: string; start_date?: string; end_date?: string } = {},
) {
  return apiRequest<StudentPercentageRow[]>('reports.students', token, params)
}

export function getClassStatsReport(
  token: string,
  params: { start_date?: string; end_date?: string } = {},
) {
  return apiRequest<ClassStatsRow[]>('reports.classes', token, params)
}
