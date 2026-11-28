const USERS_KEY = 'vue_auth_users'
const SESSION_KEY = 'vue_auth_session'
const RESET_OTP_KEY = 'vue_auth_reset_otp'
const OTP_TTL_MS = 5 * 60 * 1000

function normalizeEmail(email) {
  return email.trim().toLowerCase()
}

function readUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function writeUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users))
}

function readResetOtp() {
  try {
    const raw = sessionStorage.getItem(RESET_OTP_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeResetOtp(record) {
  sessionStorage.setItem(RESET_OTP_KEY, JSON.stringify(record))
}

export function registerUser({ fullName, email, password }) {
  const normalizedEmail = normalizeEmail(email)
  const users = readUsers()

  if (users.some((u) => u.email === normalizedEmail)) {
    throw new Error('Email này đã được đăng ký.')
  }

  const newUser = {
    id: Date.now().toString(),
    fullName: fullName.trim(),
    email: normalizedEmail,
    password,
    provider: 'local',
  }

  users.push(newUser)
  writeUsers(users)

  return {
    id: newUser.id,
    fullName: newUser.fullName,
    email: newUser.email,
    provider: newUser.provider,
  }
}

function saveSession(sessionUser, remember) {
  if (remember) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser))
  } else {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser))
    localStorage.removeItem(SESSION_KEY)
  }
}

export function loginUser({ email, password, remember }) {
  const normalizedEmail = normalizeEmail(email)
  const users = readUsers()
  const user = users.find((u) => u.email === normalizedEmail && u.password === password)

  if (!user) {
    throw new Error('Email hoặc mật khẩu không đúng.')
  }

  const sessionUser = {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    provider: user.provider || 'local',
  }
  saveSession(sessionUser, remember)

  return sessionUser
}

export function loginWithSocial({ provider, fullName, email, avatarUrl = '', remember = true }) {
  const normalizedProvider = provider === 'facebook' ? 'facebook' : 'google'
  const normalizedEmail = email.trim().toLowerCase()
  const cleanName = fullName.trim()

  if (!cleanName || !normalizedEmail) {
    throw new Error('Thông tin tài khoản mạng xã hội không hợp lệ.')
  }

  const users = readUsers()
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
    writeUsers(users)
  } else {
    let changed = false
    if (!user.provider) {
      user.provider = normalizedProvider
      changed = true
    }
    if (avatarUrl && user.avatarUrl !== avatarUrl) {
      user.avatarUrl = avatarUrl
      changed = true
    }
    if (changed) {
      writeUsers(users)
    }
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

export function requestPasswordResetOtp(email) {
  const normalizedEmail = normalizeEmail(email)
  const users = readUsers()
  const user = users.find((u) => u.email === normalizedEmail)

  if (!user) {
    throw new Error('Email này chưa được đăng ký tài khoản.')
  }

  const otp = String(Math.floor(100000 + Math.random() * 900000))
  const expiresAt = Date.now() + OTP_TTL_MS

  writeResetOtp({
    email: normalizedEmail,
    otp,
    expiresAt,
    verified: false,
  })

  return {
    email: normalizedEmail,
    otp,
    expiresAt,
  }
}

export function verifyResetOtp({ email, otp }) {
  const normalizedEmail = normalizeEmail(email)
  const record = readResetOtp()

  if (!record || record.email !== normalizedEmail) {
    throw new Error('Phiên OTP không tồn tại. Vui lòng gửi lại mã.')
  }

  if (Date.now() > record.expiresAt) {
    sessionStorage.removeItem(RESET_OTP_KEY)
    throw new Error('Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới.')
  }

  if (otp.trim() !== record.otp) {
    throw new Error('Mã OTP không chính xác.')
  }

  writeResetOtp({ ...record, verified: true })
  return true
}

export function resetPasswordWithOtp({ email, otp, newPassword }) {
  const normalizedEmail = normalizeEmail(email)
  const record = readResetOtp()

  if (!record || record.email !== normalizedEmail || !record.verified) {
    throw new Error('Vui lòng xác thực mã OTP trước khi đặt lại mật khẩu.')
  }

  if (Date.now() > record.expiresAt) {
    sessionStorage.removeItem(RESET_OTP_KEY)
    throw new Error('Mã OTP đã hết hạn. Vui lòng thực hiện lại.')
  }

  if (otp.trim() !== record.otp) {
    throw new Error('Mã OTP không hợp lệ.')
  }

  const users = readUsers()
  const index = users.findIndex((u) => u.email === normalizedEmail)
  if (index === -1) {
    throw new Error('Không tìm thấy tài khoản tương ứng.')
  }

  users[index] = { ...users[index], password: newPassword }
  writeUsers(users)
  sessionStorage.removeItem(RESET_OTP_KEY)

  return { email: normalizedEmail }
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
