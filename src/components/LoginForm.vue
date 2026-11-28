<script setup>
import { reactive, ref } from 'vue'
import PasswordField from './PasswordField.vue'
import { loginUser } from '../services/authStorage'
import SocialLoginButtons from './SocialLoginButtons.vue'

<<<<<<< HEAD
const emit = defineEmits(['switch-to-register', 'login-success', 'social-login'])
=======
const emit = defineEmits(['switch-to-register', 'switch-to-forgot', 'login-success'])
>>>>>>> db461bf5243e146b025e50a8038edd9fb6d01077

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

    <PasswordField
      id="login-password"
      v-model="form.password"
      label="Mật khẩu"
      placeholder="Nhập mật khẩu"
      autocomplete="current-password"
      :visible="showPassword"
      @toggle-visible="showPassword = !showPassword"
    />

    <div class="form-options">
      <label class="checkbox-row">
        <input v-model="form.remember" type="checkbox" />
        <span>Ghi nhớ đăng nhập</span>
      </label>

      <button type="button" class="link-btn" @click="emit('switch-to-forgot')">
        Quên mật khẩu?
      </button>
    </div>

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
