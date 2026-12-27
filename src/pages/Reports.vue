<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import { getClasses } from '../service/class'
import {
  getClassStatsReport,
  getDailyReport,
  getMonthlyReport,
  getStudentPercentageReport,
} from '../service/report'
import { exportToExcel, exportToPdf } from '../utils/export'
import { handleApiError } from '../utils/errors'
import type {
  AttendanceStatus,
  ClassStatsRow,
  DailyReport,
  MonthlyReport,
  SchoolClass,
  StudentPercentageRow,
} from '../types'
import {
  CalendarDays,
  CalendarRange,
  Percent,
  BarChart3,
  FileSpreadsheet,
  FileText,
  Loader2,
  Search,
} from 'lucide-vue-next'
import StatusBadge from '../components/StatusBadge.vue'

type ReportTab = 'daily' | 'monthly' | 'students' | 'classes'

const auth = useAuthStore()
const toast = useToastStore()

const activeTab = ref<ReportTab>('daily')
const classes = ref<SchoolClass[]>([])
const loading = ref(false)

// Filters
const today = new Date().toLocaleDateString('en-CA')
const currentMonth = today.slice(0, 7)

const dailyDate = ref(today)
const dailyClass = ref('')

const monthlyValue = ref(currentMonth)
const monthlyClass = ref('')

const rangeClass = ref('')
const rangeStart = ref(`${currentMonth}-01`)
const rangeEnd = ref(today)
const studentSearch = ref('')

// Data
const dailyReport = ref<DailyReport | null>(null)
const monthlyReport = ref<MonthlyReport | null>(null)
const studentRows = ref<StudentPercentageRow[]>([])
const classRows = ref<ClassStatsRow[]>([])

const tabs: { id: ReportTab; label: string; icon: unknown }[] = [
  { id: 'daily', label: 'Daily Report', icon: CalendarDays },
  { id: 'monthly', label: 'Monthly Report', icon: CalendarRange },
  { id: 'students', label: 'Student %', icon: Percent },
  { id: 'classes', label: 'Class Stats', icon: BarChart3 },
]

const filteredStudentRows = computed(() => {
  const q = studentSearch.value.trim().toLowerCase()
  if (!q) return studentRows.value
  return studentRows.value.filter(
    r =>
      r.student_name.toLowerCase().includes(q) ||
      r.student_code.toLowerCase().includes(q) ||
      r.class_name.toLowerCase().includes(q),
  )
})

function statusShort(status?: AttendanceStatus) {
  switch (status) {
    case 'present':
      return 'P'
    case 'absent':
      return 'A'
    case 'late':
      return 'L'
    case 'permission':
      return 'E'
    default:
      return ''
  }
}

function statusCellClass(status?: AttendanceStatus) {
  switch (status) {
    case 'present':
      return 'bg-emerald-50 text-emerald-700'
    case 'absent':
      return 'bg-red-50 text-red-700'
    case 'late':
      return 'bg-amber-50 text-amber-700'
    case 'permission':
      return 'bg-sky-50 text-sky-700'
    default:
      return 'text-slate-300'
  }
}

function rateBarClass(rate: number) {
  if (rate >= 90) return 'bg-emerald-500'
  if (rate >= 75) return 'bg-amber-500'
  return 'bg-red-500'
}

function selectedClassLabel(classId: string) {
  if (!classId) return 'All Classes'
  return classes.value.find(c => c.id === classId)?.name || 'Class'
}

async function loadActiveReport() {
  if (!auth.token) return
  loading.value = true
  try {
    if (activeTab.value === 'daily') {
      dailyReport.value = await getDailyReport(auth.token, {
        date: dailyDate.value,
        class_id: dailyClass.value || undefined,
      })
    } else if (activeTab.value === 'monthly') {
      monthlyReport.value = await getMonthlyReport(auth.token, {
        month: monthlyValue.value,
        class_id: monthlyClass.value || undefined,
      })
    } else if (activeTab.value === 'students') {
      studentRows.value = await getStudentPercentageReport(auth.token, {
        class_id: rangeClass.value || undefined,
        start_date: rangeStart.value || undefined,
        end_date: rangeEnd.value || undefined,
      })
    } else {
      classRows.value = await getClassStatsReport(auth.token, {
        start_date: rangeStart.value || undefined,
        end_date: rangeEnd.value || undefined,
      })
    }
  } catch (error) {
    handleApiError(error, 'Failed to load report')
  } finally {
    loading.value = false
  }
}

function switchTab(tab: ReportTab) {
  activeTab.value = tab
  loadActiveReport()
}

function handleExportExcel() {
  try {
    if (activeTab.value === 'daily' && dailyReport.value) {
      const rows = dailyReport.value.records.map(r => ({
        Date: r.date,
        'Student Code': r.student_code,
        'Student Name': r.student_name,
        Class: r.class_name,
        Status: r.status,
        Note: r.note || '',
        'Marked By': r.marked_by_name || '',
      }))
      exportToExcel(`daily-attendance-${dailyDate.value}`, 'Daily Report', rows)
    } else if (activeTab.value === 'monthly' && monthlyReport.value) {
      const report = monthlyReport.value
      const rows = report.rows.map(r => {
        const entry: Record<string, string | number> = {
          'Student Code': r.student_code,
          'Student Name': r.student_name,
          Class: r.class_name,
        }
        report.days.forEach(d => {
          entry[d.slice(8)] = statusShort(r.daily[d]) || '-'
        })
        entry.Present = r.present
        entry.Absent = r.absent
        entry.Late = r.late
        entry.Permission = r.permission
        entry['Rate (%)'] = r.attendance_rate
        return entry
      })
      exportToExcel(`monthly-attendance-${monthlyValue.value}`, 'Monthly Report', rows)
    } else if (activeTab.value === 'students') {
      const rows = filteredStudentRows.value.map(r => ({
        'Student Code': r.student_code,
        'Student Name': r.student_name,
        Class: r.class_name,
        Present: r.present,
        Absent: r.absent,
        Late: r.late,
        Permission: r.permission,
        Total: r.total,
        'Attendance Rate (%)': r.attendance_rate,
      }))
      exportToExcel(`student-attendance-${rangeStart.value}_${rangeEnd.value}`, 'Student %', rows)
    } else if (activeTab.value === 'classes') {
      const rows = classRows.value.map(c => ({
        Class: c.class_name,
        'Academic Year': c.academic_year,
        Teacher: c.teacher_name || 'Unassigned',
        'Active Students': c.active_students,
        'Recorded Days': c.recorded_days,
        Present: c.present,
        Absent: c.absent,
        Late: c.late,
        Permission: c.permission,
        Total: c.total,
        'Attendance Rate (%)': c.attendance_rate,
      }))
      exportToExcel(`class-statistics-${rangeStart.value}_${rangeEnd.value}`, 'Class Stats', rows)
    } else {
      return
    }
    toast.success('Excel file exported')
  } catch (error) {
    handleApiError(error, 'Failed to export Excel file')
  }
}

function handleExportPdf() {
  try {
    if (activeTab.value === 'daily' && dailyReport.value) {
      exportToPdf(
        `daily-attendance-${dailyDate.value}`,
        'Daily Attendance Report',
        `Date: ${dailyDate.value} | Scope: ${selectedClassLabel(dailyClass.value)} | Rate: ${dailyReport.value.summary.attendance_rate}%`,
        ['Code', 'Student', 'Class', 'Status', 'Note', 'Marked By'],
        dailyReport.value.records.map(r => [
          r.student_code,
          r.student_name,
          r.class_name,
          r.status.toUpperCase(),
          r.note || '-',
          r.marked_by_name || '-',
        ]),
      )
    } else if (activeTab.value === 'monthly' && monthlyReport.value) {
      const report = monthlyReport.value
      const headers = [
        'Student',
        ...report.days.map(d => d.slice(8)),
        'P',
        'A',
        'L',
        'E',
        '%',
      ]
      const body = report.rows.map(r => [
        r.student_name,
        ...report.days.map(d => statusShort(r.daily[d]) || '.'),
        r.present,
        r.absent,
        r.late,
        r.permission,
        `${r.attendance_rate}%`,
      ])
      exportToPdf(
        `monthly-attendance-${monthlyValue.value}`,
        'Monthly Attendance Report',
        `Month: ${monthlyValue.value} | Scope: ${selectedClassLabel(monthlyClass.value)} | Overall Rate: ${report.summary.attendance_rate}% (P=Present, A=Absent, L=Late, E=Permission)`,
        headers,
        body,
        'landscape',
      )
    } else if (activeTab.value === 'students') {
      exportToPdf(
        `student-attendance-${rangeStart.value}_${rangeEnd.value}`,
        'Student Attendance Percentage Report',
        `Period: ${rangeStart.value || 'All'} to ${rangeEnd.value || 'All'} | Scope: ${selectedClassLabel(rangeClass.value)}`,
        ['Code', 'Student', 'Class', 'Present', 'Absent', 'Late', 'Permission', 'Total', 'Rate'],
        filteredStudentRows.value.map(r => [
          r.student_code,
          r.student_name,
          r.class_name,
          r.present,
          r.absent,
          r.late,
          r.permission,
          r.total,
          `${r.attendance_rate}%`,
        ]),
      )
    } else if (activeTab.value === 'classes') {
      exportToPdf(
        `class-statistics-${rangeStart.value}_${rangeEnd.value}`,
        'Class Attendance Statistics',
        `Period: ${rangeStart.value || 'All'} to ${rangeEnd.value || 'All'}`,
        ['Class', 'Year', 'Teacher', 'Students', 'Days', 'P', 'A', 'L', 'E', 'Rate'],
        classRows.value.map(c => [
          c.class_name,
          c.academic_year || '-',
          c.teacher_name || 'Unassigned',
          c.active_students,
          c.recorded_days,
          c.present,
          c.absent,
          c.late,
          c.permission,
          `${c.attendance_rate}%`,
        ]),
        'landscape',
      )
    } else {
      return
    }
    toast.success('PDF file exported')
  } catch (error) {
    handleApiError(error, 'Failed to export PDF file')
  }
}

onMounted(async () => {
  if (!auth.token) return
  try {
    classes.value = await getClasses(auth.token, auth.isAdmin)
  } catch (error) {
    handleApiError(error, 'Failed to load classes')
  }
  await loadActiveReport()
})
</script>

<template>
  <div class="space-y-6">
    <!-- Header + Export Actions -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Reports & Analytics</h2>
        <p class="text-sm text-slate-500 mt-0.5">
          Daily, monthly, student percentage, and class attendance statistics
        </p>
      </div>

      <div class="flex items-center gap-2">
        <button
          @click="handleExportExcel"
          :disabled="loading"
          class="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 transition-colors"
        >
          <FileSpreadsheet class="h-4 w-4" />
          Excel
        </button>

        <button
          @click="handleExportPdf"
          :disabled="loading"
          class="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 transition-colors"
        >
          <FileText class="h-4 w-4" />
          PDF
        </button>
      </div>
    </div>

    <!-- Tabs -->
    <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        @click="switchTab(tab.id)"
        class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors"
        :class="
          activeTab === tab.id
            ? 'bg-blue-600 text-white shadow-xs'
            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
        "
      >
        <component :is="tab.icon" class="h-4 w-4" />
        {{ tab.label }}
      </button>
    </div>

    <!-- DAILY REPORT -->
    <template v-if="activeTab === 'daily'">
      <div class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <div>
          <label class="block text-xs font-semibold text-slate-500 uppercase mb-1.5">Date</label>
          <input
            v-model="dailyDate"
            type="date"
            @change="loadActiveReport"
            class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-500 uppercase mb-1.5">Class</label>
          <select
            v-model="dailyClass"
            @change="loadActiveReport"
            class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
          >
            <option value="">All classes</option>
            <option v-for="cls in classes" :key="cls.id" :value="cls.id">
              {{ cls.name }}
            </option>
          </select>
        </div>
      </div>

      <div v-if="loading" class="flex items-center justify-center py-14 text-slate-500">
        <Loader2 class="h-5 w-5 animate-spin mr-2 text-blue-600" />
        Generating daily report...
      </div>

      <template v-else-if="dailyReport">
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div class="rounded-2xl border border-slate-200 bg-white p-4">
            <p class="text-xs font-medium text-slate-500">Total</p>
            <p class="mt-1 text-2xl font-bold text-slate-900">{{ dailyReport.summary.total }}</p>
          </div>
          <div class="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
            <p class="text-xs font-medium text-emerald-700">Present</p>
            <p class="mt-1 text-2xl font-bold text-emerald-900">{{ dailyReport.summary.present }}</p>
          </div>
          <div class="rounded-2xl border border-red-100 bg-red-50/60 p-4">
            <p class="text-xs font-medium text-red-700">Absent</p>
            <p class="mt-1 text-2xl font-bold text-red-900">{{ dailyReport.summary.absent }}</p>
          </div>
          <div class="rounded-2xl border border-amber-100 bg-amber-50/60 p-4">
            <p class="text-xs font-medium text-amber-700">Late</p>
            <p class="mt-1 text-2xl font-bold text-amber-900">{{ dailyReport.summary.late }}</p>
          </div>
          <div class="rounded-2xl border border-blue-100 bg-blue-50/60 p-4 col-span-2 sm:col-span-1">
            <p class="text-xs font-medium text-blue-700">Rate</p>
            <p class="mt-1 text-2xl font-bold text-blue-900">{{ dailyReport.summary.attendance_rate }}%</p>
          </div>
        </div>

        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th class="px-5 py-3.5">Student</th>
                  <th class="px-5 py-3.5">Class</th>
                  <th class="px-5 py-3.5">Status</th>
                  <th class="px-5 py-3.5">Note</th>
                  <th class="px-5 py-3.5">Marked By</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr v-for="row in dailyReport.records" :key="row.id" class="hover:bg-slate-50/60">
                  <td class="px-5 py-3">
                    <p class="font-medium text-slate-900">{{ row.student_name }}</p>
                    <p class="text-xs text-slate-500">{{ row.student_code }}</p>
                  </td>
                  <td class="px-5 py-3 text-slate-700">{{ row.class_name }}</td>
                  <td class="px-5 py-3"><StatusBadge :variant="row.status" /></td>
                  <td class="px-5 py-3 text-slate-600">{{ row.note || '—' }}</td>
                  <td class="px-5 py-3 text-xs text-slate-500">{{ row.marked_by_name || '—' }}</td>
                </tr>
                <tr v-if="!dailyReport.records.length">
                  <td colspan="5" class="px-5 py-12 text-center text-sm text-slate-500">
                    No attendance recorded for {{ dailyDate }}.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </template>
    </template>

    <!-- MONTHLY REPORT -->
    <template v-else-if="activeTab === 'monthly'">
      <div class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <div>
          <label class="block text-xs font-semibold text-slate-500 uppercase mb-1.5">Month</label>
          <input
            v-model="monthlyValue"
            type="month"
            @change="loadActiveReport"
            class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-500 uppercase mb-1.5">Class</label>
          <select
            v-model="monthlyClass"
            @change="loadActiveReport"
            class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
          >
            <option value="">All classes</option>
            <option v-for="cls in classes" :key="cls.id" :value="cls.id">
              {{ cls.name }}
            </option>
          </select>
        </div>
      </div>

      <div v-if="loading" class="flex items-center justify-center py-14 text-slate-500">
        <Loader2 class="h-5 w-5 animate-spin mr-2 text-blue-600" />
        Generating monthly matrix...
      </div>

      <template v-else-if="monthlyReport">
        <div class="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span class="font-semibold text-slate-800">Legend:</span>
          <span class="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">P = Present</span>
          <span class="rounded bg-red-50 px-2 py-0.5 font-semibold text-red-700">A = Absent</span>
          <span class="rounded bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">L = Late</span>
          <span class="rounded bg-sky-50 px-2 py-0.5 font-semibold text-sky-700">E = Permission</span>
          <span class="ml-auto font-semibold text-slate-900">
            Overall Rate: {{ monthlyReport.summary.attendance_rate }}%
          </span>
        </div>

        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-50/90 text-slate-500 border-b border-slate-200">
                <tr>
                  <th class="sticky left-0 z-10 bg-slate-50 px-4 py-3 font-semibold min-w-[160px] border-r border-slate-200">
                    Student
                  </th>
                  <th
                    v-for="day in monthlyReport.days"
                    :key="day"
                    class="px-1.5 py-3 text-center font-semibold min-w-[28px]"
                  >
                    {{ day.slice(8) }}
                  </th>
                  <th class="px-2.5 py-3 text-center font-semibold text-emerald-700 border-l border-slate-200">P</th>
                  <th class="px-2.5 py-3 text-center font-semibold text-red-700">A</th>
                  <th class="px-2.5 py-3 text-center font-semibold text-amber-700">L</th>
                  <th class="px-2.5 py-3 text-center font-semibold text-sky-700">E</th>
                  <th class="px-3 py-3 text-right font-semibold text-slate-800">Rate</th>
                </tr>
              </thead>

              <tbody class="divide-y divide-slate-100">
                <tr v-for="row in monthlyReport.rows" :key="row.student_id">
                  <td class="sticky left-0 z-10 bg-white px-4 py-2.5 border-r border-slate-200">
                    <p class="font-medium text-slate-900 truncate">{{ row.student_name }}</p>
                    <p class="text-[11px] text-slate-400">{{ row.class_name }}</p>
                  </td>
                  <td
                    v-for="day in monthlyReport.days"
                    :key="day"
                    class="px-1 py-2 text-center font-bold"
                    :class="statusCellClass(row.daily[day])"
                  >
                    {{ statusShort(row.daily[day]) || '·' }}
                  </td>
                  <td class="px-2.5 py-2 text-center font-semibold text-emerald-700 border-l border-slate-200">
                    {{ row.present }}
                  </td>
                  <td class="px-2.5 py-2 text-center font-semibold text-red-700">
                    {{ row.absent }}
                  </td>
                  <td class="px-2.5 py-2 text-center font-semibold text-amber-700">
                    {{ row.late }}
                  </td>
                  <td class="px-2.5 py-2 text-center font-semibold text-sky-700">
                    {{ row.permission }}
                  </td>
                  <td class="px-3 py-2 text-right font-bold text-slate-900">
                    {{ row.attendance_rate }}%
                  </td>
                </tr>

                <tr v-if="!monthlyReport.rows.length">
                  <td
                    :colspan="monthlyReport.days.length + 6"
                    class="px-5 py-12 text-center text-sm text-slate-500"
                  >
                    No students found for this report.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </template>
    </template>

    <!-- STUDENT ATTENDANCE PERCENTAGE -->
    <template v-else-if="activeTab === 'students'">
      <div class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div class="relative">
          <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            v-model="studentSearch"
            type="text"
            placeholder="Filter student..."
            class="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>

        <select
          v-model="rangeClass"
          @change="loadActiveReport"
          class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
        >
          <option value="">All classes</option>
          <option v-for="cls in classes" :key="cls.id" :value="cls.id">
            {{ cls.name }}
          </option>
        </select>

        <input
          v-model="rangeStart"
          type="date"
          @change="loadActiveReport"
          class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
        />

        <input
          v-model="rangeEnd"
          type="date"
          @change="loadActiveReport"
          class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
        />
      </div>

      <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div v-if="loading" class="flex items-center justify-center py-14 text-slate-500">
          <Loader2 class="h-5 w-5 animate-spin mr-2 text-blue-600" />
          Calculating percentages...
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th class="px-5 py-3.5">Student</th>
                <th class="px-5 py-3.5">Class</th>
                <th class="px-4 py-3.5 text-center">P</th>
                <th class="px-4 py-3.5 text-center">A</th>
                <th class="px-4 py-3.5 text-center">L</th>
                <th class="px-4 py-3.5 text-center">E</th>
                <th class="px-4 py-3.5 text-center">Total</th>
                <th class="px-5 py-3.5 w-48">Attendance Rate</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr
                v-for="row in filteredStudentRows"
                :key="row.student_id"
                class="hover:bg-slate-50/60"
              >
                <td class="px-5 py-3">
                  <p class="font-medium text-slate-900">{{ row.student_name }}</p>
                  <p class="text-xs text-slate-500">{{ row.student_code }}</p>
                </td>
                <td class="px-5 py-3 text-slate-700">{{ row.class_name }}</td>
                <td class="px-4 py-3 text-center font-semibold text-emerald-700">{{ row.present }}</td>
                <td class="px-4 py-3 text-center font-semibold text-red-700">{{ row.absent }}</td>
                <td class="px-4 py-3 text-center font-semibold text-amber-700">{{ row.late }}</td>
                <td class="px-4 py-3 text-center font-semibold text-sky-700">{{ row.permission }}</td>
                <td class="px-4 py-3 text-center text-slate-600">{{ row.total }}</td>
                <td class="px-5 py-3">
                  <div class="flex items-center gap-2.5">
                    <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        class="h-full rounded-full transition-all"
                        :class="rateBarClass(row.attendance_rate)"
                        :style="{ width: `${row.attendance_rate}%` }"
                      />
                    </div>
                    <span class="w-12 text-right text-xs font-bold text-slate-900">
                      {{ row.attendance_rate }}%
                    </span>
                  </div>
                </td>
              </tr>
              <tr v-if="!filteredStudentRows.length">
                <td colspan="8" class="px-5 py-12 text-center text-sm text-slate-500">
                  No student records found for this filter.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- CLASS ATTENDANCE STATISTICS -->
    <template v-else>
      <div class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <div>
          <label class="block text-xs font-semibold text-slate-500 uppercase mb-1.5">Start date</label>
          <input
            v-model="rangeStart"
            type="date"
            @change="loadActiveReport"
            class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-500 uppercase mb-1.5">End date</label>
          <input
            v-model="rangeEnd"
            type="date"
            @change="loadActiveReport"
            class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>
      </div>

      <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div v-if="loading" class="flex items-center justify-center py-14 text-slate-500">
          <Loader2 class="h-5 w-5 animate-spin mr-2 text-blue-600" />
          Loading class statistics...
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th class="px-5 py-3.5">Class</th>
                <th class="px-5 py-3.5">Teacher</th>
                <th class="px-4 py-3.5 text-center">Students</th>
                <th class="px-4 py-3.5 text-center">Days</th>
                <th class="px-4 py-3.5 text-center">P</th>
                <th class="px-4 py-3.5 text-center">A</th>
                <th class="px-4 py-3.5 text-center">L</th>
                <th class="px-4 py-3.5 text-center">E</th>
                <th class="px-5 py-3.5 w-48">Attendance Rate</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr
                v-for="row in classRows"
                :key="row.class_id"
                class="hover:bg-slate-50/60"
              >
                <td class="px-5 py-3.5">
                  <p class="font-medium text-slate-900">{{ row.class_name }}</p>
                  <p class="text-xs text-slate-500">{{ row.academic_year || '—' }}</p>
                </td>
                <td class="px-5 py-3.5 text-slate-700">{{ row.teacher_name || 'Unassigned' }}</td>
                <td class="px-4 py-3.5 text-center font-medium text-slate-900">{{ row.active_students }}</td>
                <td class="px-4 py-3.5 text-center text-slate-600">{{ row.recorded_days }}</td>
                <td class="px-4 py-3.5 text-center font-semibold text-emerald-700">{{ row.present }}</td>
                <td class="px-4 py-3.5 text-center font-semibold text-red-700">{{ row.absent }}</td>
                <td class="px-4 py-3.5 text-center font-semibold text-amber-700">{{ row.late }}</td>
                <td class="px-4 py-3.5 text-center font-semibold text-sky-700">{{ row.permission }}</td>
                <td class="px-5 py-3.5">
                  <div class="flex items-center gap-2.5">
                    <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        class="h-full rounded-full transition-all"
                        :class="rateBarClass(row.attendance_rate)"
                        :style="{ width: `${row.attendance_rate}%` }"
                      />
                    </div>
                    <span class="w-12 text-right text-xs font-bold text-slate-900">
                      {{ row.attendance_rate }}%
                    </span>
                  </div>
                </td>
              </tr>
              <tr v-if="!classRows.length">
                <td colspan="9" class="px-5 py-12 text-center text-sm text-slate-500">
                  No class statistics available.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>
