const SESSION_KEY = 'vue_auth_session'
const LOCAL_USERS_KEY = 'vue_auth_users'
const LOCAL_OTP_KEY = 'vue_auth_reset_otp'
const OTP_TTL_MS = 5 * 60 * 1000

class BackendUnavailableError extends Error {}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

function readLocalUsers() {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function writeLocalUsers(users) {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users))
}

function readLocalOtp() {
  try {
    const raw = sessionStorage.getItem(LOCAL_OTP_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeLocalOtp(record) {
  sessionStorage.setItem(LOCAL_OTP_KEY, JSON.stringify(record))
}

async function postJson(path, payload) {
  let response
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new BackendUnavailableError('Không thể kết nối tới server API.')
  }

  const contentType = response.headers.get('content-type') || ''
  let data = null
  if (contentType.includes('application/json')) {
    try {
      data = await response.json()
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    if (!data && [404, 405, 500, 502, 503, 504].includes(response.status)) {
      throw new BackendUnavailableError('Server API chưa sẵn sàng.')
    }
    throw new Error(data?.error || 'Yêu cầu thất bại. Vui lòng thử lại.')
  }

  if (!data) {
    throw new BackendUnavailableError('Phản hồi server không hợp lệ.')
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
  try {
    const data = await postJson('/api/auth/register', { fullName, email, password })
    return data.user
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err

    const normalizedEmail = normalizeEmail(email)
    const users = readLocalUsers()
    if (users.some((u) => u.email === normalizedEmail)) {
      throw new Error('Email này đã được đăng ký.')
    }

    const newUser = {
      id: Date.now().toString(),
      fullName: String(fullName || '').trim(),
      email: normalizedEmail,
      password,
      provider: 'local',
      avatarUrl: '',
    }
    users.push(newUser)
    writeLocalUsers(users)

    return {
      id: newUser.id,
      fullName: newUser.fullName,
      email: newUser.email,
      provider: newUser.provider,
      avatarUrl: newUser.avatarUrl,
    }
  }
}

export async function loginUser({ email, password, remember }) {
  try {
    const data = await postJson('/api/auth/login', { email, password })
    saveSession(data.user, remember)
    return data.user
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err

    const normalizedEmail = normalizeEmail(email)
    const users = readLocalUsers()
    const user = users.find((u) => u.email === normalizedEmail && u.password === password)
    if (!user) {
      throw new Error('Email hoặc mật khẩu không đúng.')
    }

    const sessionUser = {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      provider: user.provider || 'local',
      avatarUrl: user.avatarUrl || '',
    }
    saveSession(sessionUser, remember)
    return sessionUser
  }
}

export async function loginWithSocial({ provider, fullName, email, avatarUrl = '', remember = true }) {
  try {
    const data = await postJson('/api/auth/social', { provider, fullName, email, avatarUrl })
    saveSession(data.user, remember)
    return data.user
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err

    const normalizedProvider = provider === 'facebook' ? 'facebook' : 'google'
    const normalizedEmail = normalizeEmail(email)
    const cleanName = String(fullName || '').trim()
    if (!cleanName || !normalizedEmail) {
      throw new Error('Thông tin tài khoản mạng xã hội không hợp lệ.')
    }

    const users = readLocalUsers()
    let user = users.find((u) => u.email === normalizedEmail)
    if (!user) {
      user = {
        id: Date.now().toString(),
        fullName: cleanName,
        email: normalizedEmail,
        password: null,
        provider: normalizedProvider,
        avatarUrl,
      }
      users.push(user)
      writeLocalUsers(users)
    } else if (avatarUrl && user.avatarUrl !== avatarUrl) {
      user.avatarUrl = avatarUrl
      writeLocalUsers(users)
    }

    const sessionUser = {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      provider: user.provider || normalizedProvider,
      avatarUrl: user.avatarUrl || avatarUrl || '',
    }
    saveSession(sessionUser, remember)
    return sessionUser
  }
}

export async function requestPasswordResetOtp(email) {
  try {
    return await postJson('/api/auth/forgot-password', { email })
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err

    const normalizedEmail = normalizeEmail(email)
    const users = readLocalUsers()
    if (!users.some((u) => u.email === normalizedEmail)) {
      throw new Error('Email này chưa được đăng ký tài khoản.')
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000))
    const expiresAt = Date.now() + OTP_TTL_MS
    writeLocalOtp({ email: normalizedEmail, otp, expiresAt, verified: false })
    return { email: normalizedEmail, delivery: 'fallback', demoOtp: otp, expiresAt }
  }
}

export async function verifyResetOtp({ email, otp }) {
  try {
    return await postJson('/api/auth/verify-otp', { email, otp })
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err

    const normalizedEmail = normalizeEmail(email)
    const record = readLocalOtp()
    if (!record || record.email !== normalizedEmail) {
      throw new Error('Phiên OTP không tồn tại. Vui lòng gửi lại mã.')
    }
    if (Date.now() > record.expiresAt) {
      sessionStorage.removeItem(LOCAL_OTP_KEY)
      throw new Error('Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới.')
    }
    if (String(otp || '').trim() !== record.otp) {
      throw new Error('Mã OTP không chính xác.')
    }
    writeLocalOtp({ ...record, verified: true })
    return { verified: true }
  }
}

export async function resetPasswordWithOtp({ email, otp, newPassword }) {
  try {
    return await postJson('/api/auth/reset-password', { email, otp, newPassword })
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err

    const normalizedEmail = normalizeEmail(email)
    const record = readLocalOtp()
    if (!record || record.email !== normalizedEmail || !record.verified) {
      throw new Error('Vui lòng xác thực mã OTP trước khi đặt lại mật khẩu.')
    }
    if (String(otp || '').trim() !== record.otp) {
      throw new Error('Mã OTP không hợp lệ.')
    }
    const users = readLocalUsers()
    const idx = users.findIndex((u) => u.email === normalizedEmail)
    if (idx === -1) {
      throw new Error('Không tìm thấy tài khoản tương ứng.')
    }
    users[idx] = { ...users[idx], password: newPassword }
    writeLocalUsers(users)
    sessionStorage.removeItem(LOCAL_OTP_KEY)
    return { email: normalizedEmail }
  }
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
