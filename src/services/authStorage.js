const SESSION_KEY = 'vue_auth_session'
const TOKEN_KEY = 'vue_auth_token'
const LOCAL_USERS_KEY = 'vue_auth_users'
const LOCAL_OTP_KEY = 'vue_auth_reset_otp'
const OTP_TTL_MS = 5 * 60 * 1000

class BackendUnavailableError extends Error { }

/**
 * Chuẩn hóa email về chữ thường và bỏ khoảng trắng thừa.
 */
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

/**
 * Tạo token dự phòng ở trình duyệt khi API auth không khả dụng.
 */
function createFallbackToken(user) {
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ sub: user.id, email: user.email, iat: Date.now() }))))
  return `local.${payload}.token`
}

/**
 * Gửi yêu cầu JSON (POST/PATCH/PUT) tới API và tự phân biệt lỗi mạng/backend với lỗi nghiệp vụ.
 */
async function postJson(path, payload, method = 'POST') {
  let response
  try {
    response = await fetch(path, {
      method,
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

/**
 * Lưu thông tin người dùng và token vào localStorage hoặc sessionStorage.
 */
function saveSession(sessionUser, token, remember) {
  const safeToken = token || createFallbackToken(sessionUser)
  if (remember) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser))
    localStorage.setItem(TOKEN_KEY, safeToken)
    sessionStorage.removeItem(SESSION_KEY)
    sessionStorage.removeItem(TOKEN_KEY)
  } else {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser))
    sessionStorage.setItem(TOKEN_KEY, safeToken)
    localStorage.removeItem(SESSION_KEY)
    localStorage.removeItem(TOKEN_KEY)
  }
  return safeToken
}

/**
 * Đăng ký tài khoản mới qua API (có fallback lưu local nếu backend tắt).
 */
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

/**
 * Đăng nhập bằng email và mật khẩu qua API, đồng thời lưu token xác thực.
 */
export async function loginUser({ email, password, remember }) {
  try {
    const data = await postJson('/api/auth/login', { email, password })
    const token = saveSession(data.user, data.token, remember)
    return { ...data.user, token }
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
    const token = saveSession(sessionUser, '', remember)
    return { ...sessionUser, token }
  }
}

/**
 * Đăng nhập bằng Google/Facebook qua API và lưu token phiên làm việc.
 */
export async function loginWithSocial({ provider, fullName, email, avatarUrl = '', remember = true }) {
  try {
    const data = await postJson('/api/auth/social', { provider, fullName, email, avatarUrl })
    const token = saveSession(data.user, data.token, remember)
    return { ...data.user, token }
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
    const token = saveSession(sessionUser, '', remember)
    return { ...sessionUser, token }
  }
}

/**
 * Gửi yêu cầu mã OTP đặt lại mật khẩu về Gmail của người dùng.
 */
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

/**
 * Xác thực mã OTP 6 chữ số trước khi cho phép đổi mật khẩu.
 */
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

/**
 * Đặt lại mật khẩu mới sau khi OTP đã được xác thực hợp lệ.
 */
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

/**
 * Cập nhật thông tin hồ sơ người dùng đang đăng nhập lên API và đồng bộ session lưu trữ.
 */
export async function updateUserProfile({ userId, email, fullName, phone = '', address = '', avatarUrl = '' }) {
  const cleanName = String(fullName || '').trim()
  if (!cleanName) {
    throw new Error('Họ và tên không được để trống.')
  }

  const payload = {
    userId: String(userId || '').trim(),
    email: normalizeEmail(email),
    fullName: cleanName,
    phone: String(phone || '').trim(),
    address: String(address || '').trim(),
    avatarUrl: String(avatarUrl || '').trim(),
  }

  let updatedUser = null
  try {
    const data = await postJson('/api/auth/profile', payload, 'PATCH')
    updatedUser = data.user
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err
    const users = readLocalUsers()
    const idx = users.findIndex(
      (u) => (payload.userId && String(u.id) === payload.userId) || (payload.email && u.email === payload.email),
    )
    if (idx !== -1) {
      users[idx] = {
        ...users[idx],
        fullName: payload.fullName,
        phone: payload.phone,
        address: payload.address,
        avatarUrl: payload.avatarUrl || users[idx].avatarUrl || '',
      }
      writeLocalUsers(users)
    }
    const saved = getSavedSession() || {}
    updatedUser = {
      ...saved,
      id: payload.userId || saved.id,
      email: payload.email || saved.email,
      fullName: payload.fullName,
      phone: payload.phone,
      address: payload.address,
      avatarUrl: payload.avatarUrl || saved.avatarUrl || '',
    }
  }

  const hasLocal = Boolean(localStorage.getItem(SESSION_KEY))
  saveSession(updatedUser, getSavedToken(), hasLocal)
  return updatedUser
}

/**
 * Lấy thông tin người dùng đã lưu trong localStorage hoặc sessionStorage.
 */
export function getSavedSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

/**
 * Lấy token xác thực hiện tại từ localStorage hoặc sessionStorage.
 */
export function getSavedToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

/**
 * Xóa toàn bộ phiên đăng nhập và token khi người dùng đăng xuất.
 */
export function clearSession() {
  localStorage.removeItem(SESSION_KEY)
  localStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(TOKEN_KEY)
}
