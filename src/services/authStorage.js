const SESSION_KEY = 'vue_auth_session'

async function postJson(path, payload) {
  let response
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error('Không thể kết nối tới server API. Vui lòng kiểm tra backend đã chạy chưa.')
  }

  let data = {}
  try {
    data = await response.json()
  } catch {
    data = {}
  }

  if (!response.ok) {
    throw new Error(data.error || 'Yêu cầu thất bại. Vui lòng thử lại.')
  }

  return data
}

function saveSession(sessionUser, remember) {
  if (remember) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser))
    sessionStorage.removeItem(SESSION_KEY)
  } else {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser))
    localStorage.removeItem(SESSION_KEY)
  }
}

export async function registerUser({ fullName, email, password }) {
  const data = await postJson('/api/auth/register', { fullName, email, password })
  return data.user
}

export async function loginUser({ email, password, remember }) {
  const data = await postJson('/api/auth/login', { email, password })
  saveSession(data.user, remember)
  return data.user
}

export async function loginWithSocial({ provider, fullName, email, avatarUrl = '', remember = true }) {
  const data = await postJson('/api/auth/social', { provider, fullName, email, avatarUrl })
  saveSession(data.user, remember)
  return data.user
}

export async function requestPasswordResetOtp(email) {
  return postJson('/api/auth/forgot-password', { email })
}

export async function verifyResetOtp({ email, otp }) {
  return postJson('/api/auth/verify-otp', { email, otp })
}

export async function resetPasswordWithOtp({ email, otp, newPassword }) {
  return postJson('/api/auth/reset-password', { email, otp, newPassword })
}

export function getSavedSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
}
