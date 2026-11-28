<script setup>
import { reactive, ref } from 'vue'
import PasswordField from './PasswordField.vue'
import { registerUser } from '../services/authStorage'
import SocialLoginButtons from './SocialLoginButtons.vue'

const emit = defineEmits(['switch-to-login', 'register-success', 'social-login'])

const form = reactive({
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
})

const showPassword = ref(false)
const loading = ref(false)
const errorMessage = ref('')

const handleRegister = async () => {
  errorMessage.value = ''

  if (!form.fullName.trim() || !form.email.trim() || !form.password) {
    errorMessage.value = 'Vui lòng điền đầy đủ thông tin.'
    return
  }

  if (form.password.length < 6) {
    errorMessage.value = 'Mật khẩu phải có ít nhất 6 ký tự.'
    return
  }

  if (form.password !== form.confirmPassword) {
    errorMessage.value = 'Mật khẩu xác nhận không khớp.'
    return
  }

  loading.value = true
  try {
    await new Promise((r) => setTimeout(r, 250))
    const user = registerUser({
      fullName: form.fullName,
      email: form.email,
      password: form.password,
    })
    emit('register-success', user)
  } catch (err) {
    errorMessage.value = err.message || 'Có lỗi xảy ra khi đăng ký.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form class="auth-form" @submit.prevent="handleRegister">
    <div class="form-header">
      <h2>Tạo tài khoản mới</h2>
      <p class="subtitle">Điền thông tin bên dưới để đăng ký nhanh chóng</p>
    </div>

    <Transition name="alert-pop">
      <div v-if="errorMessage" class="alert alert-error">
        {{ errorMessage }}
      </div>
    </Transition>

    <div class="field">
      <label for="reg-name">Họ và tên</label>
      <div class="input-wrap">
        <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20a8 8 0 0 1 16 0" />
        </svg>
        <input
          id="reg-name"
          v-model="form.fullName"
          type="text"
          placeholder="Nguyễn Văn A"
          autocomplete="name"
          required
        />
      </div>
    </div>

    <div class="field">
      <label for="reg-email">Email</label>
      <div class="input-wrap">
        <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="m3 7 9 6 9-6" />
        </svg>
        <input
          id="reg-email"
          v-model="form.email"
          type="email"
          placeholder="example@gmail.com"
          autocomplete="email"
          required
        />
      </div>
    </div>

    <PasswordField
      id="reg-password"
      v-model="form.password"
      label="Mật khẩu"
      placeholder="Ít nhất 6 ký tự"
      autocomplete="new-password"
      :visible="showPassword"
      @toggle-visible="showPassword = !showPassword"
    />

    <PasswordField
      id="reg-confirm"
      v-model="form.confirmPassword"
      label="Xác nhận mật khẩu"
      placeholder="Nhập lại mật khẩu"
      autocomplete="new-password"
      icon="shield"
      :visible="showPassword"
      :show-toggle="false"
    />

    <button type="submit" class="submit-btn" :disabled="loading">
      <span>{{ loading ? 'Đang tạo tài khoản...' : 'Đăng ký' }}</span>
      <svg v-if="!loading" class="btn-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </svg>
    </button>

    <SocialLoginButtons :disabled="loading" @select-provider="emit('social-login', $event)" />

    <p class="switch-text">
      Đã có tài khoản?
      <button type="button" class="link-btn" @click="emit('switch-to-login')">
        Đăng nhập
      </button>
    </p>
  </form>
</template>
