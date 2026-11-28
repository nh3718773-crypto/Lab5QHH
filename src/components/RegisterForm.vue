<script setup>
import { reactive, ref } from 'vue'
import { registerUser } from '../services/authStorage'

const emit = defineEmits(['switch-to-login', 'register-success'])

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

    <div v-if="errorMessage" class="alert alert-error">
      {{ errorMessage }}
    </div>

    <div class="field">
      <label for="reg-name">Họ và tên</label>
      <input
        id="reg-name"
        v-model="form.fullName"
        type="text"
        placeholder="Nguyễn Văn A"
        autocomplete="name"
        required
      />
    </div>

    <div class="field">
      <label for="reg-email">Email</label>
      <input
        id="reg-email"
        v-model="form.email"
        type="email"
        placeholder="example@gmail.com"
        autocomplete="email"
        required
      />
    </div>

    <div class="field">
      <label for="reg-password">Mật khẩu</label>
      <div class="password-wrap">
        <input
          id="reg-password"
          v-model="form.password"
          :type="showPassword ? 'text' : 'password'"
          placeholder="Ít nhất 6 ký tự"
          autocomplete="new-password"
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

    <div class="field">
      <label for="reg-confirm">Xác nhận mật khẩu</label>
      <input
        id="reg-confirm"
        v-model="form.confirmPassword"
        :type="showPassword ? 'text' : 'password'"
        placeholder="Nhập lại mật khẩu"
        autocomplete="new-password"
        required
      />
    </div>

    <button type="submit" class="submit-btn" :disabled="loading">
      {{ loading ? 'Đang tạo tài khoản...' : 'Đăng ký' }}
    </button>

    <p class="switch-text">
      Đã có tài khoản?
      <button type="button" class="link-btn" @click="emit('switch-to-login')">
        Đăng nhập
      </button>
    </p>
  </form>
</template>
