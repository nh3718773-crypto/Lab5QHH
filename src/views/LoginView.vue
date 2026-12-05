<script setup>
import { ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import ForgotPasswordForm from '../components/ForgotPasswordForm.vue'
import LoginForm from '../components/LoginForm.vue'
import RegisterForm from '../components/RegisterForm.vue'
import SocialAuthModal from '../components/SocialAuthModal.vue'
import { useAuthStore } from '../stores/authStore'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { mode, notice, guardError, socialError, socialProvider } = storeToRefs(authStore)

const cardGlow = ref({ x: 50, y: 50, active: false })

const handleMouseMove = (event) => {
  const rect = event.currentTarget.getBoundingClientRect()
  const x = ((event.clientX - rect.left) / rect.width) * 100
  const y = ((event.clientY - rect.top) / rect.height) * 100
  cardGlow.value = { x, y, active: true }
}

const handleMouseLeave = () => {
  cardGlow.value.active = false
}

/**
 * Chuyển hướng sau khi đăng nhập thành công về trang được yêu cầu trước đó (redirect) hoặc trang chủ.
 */
const navigateAfterAuth = () => {
  const redirectPath = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
  router.push(redirectPath)
}

const handleLoginSuccess = async (user) => {
  await authStore.onLoginSuccess(user)
  navigateAfterAuth()
}

const handleSocialAuthenticated = async (user) => {
  await authStore.onSocialAuthenticated(user)
  navigateAfterAuth()
}

const handleSocialLogin = async (provider) => {
  await authStore.handleSocialLogin(provider)
  if (authStore.isAuthenticated) {
    navigateAfterAuth()
  }
}
</script>

<template>
  <main class="auth-page">
    <div class="auth-card" :class="{ 'is-hovered': cardGlow.active }"
      :style="{ '--mx': `${cardGlow.x}%`, '--my': `${cardGlow.y}%` }" @mousemove="handleMouseMove"
      @mouseleave="handleMouseLeave">
      <div class="auth-top-bar">
        <RouterLink to="/" class="back-shop-link">← Quay lại cửa hàng Technologia</RouterLink>
      </div>

      <div v-if="mode !== 'forgot'" class="tabs" role="tablist">
        <span class="tab-indicator" :class="{ 'is-register': mode === 'register' }" aria-hidden="true"></span>
        <button type="button" class="tab-btn" :class="{ active: mode === 'login' }"
          @click="authStore.switchMode('login')">
          Đăng nhập
        </button>
        <button type="button" class="tab-btn" :class="{ active: mode === 'register' }"
          @click="authStore.switchMode('register')">
          Đăng ký
        </button>
      </div>

      <Transition name="alert-pop">
        <div v-if="guardError" class="alert alert-error">{{ guardError }}</div>
      </Transition>

      <Transition name="alert-pop">
        <div v-if="notice" class="alert alert-success">{{ notice }}</div>
      </Transition>

      <Transition name="alert-pop">
        <div v-if="socialError" class="alert alert-error">{{ socialError }}</div>
      </Transition>

      <Transition name="form-swap" mode="out-in">
        <LoginForm v-if="mode === 'login'" key="login" @switch-to-register="authStore.switchMode('register')"
          @switch-to-forgot="authStore.switchMode('forgot')" @login-success="handleLoginSuccess"
          @social-login="handleSocialLogin" />
        <RegisterForm v-else-if="mode === 'register'" key="register" @switch-to-login="authStore.switchMode('login')"
          @register-success="authStore.onRegisterSuccess" @social-login="handleSocialLogin" />
        <ForgotPasswordForm v-else key="forgot" @switch-to-login="authStore.switchMode('login')"
          @reset-success="authStore.onResetSuccess" />
      </Transition>
    </div>

    <SocialAuthModal :provider="socialProvider" @close="authStore.closeSocialModal"
      @authenticated="handleSocialAuthenticated" />
  </main>
</template>

<style scoped>
.auth-top-bar {
  display: flex;
  justify-content: flex-start;
}

.back-shop-link {
  font-size: 13px;
  font-weight: 700;
  color: #2563eb;
  text-decoration: none;
}

.back-shop-link:hover {
  text-decoration: underline;
}
</style>
