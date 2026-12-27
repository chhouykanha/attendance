<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import { createUser, getUsers, updateUser } from '../service/user'
import { handleApiError } from '../utils/errors'
import type { AccountStatus, User, UserRole } from '../types'
import { Plus, Search, Pencil, Power, Loader2 } from 'lucide-vue-next'
import ModalDialog from '../components/ModalDialog.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusBadge from '../components/StatusBadge.vue'

const auth = useAuthStore()
const toast = useToastStore()

const users = ref<User[]>([])
const loading = ref(false)
const saving = ref(false)

const search = ref('')
const roleFilter = ref('')
const statusFilter = ref('')
const page = ref(1)
const pageSize = 10

const modalOpen = ref(false)
const editingUser = ref<User | null>(null)

const form = reactive({
  name: '',
  email: '',
  role: 'teacher' as UserRole,
  status: 'active' as AccountStatus,
})

const availableRoles = computed<{ value: UserRole; label: string }[]>(() => {
  const roles: { value: UserRole; label: string }[] = [
    { value: 'teacher', label: 'Teacher' },
    { value: 'admin', label: 'Admin' },
  ]
  if (auth.isSuperAdmin) {
    roles.push({ value: 'super_admin', label: 'Super Admin' })
  }
  return roles
})

const filteredUsers = computed(() => {
  const q = search.value.trim().toLowerCase()
  return users.value.filter(user => {
    if (roleFilter.value && user.role !== roleFilter.value) return false
    if (statusFilter.value && user.status !== statusFilter.value) return false
    if (q) {
      return (
        user.name.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q)
      )
    }
    return true
  })
})

const paginatedUsers = computed(() => {
  const start = (page.value - 1) * pageSize
  return filteredUsers.value.slice(start, start + pageSize)
})

watch([search, roleFilter, statusFilter], () => {
  page.value = 1
})

async function loadUsers() {
  if (!auth.token) return
  loading.value = true
  try {
    users.value = await getUsers(auth.token)
  } catch (error) {
    handleApiError(error, 'Failed to load users')
  } finally {
    loading.value = false
  }
}

function openCreateModal() {
  editingUser.value = null
  form.name = ''
  form.email = ''
  form.role = 'teacher'
  form.status = 'active'
  modalOpen.value = true
}

function openEditModal(user: User) {
  editingUser.value = user
  form.name = user.name
  form.email = user.email
  form.role = user.role
  form.status = user.status
  modalOpen.value = true
}

function canManageTarget(target: User) {
  if (target.role === 'super_admin' && !auth.isSuperAdmin) return false
  return true
}

async function submitForm() {
  if (!auth.token) return
  if (!form.name.trim()) {
    toast.error('Please enter a name')
    return
  }
  if (!editingUser.value && !form.email.trim()) {
    toast.error('Please enter an email address')
    return
  }

  saving.value = true
  try {
    if (editingUser.value) {
      await updateUser(auth.token, {
        id: editingUser.value.id,
        name: form.name.trim(),
        role: form.role,
        status: form.status,
      })
      toast.success('User updated successfully')
    } else {
      await createUser(auth.token, {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        role: form.role,
        status: form.status,
      })
      toast.success('User registered successfully')
    }
    modalOpen.value = false
    await loadUsers()
  } catch (error) {
    handleApiError(error, 'Unable to save user')
  } finally {
    saving.value = false
  }
}

async function toggleStatus(user: User) {
  if (!auth.token) return
  if (user.id === auth.user?.id) {
    toast.error('You cannot deactivate your own account')
    return
  }

  const nextStatus: AccountStatus = user.status === 'active' ? 'inactive' : 'active'
  try {
    await updateUser(auth.token, {
      id: user.id,
      status: nextStatus,
    })
    toast.success(`Account ${nextStatus === 'active' ? 'activated' : 'deactivated'}`)
    await loadUsers()
  } catch (error) {
    handleApiError(error, 'Unable to update account status')
  }
}

onMounted(loadUsers)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h2 class="text-xl font-bold text-slate-900">User Management</h2>
        <p class="text-sm text-slate-500 mt-0.5">
          Manage registered accounts, assign roles, and control account access
        </p>
      </div>

      <button
        @click="openCreateModal"
        class="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
      >
        <Plus class="h-4 w-4" />
        Register User
      </button>
    </div>

    <!-- Filters -->
    <div class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
      <div class="relative">
        <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          v-model="search"
          type="text"
          placeholder="Search name or email..."
          class="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
        />
      </div>

      <select
        v-model="roleFilter"
        class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
      >
        <option value="">All roles</option>
        <option value="super_admin">Super Admin</option>
        <option value="admin">Admin</option>
        <option value="teacher">Teacher</option>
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
        Loading users...
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
            <tr>
              <th class="px-5 py-3.5">User</th>
              <th class="px-5 py-3.5">Role</th>
              <th class="px-5 py-3.5">Status</th>
              <th class="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr
              v-for="user in paginatedUsers"
              :key="user.id"
              class="hover:bg-slate-50/70 transition-colors"
            >
              <td class="px-5 py-3.5">
                <p class="font-medium text-slate-900">
                  {{ user.name }}
                  <span
                    v-if="user.id === auth.user?.id"
                    class="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500"
                  >
                    You
                  </span>
                </p>
                <p class="text-xs text-slate-500">{{ user.email }}</p>
              </td>
              <td class="px-5 py-3.5">
                <StatusBadge :variant="user.role" />
              </td>
              <td class="px-5 py-3.5">
                <StatusBadge :variant="user.status" />
              </td>
              <td class="px-5 py-3.5">
                <div class="flex items-center justify-end gap-1.5">
                  <button
                    @click="openEditModal(user)"
                    :disabled="!canManageTarget(user)"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    title="Edit user"
                  >
                    <Pencil class="h-3.5 w-3.5" />
                    Edit
                  </button>

                  <button
                    @click="toggleStatus(user)"
                    :disabled="!canManageTarget(user) || user.id === auth.user?.id"
                    class="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    :class="
                      user.status === 'active'
                        ? 'border-red-200 text-red-700 hover:bg-red-50'
                        : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                    "
                    :title="user.status === 'active' ? 'Deactivate user' : 'Activate user'"
                  >
                    <Power class="h-3.5 w-3.5" />
                    {{ user.status === 'active' ? 'Deactivate' : 'Activate' }}
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!filteredUsers.length">
              <td colspan="4" class="px-5 py-12 text-center text-sm text-slate-500">
                No users match your filters.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <PaginationBar v-model:page="page" :page-size="pageSize" :total="filteredUsers.length" />
    </div>

    <!-- Create / Edit Modal -->
    <ModalDialog
      :open="modalOpen"
      :title="editingUser ? 'Edit User' : 'Register New User'"
      :description="
        editingUser
          ? 'Update account name, role, or status.'
          : 'Add a user account and assign access.'
      "
      @close="modalOpen = false"
    >
      <form id="user-form" @submit.prevent="submitForm" class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1.5">Full name</label>
          <input
            v-model="form.name"
            type="text"
            required
            placeholder="e.g. Sok Dara"
            class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1.5">Email</label>
          <input
            v-model="form.email"
            type="email"
            required
            :disabled="Boolean(editingUser)"
            placeholder="teacher@school.edu"
            class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 disabled:bg-slate-100 disabled:text-slate-500"
          />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1.5">Role</label>
            <select
              v-model="form.role"
              :disabled="editingUser?.id === auth.user?.id"
              class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 disabled:bg-slate-100"
            >
              <option v-for="r in availableRoles" :key="r.value" :value="r.value">
                {{ r.label }}
              </option>
            </select>
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1.5">Status</label>
            <select
              v-model="form.status"
              :disabled="editingUser?.id === auth.user?.id"
              class="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 disabled:bg-slate-100"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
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
          form="user-form"
          :disabled="saving"
          class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <Loader2 v-if="saving" class="h-4 w-4 animate-spin" />
          {{ editingUser ? 'Save Changes' : 'Register User' }}
        </button>
      </template>
    </ModalDialog>
  </div>
</template>
