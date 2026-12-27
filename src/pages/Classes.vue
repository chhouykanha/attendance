<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import { createClass, deleteClass, getClasses, updateClass } from '../service/class'
import { getUsers } from '../service/user'
import { assignStudentsToClass, getStudents } from '../service/student'
import { handleApiError } from '../utils/errors'
import type { AccountStatus, SchoolClass, Student, User } from '../types'
import {
  Plus,
  Search,
  Pencil,
  Power,
  Users,
  UserPlus,
  Loader2,
  Trash2,
} from 'lucide-vue-next'
import ModalDialog from '../components/ModalDialog.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusBadge from '../components/StatusBadge.vue'

const auth = useAuthStore()
const toast = useToastStore()

const classes = ref<SchoolClass[]>([])
const teachers = ref<User[]>([])
const allStudents = ref<Student[]>([])
const loading = ref(false)
const saving = ref(false)

const search = ref('')
const statusFilter = ref('')
const page = ref(1)
const pageSize = 9

const modalOpen = ref(false)
const editingClass = ref<SchoolClass | null>(null)

const assignModalOpen = ref(false)
const assigningClass = ref<SchoolClass | null>(null)
const studentSearch = ref('')
const selectedStudentIds = ref<string[]>([])

const form = reactive({
  name: '',
  academic_year: `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
  teacher_id: '',
  status: 'active' as AccountStatus,
})

const filteredClasses = computed(() => {
  const q = search.value.trim().toLowerCase()
  return classes.value.filter(cls => {
    if (statusFilter.value && cls.status !== statusFilter.value) return false
    if (q) {
      return (
        cls.name.toLowerCase().includes(q) ||
        (cls.academic_year || '').toLowerCase().includes(q) ||
        (cls.teacher_name || '').toLowerCase().includes(q)
      )
    }
    return true
  })
})

const paginatedClasses = computed(() => {
  const start = (page.value - 1) * pageSize
  return filteredClasses.value.slice(start, start + pageSize)
})

const candidateStudents = computed(() => {
  const q = studentSearch.value.trim().toLowerCase()
  return allStudents.value.filter(s => {
    if (s.status !== 'active') return false
    if (q) {
      return (
        s.name.toLowerCase().includes(q) ||
        s.student_code.toLowerCase().includes(q)
      )
    }
    return true
  })
})

watch([search, statusFilter], () => {
  page.value = 1
})

async function loadData() {
  if (!auth.token) return
  loading.value = true
  try {
    const classPromise = getClasses(auth.token, auth.isAdmin)
    if (auth.isAdmin) {
      const [classData, userData, studentData] = await Promise.all([
        classPromise,
        getUsers(auth.token),
        getStudents(auth.token),
      ])
      classes.value = classData
      teachers.value = userData.filter(u => u.status === 'active')
      allStudents.value = studentData
    } else {
      classes.value = await classPromise
    }
  } catch (error) {
    handleApiError(error, 'Failed to load classes')
  } finally {
    loading.value = false
  }
}

function openCreateModal() {
  editingClass.value = null
  form.name = ''
  form.academic_year = `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`
  form.teacher_id = ''
  form.status = 'active'
  modalOpen.value = true
}

function openEditModal(cls: SchoolClass) {
  editingClass.value = cls
  form.name = cls.name
  form.academic_year = cls.academic_year || ''
  form.teacher_id = cls.teacher_id || ''
  form.status = cls.status
  modalOpen.value = true
}

async function submitForm() {
  if (!auth.token) return
  if (!form.name.trim()) {
    toast.error('Class name is required')
    return
  }

  saving.value = true
  try {
    if (editingClass.value) {
      await updateClass(auth.token, {
        id: editingClass.value.id,
        name: form.name.trim(),
        academic_year: form.academic_year.trim(),
        teacher_id: form.teacher_id,
        status: form.status,
      })
      toast.success('Class updated successfully')
    } else {
      await createClass(auth.token, {
        name: form.name.trim(),
        academic_year: form.academic_year.trim(),
        teacher_id: form.teacher_id,
      })
      toast.success('Class created successfully')
    }
    modalOpen.value = false
    await loadData()
  } catch (error) {
    handleApiError(error, 'Unable to save class')
  } finally {
    saving.value = false
  }
}

async function toggleStatus(cls: SchoolClass) {
  if (!auth.token) return
  const nextStatus: AccountStatus = cls.status === 'active' ? 'inactive' : 'active'
  try {
    await updateClass(auth.token, { id: cls.id, status: nextStatus })
    toast.success(`Class ${nextStatus === 'active' ? 'activated' : 'deactivated'}`)
    await loadData()
  } catch (error) {
    handleApiError(error, 'Unable to update class status')
  }
}

async function removeClass(cls: SchoolClass) {
  if (!auth.token) return
  if (!window.confirm(`Delete ${cls.name}? This cannot be undone.`)) return
  try {
    await deleteClass(auth.token, cls.id)
    toast.success('Class deleted successfully')
    await loadData()
  } catch (error) {
    handleApiError(error, 'Unable to delete class')
  }
}

function openAssignStudentsModal(cls: SchoolClass) {
  assigningClass.value = cls
  studentSearch.value = ''
  selectedStudentIds.value = allStudents.value
    .filter(s => s.class_id === cls.id && s.status === 'active')
    .map(s => s.id)
  assignModalOpen.value = true
}

function toggleStudent(id: string) {
  if (selectedStudentIds.value.includes(id)) {
    selectedStudentIds.value = selectedStudentIds.value.filter(i => i !== id)
  } else {
    selectedStudentIds.value.push(id)
  }
}

async function submitAssignStudents() {
  if (!auth.token || !assigningClass.value || !selectedStudentIds.value.length) {
    toast.error('Please select at least one student')
    return
  }

  saving.value = true
  try {
    const res = await assignStudentsToClass(
      auth.token,
      assigningClass.value.id,
      selectedStudentIds.value,
    )
    toast.success(`Assigned ${res.updated} student(s) to ${assigningClass.value.name}`)
    assignModalOpen.value = false
    await loadData()
  } catch (error) {
    handleApiError(error, 'Unable to assign students')
  } finally {
    saving.value = false
  }
}

onMounted(loadData)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Classes</h2>
        <p class="text-sm text-slate-500 mt-0.5">
          {{
            auth.isAdmin
              ? 'Create classes, assign teachers, and enroll students'
              : 'View your assigned classes and create classes assigned to you'
          }}
        </p>
      </div>

      <button
        @click="openCreateModal"
        class="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
      >
        <Plus class="h-4 w-4" />
        Create Class
      </button>
    </div>

    <!-- Filters -->
    <div class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
      <div class="relative">
        <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          v-model="search"
          type="text"
          placeholder="Search class name, year, teacher..."
          class="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
        />
      </div>

      <select
        v-if="auth.isAdmin"
        v-model="statusFilter"
        class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
      >
        <option value="">All statuses</option>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
      </select>
    </div>

    <!-- Cards Grid -->
    <div v-if="loading" class="flex items-center justify-center py-14 text-slate-500">
      <Loader2 class="h-5 w-5 animate-spin mr-2 text-blue-600" />
      Loading classes...
    </div>

    <template v-else>
      <div v-if="paginatedClasses.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="cls in paginatedClasses"
          :key="cls.id"
          class="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:shadow-sm transition-shadow"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <h3 class="text-base font-bold text-slate-900 truncate">{{ cls.name }}</h3>
              <p class="text-xs text-slate-500 mt-0.5">
                {{ cls.academic_year || 'No academic year' }}
              </p>
            </div>
            <StatusBadge :variant="cls.status" />
          </div>

          <div class="mt-4 space-y-2 text-sm">
            <div class="flex items-center justify-between text-slate-600">
              <span class="text-slate-400">Teacher</span>
              <span class="font-medium text-slate-800 truncate ml-2">
                {{ cls.teacher_name || 'Unassigned' }}
              </span>
            </div>

            <div class="flex items-center justify-between text-slate-600">
              <span class="text-slate-400">Active students</span>
              <span class="inline-flex items-center gap-1 font-semibold text-slate-900">
                <Users class="h-3.5 w-3.5 text-slate-400" />
                {{ cls.student_count ?? 0 }}
              </span>
            </div>
          </div>

          <div
            v-if="auth.isAdmin"
            class="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4"
          >
            <button
              @click="openEditModal(cls)"
              class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Pencil class="h-3.5 w-3.5" />
              Edit
            </button>

            <button
              v-if="cls.status === 'active'"
              @click="openAssignStudentsModal(cls)"
              class="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
            >
              <UserPlus class="h-3.5 w-3.5" />
              Students
            </button>

            <button
              @click="toggleStatus(cls)"
              class="ml-auto inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
              :class="
                cls.status === 'active'
                  ? 'border-red-200 text-red-700 hover:bg-red-50'
                  : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
              "
            >
              <Power class="h-3.5 w-3.5" />
              {{ cls.status === 'active' ? 'Deactivate' : 'Activate' }}
            </button>

            <button
              @click="removeClass(cls)"
              class="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
              title="Delete class"
            >
              <Trash2 class="h-3.5 w-3.5" />
              Delete
            </button>
          </div>
        </div>
      </div>

      <div
        v-else
        class="rounded-2xl border border-dashed border-slate-200 bg-white py-14 text-center text-sm text-slate-500"
      >
        No classes match your search.
      </div>

      <div v-if="filteredClasses.length > pageSize" class="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <PaginationBar
          v-model:page="page"
          :page-size="pageSize"
          :total="filteredClasses.length"
        />
      </div>
    </template>

    <!-- Create / Edit Class Modal -->
    <ModalDialog
      :open="modalOpen"
      :title="editingClass ? 'Edit Class' : 'Create New Class'"
      @close="modalOpen = false"
    >
      <form id="class-form" @submit.prevent="submitForm" class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1.5">Class name</label>
          <input
            v-model="form.name"
            type="text"
            required
            placeholder="e.g. Grade 10A"
            class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1.5">Academic year</label>
          <input
            v-model="form.academic_year"
            type="text"
            placeholder="e.g. 2026-2027"
            class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <div v-if="auth.isAdmin">
          <label class="block text-sm font-medium text-slate-700 mb-1.5">Assigned teacher</label>
          <select
            v-model="form.teacher_id"
            class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            <option value="">Unassigned</option>
            <option v-for="t in teachers" :key="t.id" :value="t.id">
              {{ t.name }} ({{ t.role.replace('_', ' ') }})
            </option>
          </select>
        </div>

        <div v-if="editingClass">
          <label class="block text-sm font-medium text-slate-700 mb-1.5">Status</label>
          <select
            v-model="form.status"
            class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </form>

      <template #footer>
        <button
          type="button"
          @click="modalOpen = false"
          class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="class-form"
          :disabled="saving"
          class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <Loader2 v-if="saving" class="h-4 w-4 animate-spin" />
          {{ editingClass ? 'Save Changes' : 'Create Class' }}
        </button>
      </template>
    </ModalDialog>

    <!-- Assign Students Modal -->
    <ModalDialog
      :open="assignModalOpen"
      :title="`Assign Students — ${assigningClass?.name || ''}`"
      description="Select active students to enroll in this class."
      @close="assignModalOpen = false"
    >
      <div class="space-y-3">
        <div class="relative">
          <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            v-model="studentSearch"
            type="text"
            placeholder="Search students..."
            class="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>

        <p class="text-xs text-slate-500">
          {{ selectedStudentIds.length }} student(s) selected
        </p>

        <div class="max-h-72 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200">
          <label
            v-for="student in candidateStudents"
            :key="student.id"
            class="flex items-center gap-3 px-3.5 py-2.5 text-sm hover:bg-slate-50 cursor-pointer"
          >
            <input
              type="checkbox"
              :checked="selectedStudentIds.includes(student.id)"
              @change="toggleStudent(student.id)"
              class="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <div class="min-w-0 flex-1">
              <p class="font-medium text-slate-900 truncate">{{ student.name }}</p>
              <p class="text-xs text-slate-500">{{ student.student_code }}</p>
            </div>
            <span
              v-if="student.class_id === assigningClass?.id"
              class="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
            >
              Enrolled
            </span>
          </label>

          <p
            v-if="!candidateStudents.length"
            class="px-4 py-8 text-center text-sm text-slate-500"
          >
            No active students found.
          </p>
        </div>
      </div>

      <template #footer>
        <button
          type="button"
          @click="assignModalOpen = false"
          class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          @click="submitAssignStudents"
          :disabled="saving || !selectedStudentIds.length"
          class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <Loader2 v-if="saving" class="h-4 w-4 animate-spin" />
          Save Enrollment
        </button>
      </template>
    </ModalDialog>
  </div>
</template>
