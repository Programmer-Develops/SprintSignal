import { apiRequest } from './client'

export function checkHealth() {
  return apiRequest('/api/health', { timeoutMs: 4000 })
}

export function demoLogin(role = 'owner') {
  return apiRequest('/api/auth/demo-login', {
    method: 'POST',
    body: { role },
  })
}

export function loginWithCredentials({ email, password }) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  })
}

export function registerAccount({ name, email, password }) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: { name, email, password },
  })
}

export function loginWithGoogle(credential) {
  return apiRequest('/api/auth/google', {
    method: 'POST',
    body: { credential },
  })
}

export function fetchCurrentUser(token) {
  return apiRequest('/api/auth/me', { token })
}
