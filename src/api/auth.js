import { request } from './client'

export async function loginApi({ email, password, remember = false }) {
  return request('/api/auth/login', {
    method: 'POST',
    body: { email, password, remember_me: remember },
  })
}

export async function registerApi({ fullName, email, password, department = '' }) {
  return request('/api/auth/register', {
    method: 'POST',
    body: {
      full_name: fullName,
      email,
      password,
      department,
    },
  })
}

export async function getMeApi() {
  return request('/api/auth/me', {
    method: 'GET',
  })
}

export async function updateProfileApi(data) {
  return request('/api/auth/profile', {
    method: 'PUT',
    body: data,
  })
}

export async function logoutApi() {
  return request('/api/auth/logout', {
    method: 'POST',
  })
}

// Admin API endpoints (protected, admin only)
export async function getAdminStatsApi() {
  return request('/api/admin/stats', {
    method: 'GET',
  })
}

export async function getAdminUsersApi({ search = '', role = '', status = '', limit = 50, offset = 0 } = {}) {
  const params = new URLSearchParams()
  if (search) params.append('search', search)
  if (role) params.append('role', role)
  if (status) params.append('status', status)
  params.append('limit', limit)
  params.append('offset', offset)
  return request(`/api/admin/users?${params.toString()}`, {
    method: 'GET',
  })
}

export async function updateUserStatusApi(userId, status) {
  return request(`/api/admin/users/${userId}/status`, {
    method: 'PATCH',
    body: { status },
  })
}

export async function updateUserRoleApi(userId, role) {
  return request(`/api/admin/users/${userId}/role`, {
    method: 'PATCH',
    body: { role },
  })
}

export async function getAdminActivityApi(limit = 40) {
  return request(`/api/admin/activity?limit=${limit}`, {
    method: 'GET',
  })
}
