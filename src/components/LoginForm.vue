<script setup>
import { reactive, ref } from 'vue'
import { loginUser } from '../services/authStorage'
import SocialLoginButtons from './SocialLoginButtons.vue'

const emit = defineEmits(['switch-to-register', 'login-success', 'social-login'])

const form = reactive({
  email: '',
  password: '',
  remember: false,
})

const showPassword = ref(false)
const loading = ref(false)
const errorMessage = ref('')

const handleLogin = async () => {
  errorMessage.value = ''

  if (!form.email.trim() || !form.password) {
    errorMessage.value = 'Vui lòng nhập đầy đủ email và mật khẩu.'
    return
  }

  loading.value = true
  try {
    await new Promise((r) => setTimeout(r, 250))
    const user = loginUser({
      email: form.email,
      password: form.password,
      remember: form.remember,
    })
    emit('login-success', user)
  } catch (err) {
    errorMessage.value = err.message || 'Đăng nhập thất bại.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form class="auth-form" @submit.prevent="handleLogin">
    <div class="form-header">
      <h2>Chào mừng trở lại</h2>
      <p class="subtitle">Đăng nhập để tiếp tục sử dụng tài khoản của bạn</p>
    </div>

    <Transition name="alert-pop">
      <div v-if="errorMessage" class="alert alert-error">
        {{ errorMessage }}
      </div>
    </Transition>

    <div class="field">
      <label for="login-email">Email</label>
      <div class="input-wrap">
        <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="m3 7 9 6 9-6" />
        </svg>
        <input
          id="login-email"
          v-model="form.email"
          type="email"
          placeholder="example@gmail.com"
          autocomplete="email"
          required
        />
      </div>
    </div>

    <div class="field">
      <label for="login-password">Mật khẩu</label>
      <div class="input-wrap has-action">
        <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <rect x="5" y="11" width="14" height="10" rx="2.5" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        <input
          id="login-password"
          v-model="form.password"
          :type="showPassword ? 'text' : 'password'"
          placeholder="Nhập mật khẩu"
          autocomplete="current-password"
          required
        />
        <button
          type="button"
          class="toggle-btn"
          :title="showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
          :aria-label="showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
          @click="showPassword = !showPassword"
        >
          <svg v-if="showPassword" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M3 3l18 18" />
            <path d="M10.58 10.58A2 2 0 0 0 13.42 13.42" />
            <path d="M9.88 5.09A10.94 10.94 0 0 1 12 4.9c6.5 0 10 7.1 10 7.1a17.7 17.7 0 0 1-3.17 4.31" />
            <path d="M6.61 6.61A17.7 17.7 0 0 0 2 12s3.5 7.1 10 7.1a10.9 10.9 0 0 0 5.39-1.41" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>
      </div>
    </div>

    <label class="checkbox-row">
      <input v-model="form.remember" type="checkbox" />
      <span>Ghi nhớ đăng nhập</span>
    </label>

    <button type="submit" class="submit-btn" :disabled="loading">
      <span>{{ loading ? 'Đang xử lý...' : 'Đăng nhập' }}</span>
      <svg v-if="!loading" class="btn-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </svg>
    </button>

    <SocialLoginButtons :disabled="loading" @select-provider="emit('social-login', $event)" />

    <p class="switch-text">
      Chưa có tài khoản?
      <button type="button" class="link-btn" @click="emit('switch-to-register')">
        Đăng ký ngay
      </button>
    </p>
  </form>
</template>
