const USERS_KEY = 'vue_auth_users'
const SESSION_KEY = 'vue_auth_session'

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

export function registerUser({ fullName, email, password }) {
  const normalizedEmail = email.trim().toLowerCase()
  const users = readUsers()

  if (users.some((u) => u.email === normalizedEmail)) {
    throw new Error('Email này đã được đăng ký.')
  }

  const newUser = {
    id: Date.now().toString(),
    fullName: fullName.trim(),
    email: normalizedEmail,
    password,
  }

  users.push(newUser)
  writeUsers(users)

  return { id: newUser.id, fullName: newUser.fullName, email: newUser.email }
}

export function loginUser({ email, password, remember }) {
  const normalizedEmail = email.trim().toLowerCase()
  const users = readUsers()
  const user = users.find((u) => u.email === normalizedEmail && u.password === password)

  if (!user) {
    throw new Error('Email hoặc mật khẩu không đúng.')
  }

  const sessionUser = { id: user.id, fullName: user.fullName, email: user.email }
  if (remember) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser))
  } else {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser))
    localStorage.removeItem(SESSION_KEY)
  }

  return sessionUser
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
