<script setup>
import { computed, ref, watch } from 'vue'
import { loginWithSocial } from '../services/authStorage'
import { getOAuthId, saveOAuthId, signInWithFacebook, signInWithGoogle } from '../services/socialOAuth'

const props = defineProps({
  provider: {
    type: String,
    default: null,
  },
})

const emit = defineEmits(['close', 'authenticated'])

const clientIdInput = ref('')
const loading = ref(false)
const errorMessage = ref('')

const providerMeta = computed(() => {
  if (props.provider === 'facebook') {
    return {
      name: 'Facebook',
      idLabel: 'Facebook App ID',
      placeholder: 'Ví dụ: 123456789012345',
      envKey: 'VITE_FACEBOOK_APP_ID',
      consoleUrl: 'https://developers.facebook.com/apps/',
      consoleName: 'Meta for Developers',
      badgeClass: 'is-facebook',
    }
  }
  return {
    name: 'Google',
    idLabel: 'Google OAuth Client ID',
    placeholder: 'Ví dụ: 123456789-xxxx.apps.googleusercontent.com',
    envKey: 'VITE_GOOGLE_CLIENT_ID',
    consoleUrl: 'https://console.cloud.google.com/apis/credentials',
    consoleName: 'Google Cloud Console',
    badgeClass: 'is-google',
  }
})

watch(
  () => props.provider,
  (nextProvider) => {
    errorMessage.value = ''
    clientIdInput.value = nextProvider ? getOAuthId(nextProvider) : ''
  },
)

const handleSaveAndLogin = async () => {
  const cleanId = clientIdInput.value.trim()
  if (!cleanId) {
    errorMessage.value = `Vui lòng nhập ${providerMeta.value.idLabel}.`
    return
  }

  errorMessage.value = ''
  loading.value = true
  try {
    saveOAuthId(props.provider, cleanId)
    const profile =
      props.provider === 'facebook'
        ? await signInWithFacebook(cleanId)
        : await signInWithGoogle(cleanId)

    const user = loginWithSocial({
      ...profile,
      remember: true,
    })
    emit('authenticated', user)
  } catch (err) {
    errorMessage.value = err.message || `Đăng nhập ${providerMeta.value.name} thất bại.`
  } finally {
    loading.value = false
  }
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
        :aria-label="`Cấu hình đăng nhập ${providerMeta.name}`"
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
            <h3>Cấu hình {{ providerMeta.name }} OAuth</h3>
            <p>
              Nhập <strong>{{ providerMeta.idLabel }}</strong> thật từ
              <a :href="providerMeta.consoleUrl" target="_blank" rel="noopener noreferrer">
                {{ providerMeta.consoleName }}
              </a>
              (hoặc thêm <code>{{ providerMeta.envKey }}</code> vào file <code>.env</code>).
            </p>
          </div>

          <div v-if="errorMessage" class="alert alert-error">
            {{ errorMessage }}
          </div>

          <form class="social-custom-form" @submit.prevent="handleSaveAndLogin">
            <div class="field">
              <label for="oauth-client-id">{{ providerMeta.idLabel }}</label>
              <div class="input-wrap">
                <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M12 3 4 7v5c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V7l-8-4Z" />
                </svg>
                <input
                  id="oauth-client-id"
                  v-model="clientIdInput"
                  type="text"
                  :placeholder="providerMeta.placeholder"
                  required
                />
              </div>
            </div>

            <button type="submit" class="submit-btn" :disabled="loading">
              <span>{{ loading ? 'Đang mở cửa sổ đăng nhập...' : `Lưu & Đăng nhập ${providerMeta.name}` }}</span>
            </button>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
