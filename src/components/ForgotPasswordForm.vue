<script setup>
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import PasswordField from './PasswordField.vue'
import {
  requestPasswordResetOtp,
  resetPasswordWithOtp,
  verifyResetOtp,
} from '../services/authStorage'

const emit = defineEmits(['switch-to-login', 'reset-success'])

const step = ref(1) // 1: Nhập email -> 2: Nhập OTP -> 3: Nhập mật khẩu mới
const loading = ref(false)
const errorMessage = ref('')
const demoOtp = ref('')
const resendCountdown = ref(0)
let countdownTimer = null

const email = ref('')
const otpDigits = reactive(['', '', '', '', '', ''])
const otpInputs = ref([])

const newPassword = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)

const otpCode = computed(() => otpDigits.join(''))

const stepLabels = [
  { num: 1, title: 'Email' },
  { num: 2, title: 'Xác thực OTP' },
  { num: 3, title: 'Mật khẩu mới' },
]

const startResendTimer = () => {
  if (countdownTimer) clearInterval(countdownTimer)
  resendCountdown.value = 30
  countdownTimer = setInterval(() => {
    if (resendCountdown.value <= 1) {
      resendCountdown.value = 0
      clearInterval(countdownTimer)
      countdownTimer = null
    } else {
      resendCountdown.value -= 1
    }
  }, 1000)
}

onBeforeUnmount(() => {
  if (countdownTimer) clearInterval(countdownTimer)
})

const clearOtpBoxes = () => {
  for (let i = 0; i < 6; i += 1) {
    otpDigits[i] = ''
  }
}

const sendOtp = async () => {
  errorMessage.value = ''
  if (!email.value.trim()) {
    errorMessage.value = 'Vui lòng nhập email đã đăng ký.'
    return
  }

  loading.value = true
  try {
    await new Promise((r) => setTimeout(r, 300))
    const result = requestPasswordResetOtp(email.value)
    demoOtp.value = result.otp
    clearOtpBoxes()
    step.value = 2
    startResendTimer()
  } catch (err) {
    errorMessage.value = err.message || 'Không thể gửi mã OTP.'
  } finally {
    loading.value = false
  }
}

const fillDemoOtp = () => {
  const chars = demoOtp.value.split('').slice(0, 6)
  chars.forEach((char, idx) => {
    otpDigits[idx] = char
  })
  errorMessage.value = ''
}

const handleOtpInput = (index, event) => {
  const digitsOnly = event.target.value.replace(/\D/g, '')
  if (!digitsOnly) {
    otpDigits[index] = ''
    return
  }

  if (digitsOnly.length > 1) {
    const chars = digitsOnly.slice(0, 6 - index).split('')
    chars.forEach((char, offset) => {
      otpDigits[index + offset] = char
    })
    const nextIndex = Math.min(5, index + chars.length)
    otpInputs.value[nextIndex]?.focus()
    return
  }

  otpDigits[index] = digitsOnly
  if (index < 5) {
    otpInputs.value[index + 1]?.focus()
  }
}

const handleOtpKeydown = (index, event) => {
  if (event.key === 'Backspace' && !otpDigits[index] && index > 0) {
    otpInputs.value[index - 1]?.focus()
  } else if (event.key === 'ArrowLeft' && index > 0) {
    otpInputs.value[index - 1]?.focus()
  } else if (event.key === 'ArrowRight' && index < 5) {
    otpInputs.value[index + 1]?.focus()
  }
}

const handleOtpPaste = (event) => {
  const pasted = event.clipboardData?.getData('text') || ''
  const digits = pasted.replace(/\D/g, '').slice(0, 6)
  if (!digits) return

  event.preventDefault()
  digits.split('').forEach((char, idx) => {
    otpDigits[idx] = char
  })
  const focusIndex = Math.min(5, digits.length)
  otpInputs.value[focusIndex]?.focus()
}

const handleVerifyOtp = async () => {
  errorMessage.value = ''
  if (otpCode.value.length < 6) {
    errorMessage.value = 'Vui lòng nhập đủ 6 chữ số OTP.'
    return
  }

  loading.value = true
  try {
    await new Promise((r) => setTimeout(r, 250))
    verifyResetOtp({ email: email.value, otp: otpCode.value })
    step.value = 3
  } catch (err) {
    errorMessage.value = err.message || 'Xác thực OTP thất bại.'
  } finally {
    loading.value = false
  }
}

const handleResetPassword = async () => {
  errorMessage.value = ''

  if (newPassword.value.length < 6) {
    errorMessage.value = 'Mật khẩu mới phải có ít nhất 6 ký tự.'
    return
  }

  if (newPassword.value !== confirmPassword.value) {
    errorMessage.value = 'Mật khẩu xác nhận không khớp.'
    return
  }

  loading.value = true
  try {
    await new Promise((r) => setTimeout(r, 250))
    const result = resetPasswordWithOtp({
      email: email.value,
      otp: otpCode.value,
      newPassword: newPassword.value,
    })
    emit('reset-success', result)
  } catch (err) {
    errorMessage.value = err.message || 'Không thể đặt lại mật khẩu.'
  } finally {
    loading.value = false
  }
}

const changeEmail = () => {
  errorMessage.value = ''
  step.value = 1
}
</script>

<template>
  <div class="auth-form">
    <div class="stepper" aria-label="Tiến trình khôi phục mật khẩu">
      <div
        v-for="item in stepLabels"
        :key="item.num"
        class="step-item"
        :class="{ active: step === item.num, completed: step > item.num }"
      >
        <span class="step-dot">
          <svg
            v-if="step > item.num"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
          >
            <path d="M5 12.5 9.5 17 19 7.5" />
          </svg>
          <span v-else>{{ item.num }}</span>
        </span>
        <span class="step-label">{{ item.title }}</span>
      </div>
    </div>

    <Transition name="alert-pop">
      <div v-if="errorMessage" class="alert alert-error">
        {{ errorMessage }}
      </div>
    </Transition>

    <!-- Bước 1: Nhập email yêu cầu gửi OTP -->
    <form v-if="step === 1" class="auth-form" @submit.prevent="sendOtp">
      <div class="form-header">
        <h2>Quên mật khẩu</h2>
        <p class="subtitle">Nhập email tài khoản để nhận mã xác thực OTP</p>
      </div>

      <div class="field">
        <label for="forgot-email">Email</label>
        <div class="input-wrap">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <rect x="3" y="5" width="18" height="14" rx="2.5" />
            <path d="m3 7 9 6 9-6" />
          </svg>
          <input
            id="forgot-email"
            v-model="email"
            type="email"
            placeholder="example@gmail.com"
            autocomplete="email"
            required
          />
        </div>
      </div>

      <button type="submit" class="submit-btn" :disabled="loading">
        <span>{{ loading ? 'Đang gửi OTP...' : 'Gửi mã OTP' }}</span>
        <svg v-if="!loading" class="btn-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M5 12h14" />
          <path d="m13 6 6 6-6 6" />
        </svg>
      </button>
    </form>

    <!-- Bước 2: Nhập mã OTP gửi về email -->
    <form v-else-if="step === 2" class="auth-form" @submit.prevent="handleVerifyOtp">
      <div class="form-header">
        <h2>Nhập mã OTP</h2>
        <p class="subtitle">
          Mã xác thực 6 chữ số đã được gửi tới <strong>{{ email }}</strong>
        </p>
      </div>

      <div v-if="demoOtp" class="otp-demo-box">
        <div class="otp-demo-text">
          <span class="otp-demo-badge">Email giả lập</span>
          <span>Mã OTP của bạn: <strong>{{ demoOtp }}</strong></span>
        </div>
        <button type="button" class="otp-fill-btn" @click="fillDemoOtp">
          Điền nhanh
        </button>
      </div>

      <div class="otp-grid" @paste="handleOtpPaste">
        <input
          v-for="(_, index) in otpDigits"
          :key="index"
          :ref="(el) => (otpInputs[index] = el)"
          v-model="otpDigits[index]"
          type="text"
          inputmode="numeric"
          maxlength="1"
          class="otp-box"
          :aria-label="`Chữ số OTP thứ ${index + 1}`"
          @input="handleOtpInput(index, $event)"
          @keydown="handleOtpKeydown(index, $event)"
        />
      </div>

      <div class="otp-actions">
        <button type="button" class="link-btn" @click="changeEmail">
          Đổi email
        </button>
        <span v-if="resendCountdown > 0" class="resend-wait">
          Gửi lại sau {{ resendCountdown }}s
        </span>
        <button v-else type="button" class="link-btn" :disabled="loading" @click="sendOtp">
          Gửi lại OTP
        </button>
      </div>

      <button type="submit" class="submit-btn" :disabled="loading">
        <span>{{ loading ? 'Đang xác thực...' : 'Xác nhận OTP' }}</span>
        <svg v-if="!loading" class="btn-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M5 12h14" />
          <path d="m13 6 6 6-6 6" />
        </svg>
      </button>
    </form>

    <!-- Bước 3: Nhập mật khẩu mới để reset -->
    <form v-else class="auth-form" @submit.prevent="handleResetPassword">
      <div class="form-header">
        <h2>Đặt lại mật khẩu</h2>
        <p class="subtitle">Tạo mật khẩu mới cho tài khoản {{ email }}</p>
      </div>

      <PasswordField
        id="reset-password"
        v-model="newPassword"
        label="Mật khẩu mới"
        placeholder="Ít nhất 6 ký tự"
        autocomplete="new-password"
        :visible="showPassword"
        @toggle-visible="showPassword = !showPassword"
      />

      <PasswordField
        id="reset-confirm"
        v-model="confirmPassword"
        label="Xác nhận mật khẩu mới"
        placeholder="Nhập lại mật khẩu mới"
        autocomplete="new-password"
        icon="shield"
        :visible="showPassword"
        :show-toggle="false"
      />

      <button type="submit" class="submit-btn" :disabled="loading">
        <span>{{ loading ? 'Đang cập nhật...' : 'Đặt lại mật khẩu' }}</span>
        <svg v-if="!loading" class="btn-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M5 12h14" />
          <path d="m13 6 6 6-6 6" />
        </svg>
      </button>
    </form>

    <p class="switch-text">
      Nhớ mật khẩu rồi?
      <button type="button" class="link-btn" @click="emit('switch-to-login')">
        Quay lại đăng nhập
      </button>
    </p>
  </div>
</template>
