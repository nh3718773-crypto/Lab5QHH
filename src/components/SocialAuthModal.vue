<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { loginWithSocial } from '../services/authStorage'

const props = defineProps({
  provider: {
    type: String,
    default: null,
  },
})

const emit = defineEmits(['close', 'authenticated'])

const DEMO_ACCOUNTS = {
  facebook: [
    { fullName: 'Nguyễn Minh Quân', email: 'quan.nguyen.fb@example.com' },
    { fullName: 'Trần Thảo Vy', email: 'vy.tran.fb@example.com' },
  ],
  google: [
    { fullName: 'Lê Hoàng Nam', email: 'nam.le@gmail.com' },
    { fullName: 'Phạm Ngọc Anh', email: 'anh.pham@gmail.com' },
  ],
}

const customForm = reactive({
  fullName: '',
  email: '',
})

const showCustomForm = ref(false)
const loading = ref(false)
const errorMessage = ref('')

const providerMeta = computed(() => {
  if (props.provider === 'facebook') {
    return {
      name: 'Facebook',
      subtitle: 'Chọn tài khoản Facebook để tiếp tục đăng nhập',
      badgeClass: 'is-facebook',
    }
  }
  return {
    name: 'Google',
    subtitle: 'Chọn tài khoản Google để tiếp tục đăng nhập',
    badgeClass: 'is-google',
  }
})

const presetAccounts = computed(() => DEMO_ACCOUNTS[props.provider] || [])

watch(
  () => props.provider,
  () => {
    showCustomForm.value = false
    errorMessage.value = ''
    customForm.fullName = ''
    customForm.email = ''
  },
)

const authenticate = async (account) => {
  errorMessage.value = ''
  loading.value = true
  try {
    await new Promise((r) => setTimeout(r, 300))
    const user = loginWithSocial({
      provider: props.provider,
      fullName: account.fullName,
      email: account.email,
      remember: true,
    })
    emit('authenticated', user)
  } catch (err) {
    errorMessage.value = err.message || 'Đăng nhập mạng xã hội thất bại.'
  } finally {
    loading.value = false
  }
}

const handleCustomSubmit = () => {
  if (!customForm.fullName.trim() || !customForm.email.trim()) {
    errorMessage.value = 'Vui lòng nhập đầy đủ họ tên và email.'
    return
  }
  authenticate({
    fullName: customForm.fullName,
    email: customForm.email,
  })
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="provider"
        class="social-modal-backdrop"
        role="dialog"
        aria-modal="true"
        :aria-label="`Đăng nhập bằng ${providerMeta.name}`"
        @click.self="!loading && emit('close')"
        @keydown.esc="!loading && emit('close')"
      >
        <div class="social-modal">
          <button
            type="button"
            class="social-modal-close"
            aria-label="Đóng"
            :disabled="loading"
            @click="emit('close')"
          >
            ✕
          </button>

          <div class="social-modal-header">
            <div class="social-modal-logo" :class="providerMeta.badgeClass">
              <svg v-if="provider === 'facebook'" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#1877F2"
                  d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073c0 6.026 4.388 11.022 10.125 11.927v-8.437H7.078v-3.49h3.047V9.412c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.266h3.328l-.532 3.49h-2.796V24C19.612 23.095 24 18.1 24 12.073Z"
                />
              </svg>
              <svg v-else viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 5.04c1.94 0 3.68.67 5.05 1.98l3.77-3.77C18.54 1.14 15.5 0 12 0 7.31 0 3.25 2.69 1.27 6.62l4.39 3.41C6.7 6.91 9.14 5.04 12 5.04Z"
                />
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.51h6.45c-.28 1.49-1.12 2.75-2.38 3.6l3.69 2.86c2.16-1.99 3.73-4.92 3.73-8.7Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.66 14.97a7.2 7.2 0 0 1 0-4.94L1.27 6.62a12 12 0 0 0 0 10.76l4.39-3.41Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.69-2.86c-1.07.72-2.45 1.15-4.26 1.15-2.86 0-5.3-1.87-6.34-4.41l-4.39 3.41C3.25 21.31 7.31 24 12 24Z"
                />
              </svg>
            </div>
            <h3>Đăng nhập với {{ providerMeta.name }}</h3>
            <p>{{ providerMeta.subtitle }}</p>
          </div>

          <div v-if="errorMessage" class="alert alert-error">
            {{ errorMessage }}
          </div>

          <div class="social-account-list">
            <button
              v-for="acc in presetAccounts"
              :key="acc.email"
              type="button"
              class="social-account-item"
              :disabled="loading"
              @click="authenticate(acc)"
            >
              <span class="social-account-avatar" :class="providerMeta.badgeClass">
                {{ acc.fullName.charAt(0).toUpperCase() }}
              </span>
              <span class="social-account-meta">
                <strong>{{ acc.fullName }}</strong>
                <small>{{ acc.email }}</small>
              </span>
              <span class="social-account-action">Tiếp tục →</span>
            </button>
          </div>

          <div class="social-custom-section">
            <button
              type="button"
              class="link-btn"
              :disabled="loading"
              @click="showCustomForm = !showCustomForm"
            >
              {{ showCustomForm ? 'Ẩn nhập tài khoản khác' : '+ Sử dụng tài khoản khác' }}
            </button>

            <form v-if="showCustomForm" class="social-custom-form" @submit.prevent="handleCustomSubmit">
              <div class="field">
                <label for="social-name">Họ và tên</label>
                <div class="input-wrap">
                  <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 20a8 8 0 0 1 16 0" />
                  </svg>
                  <input
                    id="social-name"
                    v-model="customForm.fullName"
                    type="text"
                    placeholder="Nhập họ tên"
                    required
                  />
                </div>
              </div>

              <div class="field">
                <label for="social-email">Email {{ providerMeta.name }}</label>
                <div class="input-wrap">
                  <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                    <rect x="3" y="5" width="18" height="14" rx="2.5" />
                    <path d="m3 7 9 6 9-6" />
                  </svg>
                  <input
                    id="social-email"
                    v-model="customForm.email"
                    type="email"
                    placeholder="example@gmail.com"
                    required
                  />
                </div>
              </div>

              <button type="submit" class="submit-btn" :disabled="loading">
                <span>{{ loading ? 'Đang xác thực...' : `Tiếp tục với ${providerMeta.name}` }}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

