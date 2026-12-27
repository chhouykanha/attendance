<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import {
  assignStudentsToClass,
  createStudent,
  deleteStudent,
  getStudents,
  setStudentStatus,
  updateStudent,
} from '../service/student'
import { getClasses } from '../service/class'
import { handleApiError } from '../utils/errors'
import type { AccountStatus, SchoolClass, Student } from '../types'
import {
  Plus,
  Search,
  Pencil,
  Power,
  Loader2,
  ArrowRightLeft,
  Trash2,
} from 'lucide-vue-next'
import ModalDialog from '../components/ModalDialog.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusBadge from '../components/StatusBadge.vue'

const auth = useAuthStore()
const toast = useToastStore()

const students = ref<Student[]>([])
const classes = ref<SchoolClass[]>([])
const loading = ref(false)
const saving = ref(false)

const search = ref('')
const classFilter = ref('')
const statusFilter = ref('')
const page = ref(1)
const pageSize = 10

const selectedIds = ref<string[]>([])

const modalOpen = ref(false)
const editingStudent = ref<Student | null>(null)
const assignModalOpen = ref(false)
const targetClassId = ref('')

const form = reactive({
  student_code: '',
  name: '',
  gender: 'Male',
  date_of_birth: '',
  phone: '',
  class_id: '',
})

const activeClasses = computed(() =>
  classes.value.filter(c => c.status === 'active'),
)

const classNameMap = computed(() => {
  const map: Record<string, string> = {}
  classes.value.forEach(c => {
    map[c.id] = c.name
  })
  return map
})

const filteredStudents = computed(() => {
  const q = search.value.trim().toLowerCase()
  return students.value.filter(student => {
    if (classFilter.value && student.class_id !== classFilter.value) return false
    if (statusFilter.value && student.status !== statusFilter.value) return false
    if (q) {
      return (
        student.name.toLowerCase().includes(q) ||
        student.student_code.toLowerCase().includes(q) ||
        (student.phone || '').toLowerCase().includes(q)
      )
    }
    return true
  })
})

const paginatedStudents = computed(() => {
  const start = (page.value - 1) * pageSize
  return filteredStudents.value.slice(start, start + pageSize)
})

const allPageSelected = computed(() => {
  if (!paginatedStudents.value.length) return false
  return paginatedStudents.value.every(s => selectedIds.value.includes(s.id))
})

watch([search, classFilter, statusFilter], () => {
  page.value = 1
})

function togglePageSelection() {
  if (allPageSelected.value) {
    const pageIds = new Set(paginatedStudents.value.map(s => s.id))
    selectedIds.value = selectedIds.value.filter(id => !pageIds.has(id))
  } else {
    const merged = new Set([
      ...selectedIds.value,
      ...paginatedStudents.value.map(s => s.id),
    ])
    selectedIds.value = Array.from(merged)
  }
}

function toggleSelect(id: string) {
  if (selectedIds.value.includes(id)) {
    selectedIds.value = selectedIds.value.filter(item => item !== id)
  } else {
    selectedIds.value.push(id)
  }
}

async function loadData() {
  if (!auth.token) return
  loading.value = true
  try {
    const [studentData, classData] = await Promise.all([
      getStudents(auth.token),
      getClasses(auth.token, auth.isAdmin),
    ])
    students.value = studentData
    classes.value = classData
  } catch (error) {
    handleApiError(error, 'Failed to load students')
  } finally {
    loading.value = false
  }
}

function openCreateModal() {
  editingStudent.value = null
  form.student_code = ''
  form.name = ''
  form.gender = 'Male'
  form.date_of_birth = ''
  form.phone = ''
  form.class_id = activeClasses.value[0]?.id || ''
  modalOpen.value = true
}

function openEditModal(student: Student) {
  editingStudent.value = student
  form.student_code = student.student_code
  form.name = student.name
  form.gender = student.gender || 'Male'
  form.date_of_birth = student.date_of_birth || ''
  form.phone = student.phone || ''
  form.class_id = student.class_id
  modalOpen.value = true
}

async function submitForm() {
  if (!auth.token) return
  if (!form.student_code.trim() || !form.name.trim() || !form.class_id) {
    toast.error('Student code, name, and class are required')
    return
  }

  saving.value = true
  try {
    if (editingStudent.value) {
      await updateStudent(auth.token, {
        id: editingStudent.value.id,
        student_code: form.student_code.trim(),
        name: form.name.trim(),
        gender: form.gender,
        date_of_birth: form.date_of_birth,
        phone: form.phone.trim(),
        class_id: form.class_id,
      })
      toast.success('Student updated successfully')
    } else {
      await createStudent(auth.token, {
        student_code: form.student_code.trim(),
        name: form.name.trim(),
        gender: form.gender,
        date_of_birth: form.date_of_birth,
        phone: form.phone.trim(),
        class_id: form.class_id,
      })
      toast.success('Student created successfully')
    }
    modalOpen.value = false
    await loadData()
  } catch (error) {
    handleApiError(error, 'Unable to save student')
  } finally {
    saving.value = false
  }
}

async function toggleStudentStatus(student: Student) {
  if (!auth.token) return
  const nextStatus: AccountStatus = student.status === 'active' ? 'inactive' : 'active'
  try {
    await setStudentStatus(auth.token, student.id, nextStatus)
    toast.success(`Student ${nextStatus === 'active' ? 'activated' : 'deactivated'}`)
    await loadData()
  } catch (error) {
    handleApiError(error, 'Unable to update student status')
  }
}

async function removeStudent(student: Student) {
  if (!auth.token) return
  if (!window.confirm(`Delete ${student.name}? This cannot be undone.`)) return
  try {
    await deleteStudent(auth.token, student.id)
    selectedIds.value = selectedIds.value.filter(id => id !== student.id)
    toast.success('Student deleted successfully')
    await loadData()
  } catch (error) {
    handleApiError(error, 'Unable to delete student')
  }
}

function openAssignModal() {
  if (!selectedIds.value.length) return
  targetClassId.value = activeClasses.value[0]?.id || ''
  assignModalOpen.value = true
}

async function submitAssign() {
  if (!auth.token || !targetClassId.value || !selectedIds.value.length) return
  saving.value = true
  try {
    const result = await assignStudentsToClass(
      auth.token,
      targetClassId.value,
      selectedIds.value,
    )
    toast.success(`Assigned ${result.updated} student(s) to class`)
    selectedIds.value = []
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
        <h2 class="text-xl font-bold text-slate-900">Students</h2>
        <p class="text-sm text-slate-500 mt-0.5">
          {{
            auth.isAdmin
              ? 'Create, edit, deactivate, and assign students to classes'
              : 'View students in your assigned classes and add students to those classes'
          }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          v-if="auth.isAdmin && selectedIds.length > 0"
          @click="openAssignModal"
          class="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
        >
          <ArrowRightLeft class="h-4 w-4" />
          Assign {{ selectedIds.length }} to Class
        </button>

        <button
          :disabled="!activeClasses.length"
          @click="openCreateModal"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          :title="activeClasses.length ? 'Add a student' : 'Create or activate a class first'"
        >
          <Plus class="h-4 w-4" />
          Add Student
        </button>
      </div>
    </div>

    <!-- Filters -->
    <div class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
      <div class="relative">
        <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          v-model="search"
          type="text"
          placeholder="Search name, code, phone..."
          class="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
        />
      </div>

      <select
        v-model="classFilter"
        class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
      >
        <option value="">All classes</option>
        <option v-for="cls in classes" :key="cls.id" :value="cls.id">
          {{ cls.name }}
        </option>
      </select>

      <select
        v-model="statusFilter"
        class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
      >
        <option value="">All statuses</option>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
      </select>
    </div>

    <!-- Table -->
    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div v-if="loading" class="flex items-center justify-center py-14 text-slate-500">
        <Loader2 class="h-5 w-5 animate-spin mr-2 text-blue-600" />
        Loading students...
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
            <tr>
              <th v-if="auth.isAdmin" class="w-10 px-4 py-3.5">
                <input
                  type="checkbox"
                  :checked="allPageSelected"
                  @change="togglePageSelection"
                  class="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
              </th>
              <th class="px-5 py-3.5">Student</th>
              <th class="px-5 py-3.5">Class</th>
              <th class="px-5 py-3.5">Gender</th>
              <th class="px-5 py-3.5">Phone</th>
              <th class="px-5 py-3.5">Status</th>
              <th v-if="auth.isAdmin" class="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr
              v-for="student in paginatedStudents"
              :key="student.id"
              class="hover:bg-slate-50/70 transition-colors"
            >
              <td v-if="auth.isAdmin" class="px-4 py-3.5">
                <input
                  type="checkbox"
                  :checked="selectedIds.includes(student.id)"
                  @change="toggleSelect(student.id)"
                  class="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
              </td>
              <td class="px-5 py-3.5">
                <p class="font-medium text-slate-900">{{ student.name }}</p>
                <p class="text-xs text-slate-500">
                  {{ student.student_code }}
                  <span v-if="student.date_of_birth"> · DOB: {{ student.date_of_birth }}</span>
                </p>
              </td>
              <td class="px-5 py-3.5 text-slate-700">
                {{ classNameMap[student.class_id] || 'Unassigned' }}
              </td>
              <td class="px-5 py-3.5 text-slate-600 capitalize">
                {{ student.gender || '—' }}
              </td>
              <td class="px-5 py-3.5 text-slate-600">
                {{ student.phone || '—' }}
              </td>
              <td class="px-5 py-3.5">
                <StatusBadge :variant="student.status" />
              </td>
              <td v-if="auth.isAdmin" class="px-5 py-3.5">
                <div class="flex items-center justify-end gap-1.5">
                  <button
                    @click="openEditModal(student)"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    <Pencil class="h-3.5 w-3.5" />
                    Edit
                  </button>

                  <button
                    @click="toggleStudentStatus(student)"
                    class="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors"
                    :class="
                      student.status === 'active'
                        ? 'border-red-200 text-red-700 hover:bg-red-50'
                        : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                    "
                  >
                    <Power class="h-3.5 w-3.5" />
                    {{ student.status === 'active' ? 'Deactivate' : 'Activate' }}
                  </button>

                  <button
                    @click="removeStudent(student)"
                    class="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 transition-colors"
                    title="Delete student"
                  >
                    <Trash2 class="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!filteredStudents.length">
              <td
                :colspan="auth.isAdmin ? 7 : 5"
                class="px-5 py-12 text-center text-sm text-slate-500"
              >
                No students match your filters.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <PaginationBar
        v-model:page="page"
        :page-size="pageSize"
        :total="filteredStudents.length"
      />
    </div>

    <!-- Create / Edit Student Modal -->
    <ModalDialog
      :open="modalOpen"
      :title="editingStudent ? 'Edit Student' : 'Add New Student'"
      @close="modalOpen = false"
    >
      <form id="student-form" @submit.prevent="submitForm" class="space-y-4">
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1.5">Student code</label>
            <input
              v-model="form.student_code"
              type="text"
              required
              placeholder="e.g. STU-001"
              class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1.5">Gender</label>
            <select
              v-model="form.gender"
              class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1.5">Full name</label>
          <input
            v-model="form.name"
            type="text"
            required
            placeholder="e.g. Chan Sophea"
            class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1.5">Class</label>
          <select
            v-model="form.class_id"
            required
            class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            <option value="">Select class</option>
            <option v-for="cls in activeClasses" :key="cls.id" :value="cls.id">
              {{ cls.name }} {{ cls.academic_year ? `(${cls.academic_year})` : '' }}
            </option>
          </select>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1.5">Date of birth</label>
            <input
              v-model="form.date_of_birth"
              type="date"
              class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1.5">Phone number</label>
            <input
              v-model="form.phone"
              type="text"
              placeholder="012 345 678"
              class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </div>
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
          form="student-form"
          :disabled="saving"
          class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <Loader2 v-if="saving" class="h-4 w-4 animate-spin" />
          {{ editingStudent ? 'Save Changes' : 'Add Student' }}
        </button>
      </template>
    </ModalDialog>

    <!-- Bulk Assign Students Modal -->
    <ModalDialog
      :open="assignModalOpen"
      title="Assign Students to Class"
      :description="`Move ${selectedIds.length} selected student(s) to another active class.`"
      max-width-class="max-w-md"
      @close="assignModalOpen = false"
    >
      <div class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1.5">Destination class</label>
          <select
            v-model="targetClassId"
            class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            <option value="">Choose class</option>
            <option v-for="cls in activeClasses" :key="cls.id" :value="cls.id">
              {{ cls.name }} {{ cls.academic_year ? `(${cls.academic_year})` : '' }}
            </option>
          </select>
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
          @click="submitAssign"
          :disabled="saving || !targetClassId"
          class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <Loader2 v-if="saving" class="h-4 w-4 animate-spin" />
          Assign Students
        </button>
      </template>
    </ModalDialog>
  </div>
</template>
