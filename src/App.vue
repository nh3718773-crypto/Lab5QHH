<script setup>
import { computed, ref } from 'vue'
import LoginForm from './components/LoginForm.vue'
import RegisterForm from './components/RegisterForm.vue'
import { clearSession, getSavedSession } from './services/authStorage'

const mode = ref('login')
const currentUser = ref(getSavedSession())
const notice = ref('')

const userInitial = computed(() => {
  const name = currentUser.value?.fullName?.trim()
  return name ? name.charAt(0).toUpperCase() : 'U'
})

const switchMode = (nextMode) => {
  mode.value = nextMode
  notice.value = ''
}

const onLoginSuccess = (user) => {
  currentUser.value = user
  notice.value = 'Đăng nhập thành công!'
}

const onRegisterSuccess = (user) => {
  notice.value = `Đăng ký thành công cho ${user.fullName}! Vui lòng đăng nhập.`
  mode.value = 'login'
}

const logout = () => {
  clearSession()
  currentUser.value = null
  notice.value = 'Bạn đã đăng xuất khỏi hệ thống.'
}
</script>

<template>
  <main class="auth-page">
    <div v-if="currentUser" class="auth-card profile-card">
      <div class="avatar">{{ userInitial }}</div>
      <h2>{{ currentUser.fullName }}</h2>
      <p class="profile-email">{{ currentUser.email }}</p>

      <div v-if="notice" class="alert alert-success">{{ notice }}</div>

      <button type="button" class="submit-btn logout-btn" @click="logout">
        Đăng xuất
      </button>
    </div>

    <div v-else class="auth-card">
      <div class="tabs" role="tablist">
        <button
          type="button"
          class="tab-btn"
          :class="{ active: mode === 'login' }"
          @click="switchMode('login')"
        >
          Đăng nhập
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: mode === 'register' }"
          @click="switchMode('register')"
        >
          Đăng ký
        </button>
      </div>

      <div v-if="notice" class="alert alert-success">{{ notice }}</div>

      <LoginForm
        v-if="mode === 'login'"
        @switch-to-register="switchMode('register')"
        @login-success="onLoginSuccess"
      />
      <RegisterForm
        v-else
        @switch-to-login="switchMode('login')"
        @register-success="onRegisterSuccess"
      />
    </div>
  </main>
</template>

<style>
.auth-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
}

.auth-card {
  width: 100%;
  max-width: 420px;
  background: #ffffff;
  padding: 28px;
  border-radius: 16px;
  border: 1px solid #e2e8f0;
  box-shadow:
    0 10px 25px -5px rgba(15, 23, 42, 0.08),
    0 4px 10px -4px rgba(15, 23, 42, 0.04);
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  background: #f1f5f9;
  padding: 4px;
  border-radius: 10px;
}

.tab-btn {
  padding: 9px 12px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #475569;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.tab-btn.active {
  background: #ffffff;
  color: #4f46e5;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.1);
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-header {
  text-align: center;
}

.form-header h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: #0f172a;
}

.subtitle {
  margin: 6px 0 0;
  font-size: 14px;
  color: #64748b;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  text-align: left;
}

.field label {
  font-size: 13.5px;
  font-weight: 600;
  color: #334155;
}

.field input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 9px;
  font-size: 14px;
  color: #0f172a;
  background: #ffffff;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.field input::placeholder {
  color: #94a3b8;
}

.field input:focus {
  outline: none;
  border-color: #4f46e5;
  box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.14);
}

.password-wrap {
  display: flex;
  gap: 8px;
}

.toggle-btn {
  padding: 0 12px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #475569;
  border-radius: 9px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  transition: background-color 0.15s ease;
}

.toggle-btn:hover {
  background: #f1f5f9;
}

.checkbox-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #475569;
  cursor: pointer;
  user-select: none;
}

.checkbox-row input[type='checkbox'] {
  width: 16px;
  height: 16px;
  accent-color: #4f46e5;
  cursor: pointer;
}

.submit-btn {
  margin-top: 4px;
  padding: 11px 16px;
  border: none;
  border-radius: 9px;
  background: #4f46e5;
  color: #ffffff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, transform 0.1s ease;
}

.submit-btn:hover:not(:disabled) {
  background: #4338ca;
}

.submit-btn:active:not(:disabled) {
  transform: translateY(1px);
}

.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.switch-text {
  text-align: center;
  font-size: 14px;
  margin: 2px 0 0;
  color: #64748b;
}

.link-btn {
  background: none;
  border: none;
  color: #4f46e5;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
  font-size: 14px;
}

.link-btn:hover {
  text-decoration: underline;
}

.alert {
  padding: 10px 12px;
  border-radius: 9px;
  font-size: 13.5px;
  font-weight: 500;
  text-align: left;
}

.alert-error {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
}

.alert-success {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #15803d;
}

.profile-card {
  text-align: center;
  align-items: center;
}

.avatar {
  width: 64px;
  height: 64px;
  border-radius: 999px;
  background: linear-gradient(135deg, #4f46e5, #7c3aed);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26px;
  font-weight: 700;
}

.profile-card h2 {
  margin: 0;
  font-size: 20px;
}

.profile-email {
  margin: -10px 0 0;
  font-size: 14px;
  color: #64748b;
}

.logout-btn {
  width: 100%;
  background: #ef4444;
}

.logout-btn:hover:not(:disabled) {
  background: #dc2626;
}
</style>
