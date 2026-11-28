<script setup>
import { reactive, ref } from 'vue'
import { loginUser } from '../services/authStorage'

const emit = defineEmits(['switch-to-register', 'login-success'])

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

    <div v-if="errorMessage" class="alert alert-error">
      {{ errorMessage }}
    </div>

    <div class="field">
      <label for="login-email">Email</label>
      <input
        id="login-email"
        v-model="form.email"
        type="email"
        placeholder="example@gmail.com"
        autocomplete="email"
        required
      />
    </div>

    <div class="field">
      <label for="login-password">Mật khẩu</label>
      <div class="password-wrap">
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
          :aria-label="showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
          @click="showPassword = !showPassword"
        >
          {{ showPassword ? 'Ẩn' : 'Hiện' }}
        </button>
      </div>
    </div>

    <label class="checkbox-row">
      <input v-model="form.remember" type="checkbox" />
      <span>Ghi nhớ đăng nhập</span>
    </label>

    <button type="submit" class="submit-btn" :disabled="loading">
      {{ loading ? 'Đang xử lý...' : 'Đăng nhập' }}
    </button>

    <p class="switch-text">
      Chưa có tài khoản?
      <button type="button" class="link-btn" @click="emit('switch-to-register')">
        Đăng ký ngay
      </button>
    </p>
  </form>
</template>
