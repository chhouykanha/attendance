<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { getStudents } from '../service/student'
import { getClasses } from '../service/class'
import { getDailyReport } from '../service/report'
import { handleApiError } from '../utils/errors'
import type { DailyReport, SchoolClass, Student } from '../types'
import {
  GraduationCap,
  BookOpen,
  ClipboardCheck,
  TrendingUp,
  UserCheck,
  UserX,
  Clock,
  FileCheck,
  ArrowRight,
  Loader2,
} from 'lucide-vue-next'
import StatusBadge from '../components/StatusBadge.vue'

const auth = useAuthStore()

const loading = ref(true)
const students = ref<Student[]>([])
const classes = ref<SchoolClass[]>([])
const todayReport = ref<DailyReport | null>(null)

const today = new Date().toLocaleDateString('en-CA')

const activeStudentsCount = computed(
  () => students.value.filter(s => s.status === 'active').length,
)

const activeClassesCount = computed(
  () => classes.value.filter(c => c.status === 'active').length,
)

const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
})

async function loadDashboard() {
  if (!auth.token) return
  loading.value = true

  try {
    const [studentData, classData, reportData] = await Promise.all([
      getStudents(auth.token),
      getClasses(auth.token, auth.isAdmin),
      getDailyReport(auth.token, { date: today }),
    ])

    students.value = studentData
    classes.value = classData
    todayReport.value = reportData
  } catch (error) {
    handleApiError(error, 'Failed to load dashboard data')
  } finally {
    loading.value = false
  }
}

onMounted(loadDashboard)
</script>

<template>
  <div class="space-y-6">
    <!-- Welcome Banner -->
    <div
      class="rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 p-6 sm:p-8 text-white shadow-sm"
    >
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p class="text-sm font-medium text-blue-100">
            {{ today }}
          </p>
          <h2 class="mt-1 text-2xl font-bold tracking-tight">
            {{ greeting }}, {{ auth.user?.name }}
          </h2>
          <p class="mt-1.5 text-sm text-blue-100 max-w-xl">
            {{
              auth.isTeacher
                ? 'Manage daily attendance and view reports for your assigned classes.'
                : 'Overview of active students, classes, and today’s attendance activity.'
            }}
          </p>
        </div>

        <router-link
          to="/attendance"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 shadow-sm hover:bg-blue-50 transition-colors shrink-0"
        >
          <ClipboardCheck class="h-4 w-4" />
          Take Attendance
        </router-link>
      </div>
    </div>

    <div v-if="loading" class="flex items-center justify-center py-16 text-slate-500">
      <Loader2 class="h-6 w-6 animate-spin mr-2 text-blue-600" />
      Loading overview...
    </div>

    <template v-else>
      <!-- KPI Grid -->
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div class="rounded-2xl border border-slate-200 bg-white p-5">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-slate-500">Active Students</span>
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <GraduationCap class="h-5 w-5" />
            </div>
          </div>
          <p class="mt-3 text-3xl font-bold text-slate-900">{{ activeStudentsCount }}</p>
          <p class="mt-1 text-xs text-slate-500">{{ students.length }} total enrolled</p>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-white p-5">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-slate-500">Active Classes</span>
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <BookOpen class="h-5 w-5" />
            </div>
          </div>
          <p class="mt-3 text-3xl font-bold text-slate-900">{{ activeClassesCount }}</p>
          <p class="mt-1 text-xs text-slate-500">
            {{ auth.isTeacher ? 'Assigned to you' : `${classes.length} total classes` }}
          </p>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-white p-5">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-slate-500">Marked Today</span>
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ClipboardCheck class="h-5 w-5" />
            </div>
          </div>
          <p class="mt-3 text-3xl font-bold text-slate-900">
            {{ todayReport?.summary.total ?? 0 }}
          </p>
          <p class="mt-1 text-xs text-slate-500">
            Records submitted for {{ today }}
          </p>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-white p-5">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-slate-500">Today's Rate</span>
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <TrendingUp class="h-5 w-5" />
            </div>
          </div>
          <p class="mt-3 text-3xl font-bold text-slate-900">
            {{ todayReport?.summary.attendance_rate ?? 0 }}%
          </p>
          <p class="mt-1 text-xs text-slate-500">Present + late ratio</p>
        </div>
      </div>

      <!-- Today Breakdown + Quick Actions -->
      <div class="grid gap-6 lg:grid-cols-3">
        <div class="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <div class="flex items-center justify-between mb-5">
            <div>
              <h3 class="text-base font-semibold text-slate-900">Today's Breakdown</h3>
              <p class="text-xs text-slate-500 mt-0.5">Attendance status summary for {{ today }}</p>
            </div>
            <router-link
              to="/reports"
              class="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              View reports
              <ArrowRight class="h-3.5 w-3.5" />
            </router-link>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div class="rounded-xl bg-emerald-50/70 border border-emerald-100 p-4">
              <div class="flex items-center gap-2 text-emerald-700">
                <UserCheck class="h-4 w-4" />
                <span class="text-xs font-semibold">Present</span>
              </div>
              <p class="mt-2 text-2xl font-bold text-emerald-900">
                {{ todayReport?.summary.present ?? 0 }}
              </p>
            </div>

            <div class="rounded-xl bg-red-50/70 border border-red-100 p-4">
              <div class="flex items-center gap-2 text-red-700">
                <UserX class="h-4 w-4" />
                <span class="text-xs font-semibold">Absent</span>
              </div>
              <p class="mt-2 text-2xl font-bold text-red-900">
                {{ todayReport?.summary.absent ?? 0 }}
              </p>
            </div>

            <div class="rounded-xl bg-amber-50/70 border border-amber-100 p-4">
              <div class="flex items-center gap-2 text-amber-700">
                <Clock class="h-4 w-4" />
                <span class="text-xs font-semibold">Late</span>
              </div>
              <p class="mt-2 text-2xl font-bold text-amber-900">
                {{ todayReport?.summary.late ?? 0 }}
              </p>
            </div>

            <div class="rounded-xl bg-sky-50/70 border border-sky-100 p-4">
              <div class="flex items-center gap-2 text-sky-700">
                <FileCheck class="h-4 w-4" />
                <span class="text-xs font-semibold">Permission</span>
              </div>
              <p class="mt-2 text-2xl font-bold text-sky-900">
                {{ todayReport?.summary.permission ?? 0 }}
              </p>
            </div>
          </div>

          <div v-if="todayReport && todayReport.records.length > 0">
            <h4 class="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Recent entries today
            </h4>
            <div class="divide-y divide-slate-100">
              <div
                v-for="record in todayReport.records.slice(0, 6)"
                :key="record.id"
                class="flex items-center justify-between py-2.5 text-sm"
              >
                <div class="min-w-0">
                  <p class="font-medium text-slate-900 truncate">{{ record.student_name }}</p>
                  <p class="text-xs text-slate-500">
                    {{ record.class_name }} · {{ record.student_code }}
                  </p>
                </div>
                <StatusBadge :variant="record.status" />
              </div>
            </div>
          </div>

          <div
            v-else
            class="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-8 text-center text-sm text-slate-500"
          >
            No attendance has been recorded today yet.
          </div>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div>
            <h3 class="text-base font-semibold text-slate-900">Classes Overview</h3>
            <p class="text-xs text-slate-500 mt-0.5">Active classes & enrollment</p>
          </div>

          <div v-if="classes.length" class="space-y-2.5">
            <div
              v-for="cls in classes.filter(c => c.status === 'active').slice(0, 6)"
              :key="cls.id"
              class="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-3"
            >
              <div class="min-w-0">
                <p class="text-sm font-semibold text-slate-900 truncate">{{ cls.name }}</p>
                <p class="text-xs text-slate-500 truncate">
                  {{ cls.teacher_name || 'Unassigned' }}
                  <span v-if="cls.academic_year"> · {{ cls.academic_year }}</span>
                </p>
              </div>
              <span
                class="ml-3 shrink-0 rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700"
              >
                {{ cls.student_count ?? 0 }}
              </span>
            </div>
          </div>

          <div
            v-else
            class="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500"
          >
            No active classes found.
          </div>

          <router-link
            to="/classes"
            class="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            View all classes
            <ArrowRight class="h-4 w-4" />
          </router-link>
        </div>
      </div>
    </template>
  </div>
</template>
