<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import { getClasses } from '../service/class'
import { getStudents } from '../service/student'
import { getAttendanceList, saveAttendance } from '../service/attendance'
import { handleApiError } from '../utils/errors'
import type {
  AttendanceEntry,
  AttendanceStatus,
  SchoolClass,
  Student,
} from '../types'
import {
  ClipboardCheck,
  History,
  Save,
  Loader2,
  Search,
  Pencil,
  Info,
} from 'lucide-vue-next'
import StatusBadge from '../components/StatusBadge.vue'
import PaginationBar from '../components/PaginationBar.vue'

const auth = useAuthStore()
const toast = useToastStore()

const activeTab = ref<'mark' | 'history'>('mark')

const classes = ref<SchoolClass[]>([])
const students = ref<Student[]>([])
const loadingBase = ref(false)

// Daily marking state
const selectedClass = ref('')
const selectedDate = ref(new Date().toLocaleDateString('en-CA'))
const records = ref<Record<string, AttendanceStatus | undefined>>({})
const notes = ref<Record<string, string>>({})
const loadingDay = ref(false)
const saving = ref(false)
const isEditingExisting = ref(false)

// History state
const historyRows = ref<AttendanceEntry[]>([])
const loadingHistory = ref(false)
const historyClass = ref('')
const historyStartDate = ref('')
const historyEndDate = ref('')
const historySearch = ref('')
const historyPage = ref(1)
const historyPageSize = 15

const STATUS_OPTIONS: {
  value: AttendanceStatus
  label: string
  activeClass: string
}[] = [
  {
    value: 'present',
    label: 'Present',
    activeClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
  },
  {
    value: 'absent',
    label: 'Absent',
    activeClass: 'bg-red-600 text-white border-red-600 shadow-xs',
  },
  {
    value: 'late',
    label: 'Late',
    activeClass: 'bg-amber-500 text-white border-amber-500 shadow-xs',
  },
  {
    value: 'permission',
    label: 'Permission',
    activeClass: 'bg-sky-600 text-white border-sky-600 shadow-xs',
  },
]

const activeClassStudents = computed(() =>
  students.value.filter(
    s => s.class_id === selectedClass.value && s.status === 'active',
  ),
)

const daySummary = computed(() => {
  const summary = {
    present: 0,
    absent: 0,
    late: 0,
    permission: 0,
    unmarked: 0,
  }
  activeClassStudents.value.forEach(s => {
    const st = records.value[s.id]
    if (!st) summary.unmarked++
    else summary[st]++
  })
  return summary
})

const filteredHistory = computed(() => {
  const q = historySearch.value.trim().toLowerCase()
  if (!q) return historyRows.value
  return historyRows.value.filter(
    row =>
      row.student_name.toLowerCase().includes(q) ||
      row.student_code.toLowerCase().includes(q) ||
      row.class_name.toLowerCase().includes(q) ||
      row.note.toLowerCase().includes(q),
  )
})

const paginatedHistory = computed(() => {
  const start = (historyPage.value - 1) * historyPageSize
  return filteredHistory.value.slice(start, start + historyPageSize)
})

watch(historySearch, () => {
  historyPage.value = 1
})

async function loadBaseData() {
  if (!auth.token) return
  loadingBase.value = true
  try {
    const [classData, studentData] = await Promise.all([
      getClasses(auth.token, false),
      getStudents(auth.token),
    ])
    classes.value = classData
    students.value = studentData
    if (!selectedClass.value && classData.length > 0 && classData[0]) {
      selectedClass.value = classData[0].id
    }
  } catch (error) {
    handleApiError(error, 'Failed to load classes and students')
  } finally {
    loadingBase.value = false
  }
}

async function loadDayAttendance() {
  if (!auth.token || !selectedClass.value || !selectedDate.value) {
    records.value = {}
    notes.value = {}
    isEditingExisting.value = false
    return
  }

  loadingDay.value = true
  try {
    const existing = await getAttendanceList(auth.token, {
      class_id: selectedClass.value,
      date: selectedDate.value,
    })

    const nextRecords: Record<string, AttendanceStatus | undefined> = {}
    const nextNotes: Record<string, string> = {}

    existing.forEach(entry => {
      nextRecords[entry.student_id] = entry.status
      nextNotes[entry.student_id] = entry.note || ''
    })

    records.value = nextRecords
    notes.value = nextNotes
    isEditingExisting.value = existing.length > 0
  } catch (error) {
    handleApiError(error, 'Failed to load existing attendance')
  } finally {
    loadingDay.value = false
  }
}

watch([selectedClass, selectedDate], () => {
  loadDayAttendance()
})

function setStatus(studentId: string, status: AttendanceStatus) {
  records.value[studentId] = status
}

function markAll(status: AttendanceStatus) {
  activeClassStudents.value.forEach(student => {
    records.value[student.id] = status
  })
}

async function submitAttendance() {
  if (!auth.token || !selectedClass.value || !selectedDate.value) return

  if (!activeClassStudents.value.length) {
    toast.error('No active students found in this class')
    return
  }

  const missing = activeClassStudents.value.filter(s => !records.value[s.id])
  if (missing.length > 0) {
    toast.error(`Please mark attendance for all ${missing.length} remaining student(s)`)
    return
  }

  saving.value = true
  try {
    const result = await saveAttendance(auth.token, {
      class_id: selectedClass.value,
      date: selectedDate.value,
      records: activeClassStudents.value.map(student => ({
        student_id: student.id,
        status: records.value[student.id] as AttendanceStatus,
        note: notes.value[student.id] || '',
      })),
    })

    isEditingExisting.value = true
    toast.success(
      `Saved attendance for ${result.saved} student(s) on ${result.date}`,
    )
  } catch (error) {
    handleApiError(error, 'Unable to save attendance')
  } finally {
    saving.value = false
  }
}

async function loadHistory() {
  if (!auth.token) return
  loadingHistory.value = true
  historyPage.value = 1
  try {
    historyRows.value = await getAttendanceList(auth.token, {
      class_id: historyClass.value || undefined,
      start_date: historyStartDate.value || undefined,
      end_date: historyEndDate.value || undefined,
    })
  } catch (error) {
    handleApiError(error, 'Failed to load attendance history')
  } finally {
    loadingHistory.value = false
  }
}

function editFromHistory(entry: AttendanceEntry) {
  selectedClass.value = entry.class_id
  selectedDate.value = entry.date
  activeTab.value = 'mark'
}

function switchTab(tab: 'mark' | 'history') {
  activeTab.value = tab
  if (tab === 'history' && !historyRows.value.length) {
    loadHistory()
  }
}

onMounted(async () => {
  // Default history range: last 30 days
  const end = new Date()
  const start = new Date()
  start.setDate(end.getDate() - 30)
  historyEndDate.value = end.toLocaleDateString('en-CA')
  historyStartDate.value = start.toLocaleDateString('en-CA')

  await loadBaseData()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Attendance Management</h2>
        <p class="text-sm text-slate-500 mt-0.5">
          Record daily attendance, update existing entries, and browse history
        </p>
      </div>

      <!-- Tab Switcher -->
      <div class="inline-flex rounded-xl border border-slate-200 bg-white p-1 self-start">
        <button
          @click="switchTab('mark')"
          class="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors"
          :class="
            activeTab === 'mark'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          "
        >
          <ClipboardCheck class="h-4 w-4" />
          Daily Attendance
        </button>
        <button
          @click="switchTab('history')"
          class="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors"
          :class="
            activeTab === 'history'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          "
        >
          <History class="h-4 w-4" />
          History
        </button>
      </div>
    </div>

    <!-- TAB 1: DAILY ATTENDANCE -->
    <template v-if="activeTab === 'mark'">
      <div class="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1.5">Class</label>
          <select
            v-model="selectedClass"
            class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
          >
            <option value="">Choose class</option>
            <option v-for="cls in classes" :key="cls.id" :value="cls.id">
              {{ cls.name }} {{ cls.academic_year ? `(${cls.academic_year})` : '' }}
            </option>
          </select>
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1.5">Attendance date</label>
          <input
            v-model="selectedDate"
            type="date"
            class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>
      </div>

      <div
        v-if="loadingBase || loadingDay"
        class="flex items-center justify-center py-14 text-slate-500"
      >
        <Loader2 class="h-5 w-5 animate-spin mr-2 text-blue-600" />
        Loading attendance sheet...
      </div>

      <div
        v-else-if="!selectedClass"
        class="rounded-2xl border border-dashed border-slate-200 bg-white py-14 text-center text-sm text-slate-500"
      >
        Select an active class to record or edit attendance.
      </div>

      <div
        v-else-if="!activeClassStudents.length"
        class="rounded-2xl border border-dashed border-slate-200 bg-white py-14 text-center text-sm text-slate-500"
      >
        No active students are enrolled in this class yet.
      </div>

      <div v-else class="space-y-4">
        <div
          v-if="isEditingExisting"
          class="flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-sm text-blue-800"
        >
          <Info class="h-4 w-4 shrink-0 text-blue-600" />
          <span>
            Showing previously saved attendance for <strong>{{ selectedDate }}</strong>. Changes will update existing records.
          </span>
        </div>

        <!-- Summary & Quick Actions -->
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span class="rounded-full bg-emerald-50 text-emerald-700 px-3 py-1">
              Present: {{ daySummary.present }}
            </span>
            <span class="rounded-full bg-red-50 text-red-700 px-3 py-1">
              Absent: {{ daySummary.absent }}
            </span>
            <span class="rounded-full bg-amber-50 text-amber-700 px-3 py-1">
              Late: {{ daySummary.late }}
            </span>
            <span class="rounded-full bg-sky-50 text-sky-700 px-3 py-1">
              Permission: {{ daySummary.permission }}
            </span>
            <span
              v-if="daySummary.unmarked > 0"
              class="rounded-full bg-slate-100 text-slate-600 px-3 py-1"
            >
              Unmarked: {{ daySummary.unmarked }}
            </span>
          </div>

          <div class="flex flex-wrap gap-2">
            <button
              @click="markAll('present')"
              class="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              All Present
            </button>
            <button
              @click="markAll('absent')"
              class="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              All Absent
            </button>
            <button
              @click="markAll('late')"
              class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100"
            >
              All Late
            </button>
            <button
              @click="markAll('permission')"
              class="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
            >
              All Permission
            </button>
          </div>
        </div>

        <!-- Student Rows -->
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
          <div
            v-for="(student, index) in activeClassStudents"
            :key="student.id"
            class="p-4 flex flex-col xl:flex-row xl:items-center gap-3 hover:bg-slate-50/50 transition-colors"
          >
            <div class="flex items-center gap-3 xl:w-64 shrink-0">
              <span class="w-6 text-xs font-medium text-slate-400">
                {{ index + 1 }}.
              </span>
              <div class="min-w-0">
                <p class="font-medium text-slate-900 truncate">{{ student.name }}</p>
                <p class="text-xs text-slate-500">{{ student.student_code }}</p>
              </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1">
              <button
                v-for="opt in STATUS_OPTIONS"
                :key="opt.value"
                type="button"
                @click="setStatus(student.id, opt.value)"
                class="rounded-xl border px-3 py-2 text-xs font-semibold transition-all"
                :class="
                  records[student.id] === opt.value
                    ? opt.activeClass
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                "
              >
                {{ opt.label }}
              </button>
            </div>

            <input
              v-model="notes[student.id]"
              type="text"
              placeholder="Note (optional)"
              class="xl:w-48 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>
        </div>

        <div class="flex justify-end">
          <button
            @click="submitAttendance"
            :disabled="saving"
            class="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            <Loader2 v-if="saving" class="h-4 w-4 animate-spin" />
            <Save v-else class="h-4 w-4" />
            {{
              saving
                ? 'Saving...'
                : isEditingExisting
                  ? 'Update Attendance'
                  : 'Save Attendance'
            }}
          </button>
        </div>
      </div>
    </template>

    <!-- TAB 2: ATTENDANCE HISTORY -->
    <template v-else>
      <div class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div class="relative lg:col-span-2">
          <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            v-model="historySearch"
            type="text"
            placeholder="Search student, code, class, note..."
            class="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>

        <select
          v-model="historyClass"
          @change="loadHistory"
          class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
        >
          <option value="">All classes</option>
          <option v-for="cls in classes" :key="cls.id" :value="cls.id">
            {{ cls.name }}
          </option>
        </select>

        <input
          v-model="historyStartDate"
          type="date"
          @change="loadHistory"
          class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
        />

        <input
          v-model="historyEndDate"
          type="date"
          @change="loadHistory"
          class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
        />
      </div>

      <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div v-if="loadingHistory" class="flex items-center justify-center py-14 text-slate-500">
          <Loader2 class="h-5 w-5 animate-spin mr-2 text-blue-600" />
          Loading attendance history...
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th class="px-5 py-3.5">Date</th>
                <th class="px-5 py-3.5">Student</th>
                <th class="px-5 py-3.5">Class</th>
                <th class="px-5 py-3.5">Status</th>
                <th class="px-5 py-3.5">Note</th>
                <th class="px-5 py-3.5">Marked By</th>
                <th class="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>

            <tbody class="divide-y divide-slate-100">
              <tr
                v-for="row in paginatedHistory"
                :key="row.id"
                class="hover:bg-slate-50/70 transition-colors"
              >
                <td class="px-5 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                  {{ row.date }}
                </td>
                <td class="px-5 py-3.5">
                  <p class="font-medium text-slate-900">{{ row.student_name }}</p>
                  <p class="text-xs text-slate-500">{{ row.student_code }}</p>
                </td>
                <td class="px-5 py-3.5 text-slate-700">{{ row.class_name }}</td>
                <td class="px-5 py-3.5">
                  <StatusBadge :variant="row.status" />
                </td>
                <td class="px-5 py-3.5 text-slate-600 max-w-[200px] truncate">
                  {{ row.note || '—' }}
                </td>
                <td class="px-5 py-3.5 text-slate-500 text-xs">
                  {{ row.marked_by_name || '—' }}
                </td>
                <td class="px-5 py-3.5 text-right">
                  <button
                    @click="editFromHistory(row)"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Pencil class="h-3.5 w-3.5" />
                    Edit
                  </button>
                </td>
              </tr>

              <tr v-if="!filteredHistory.length">
                <td colspan="7" class="px-5 py-12 text-center text-sm text-slate-500">
                  No attendance records found for the selected filters.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <PaginationBar
          v-model:page="historyPage"
          :page-size="historyPageSize"
          :total="filteredHistory.length"
        />
      </div>
    </template>
  </div>
</template>
