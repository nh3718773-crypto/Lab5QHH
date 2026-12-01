<script setup>
import { ref } from 'vue'
import ForgotPasswordForm from './components/ForgotPasswordForm.vue'
import HomePage from './components/HomePage.vue'
import LoginForm from './components/LoginForm.vue'
import RegisterForm from './components/RegisterForm.vue'
import SocialAuthModal from './components/SocialAuthModal.vue'
import { clearSession, getSavedSession, loginWithSocial } from './services/authStorage'
import { hasOAuthConfig, signInWithFacebook, signInWithGoogle } from './services/socialOAuth'

const mode = ref('login') // 'login' | 'register' | 'forgot'
const currentUser = ref(getSavedSession())
const notice = ref('')
const socialError = ref('')
const socialLoading = ref(false)
const socialProvider = ref(null)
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

const switchMode = (nextMode) => {
  mode.value = nextMode
  notice.value = ''
  socialError.value = ''
}

const onLoginSuccess = (user) => {
  currentUser.value = user
  socialError.value = ''
  notice.value = 'Đăng nhập thành công!'
}

const onSocialAuthenticated = (user) => {
  const providerName = user.provider === 'facebook' ? 'Facebook' : 'Google'
  socialProvider.value = null
  currentUser.value = user
  notice.value = `Đăng nhập qua ${providerName} thành công!`
}

const handleSocialLogin = async (provider) => {
  if (socialLoading.value) return
  socialError.value = ''
  notice.value = ''

  if (!hasOAuthConfig(provider)) {
    socialProvider.value = provider
    return
  }

  socialLoading.value = true

  try {
    const profile =
      provider === 'facebook' ? await signInWithFacebook() : await signInWithGoogle()

    const user = await loginWithSocial({
      ...profile,
      remember: true,
    })
    onSocialAuthenticated(user)
  } catch (err) {
    socialError.value = err.message || 'Đăng nhập mạng xã hội thất bại.'
  } finally {
    socialLoading.value = false
  }
}

const onRegisterSuccess = (user) => {
  notice.value = `Đăng ký thành công cho ${user.fullName}! Vui lòng đăng nhập.`
  mode.value = 'login'
}

const onResetSuccess = ({ email }) => {
  notice.value = `Đặt lại mật khẩu thành công cho ${email}! Vui lòng đăng nhập bằng mật khẩu mới.`
  mode.value = 'login'
}

const logout = () => {
  clearSession()
  currentUser.value = null
  notice.value = 'Bạn đã đăng xuất khỏi hệ thống.'
}
</script>

<template>
  <main class="auth-page" :class="{ 'is-storefront': currentUser }">
    <Transition name="form-swap" mode="out-in">
      <HomePage
        v-if="currentUser"
        key="home"
        :user="currentUser"
        :notice="notice"
        @logout="logout"
      />

      <div
        v-else
        key="auth"
        class="auth-card"
        :class="{ 'is-hovered': cardGlow.active }"
        :style="{ '--mx': `${cardGlow.x}%`, '--my': `${cardGlow.y}%` }"
        @mousemove="handleMouseMove"
        @mouseleave="handleMouseLeave"
      >
        <div v-if="mode !== 'forgot'" class="tabs" role="tablist">
          <span
            class="tab-indicator"
            :class="{ 'is-register': mode === 'register' }"
            aria-hidden="true"
          ></span>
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

        <Transition name="alert-pop">
          <div v-if="notice" class="alert alert-success">{{ notice }}</div>
        </Transition>

        <Transition name="alert-pop">
          <div v-if="socialError" class="alert alert-error">{{ socialError }}</div>
        </Transition>

        <Transition name="form-swap" mode="out-in">
          <LoginForm
            v-if="mode === 'login'"
            key="login"
            @switch-to-register="switchMode('register')"
            @switch-to-forgot="switchMode('forgot')"
            @login-success="onLoginSuccess"
            @social-login="handleSocialLogin"
          />
          <RegisterForm
            v-else-if="mode === 'register'"
            key="register"
            @switch-to-login="switchMode('login')"
            @register-success="onRegisterSuccess"
            @social-login="handleSocialLogin"
          />
          <ForgotPasswordForm
            v-else
            key="forgot"
            @switch-to-login="switchMode('login')"
            @reset-success="onResetSuccess"
          />
        </Transition>
      </div>
    </Transition>

    <SocialAuthModal
      :provider="socialProvider"
      @close="socialProvider = null"
      @authenticated="onSocialAuthenticated"
    />
  </main>
</template>

<style>
.auth-page {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  background: #f4f5f7;
}

.auth-page.is-storefront {
  padding: 0;
  align-items: stretch;
  justify-content: flex-start;
  background: #f4f5f7;
}

.auth-card {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 430px;
  background: #ffffff;
  padding: 28px;
  border-radius: 0;
  border: 1px solid #d1d5db;
  box-shadow: 0 12px 30px -10px rgba(15, 23, 42, 0.12);
  display: flex;
  flex-direction: column;
  gap: 18px;
  overflow: hidden;
  transition:
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.28s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.28s ease;
}

.auth-card::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  background: radial-gradient(
    320px circle at var(--mx, 50%) var(--my, 50%),
    rgba(37, 99, 235, 0.06),
    transparent 70%
  );
  transition: opacity 0.3s ease;
}

.auth-card.is-hovered::before {
  opacity: 1;
}

.auth-card:hover {
  transform: translateY(-3px);
  border-color: #111827;
  box-shadow: 0 18px 36px -12px rgba(15, 23, 42, 0.16);
}

.auth-card > * {
  position: relative;
  z-index: 1;
}

.tabs {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: #f3f4f6;
  padding: 4px;
  border-radius: 0;
  border: 1px solid #e5e7eb;
}

.tab-indicator {
  position: absolute;
  top: 4px;
  left: 4px;
  width: calc(50% - 4px);
  height: calc(100% - 8px);
  border-radius: 0;
  background: #ffffff;
  border: 1px solid #d1d5db;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

.tab-indicator.is-register {
  transform: translateX(100%);
}

.tab-btn {
  position: relative;
  z-index: 1;
  padding: 10px 12px;
  border: none;
  border-radius: 0;
  background: transparent;
  color: #6b7280;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: color 0.2s ease;
}

.tab-btn:hover:not(.active) {
  color: #111827;
}

.tab-btn.active {
  color: #2563eb;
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
  letter-spacing: -0.02em;
}

.subtitle {
  margin: 6px 0 0;
  font-size: 13.5px;
  color: #64748b;
  line-height: 1.45;
}

.stepper {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  padding: 10px 12px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 0;
}

.step-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  text-align: center;
}

.step-dot {
  width: 26px;
  height: 26px;
  border-radius: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12.5px;
  font-weight: 700;
  background: #e5e7eb;
  color: #6b7280;
  transition: all 0.25s ease;
}

.step-dot svg {
  width: 14px;
  height: 14px;
}

.step-label {
  font-size: 11.5px;
  font-weight: 600;
  color: #6b7280;
  transition: color 0.25s ease;
}

.step-item.active .step-dot {
  background: #2563eb;
  color: #ffffff;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.16);
}

.step-item.active .step-label {
  color: #2563eb;
}

.step-item.completed .step-dot {
  background: #16a34a;
  color: #ffffff;
}

.step-item.completed .step-label {
  color: #15803d;
}

.otp-demo-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 0;
  background: #eff6ff;
  border: 1px dashed #60a5fa;
  font-size: 13px;
  color: #1e3a8a;
}

.otp-demo-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.otp-demo-badge {
  display: inline-block;
  align-self: flex-start;
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #2563eb;
}

.otp-fill-btn {
  padding: 6px 10px;
  border: 1px solid #93c5fd;
  background: #ffffff;
  color: #2563eb;
  border-radius: 0;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.18s ease;
}

.otp-fill-btn:hover {
  background: #2563eb;
  color: #ffffff;
  border-color: #2563eb;
}

.otp-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
}

.otp-box {
  width: 100%;
  height: 48px;
  text-align: center;
  font-size: 20px;
  font-weight: 700;
  color: #111827;
  background: #f9fafb;
  border: 1px solid #d1d5db;
  border-radius: 0;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease;
}

.otp-box:hover {
  border-color: #2563eb;
  background: #ffffff;
}

.otp-box:focus {
  outline: none;
  border-color: #2563eb;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);
}

.otp-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
}

.resend-wait {
  color: #64748b;
  font-size: 13px;
  font-weight: 500;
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
  transition: color 0.2s ease;
}

.field:hover label,
.field:focus-within label {
  color: #2563eb;
}

.input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.input-icon {
  position: absolute;
  left: 12px;
  width: 18px;
  height: 18px;
  color: #9ca3af;
  pointer-events: none;
  transition: color 0.2s ease;
}

.input-wrap input {
  width: 100%;
  padding: 11px 12px 11px 40px;
  border: 1px solid #d1d5db;
  border-radius: 0;
  font-size: 14px;
  color: #111827;
  background: #f9fafb;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease;
}

.input-wrap.has-action input {
  padding-right: 44px;
}

.input-wrap input::placeholder {
  color: #9ca3af;
}

.input-wrap:hover input {
  border-color: #2563eb;
  background: #ffffff;
}

.input-wrap:hover .input-icon {
  color: #2563eb;
}

.input-wrap input:focus {
  outline: none;
  border-color: #2563eb;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);
}

.input-wrap:focus-within .input-icon {
  color: #2563eb;
}

.toggle-btn {
  position: absolute;
  right: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid transparent;
  background: transparent;
  color: #6b7280;
  border-radius: 0;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    border-color 0.2s ease;
}

.toggle-btn svg {
  width: 17px;
  height: 17px;
}

.toggle-btn:hover {
  background: #eff6ff;
  color: #2563eb;
  border-color: #bfdbfe;
}

.toggle-btn:active {
  transform: scale(0.95);
}

.form-options {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.checkbox-row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  margin-left: -8px;
  border-radius: 0;
  font-size: 13.5px;
  color: #4b5563;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.checkbox-row:hover {
  background: #eff6ff;
  color: #1e40af;
}

.checkbox-row input[type='checkbox'] {
  width: 16px;
  height: 16px;
  accent-color: #2563eb;
  cursor: pointer;
}

.submit-btn {
  position: relative;
  overflow: hidden;
  margin-top: 4px;
  padding: 12px 18px;
  border: none;
  border-radius: 0;
  background: #2563eb;
  color: #ffffff;
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition:
    background-color 0.2s ease,
    transform 0.2s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.2s ease;
}

.submit-btn::after {
  content: '';
  position: absolute;
  top: 0;
  left: -120%;
  width: 65%;
  height: 100%;
  background: linear-gradient(
    110deg,
    transparent 0%,
    rgba(255, 255, 255, 0.32) 50%,
    transparent 100%
  );
  transform: skewX(-20deg);
  transition: left 0.5s ease;
}

.submit-btn:hover:not(:disabled) {
  background: #1d4ed8;
  transform: translateY(-2px);
  box-shadow: 0 10px 22px -6px rgba(37, 99, 235, 0.45);
}

.submit-btn:hover:not(:disabled)::after {
  left: 145%;
}

.submit-btn:active:not(:disabled) {
  transform: translateY(0) scale(0.99);
}

.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-arrow {
  width: 17px;
  height: 17px;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.submit-btn:hover:not(:disabled) .btn-arrow {
  transform: translateX(4px);
}

.switch-text {
  text-align: center;
  font-size: 13.5px;
  margin: 2px 0 0;
  color: #6b7280;
}

.link-btn {
  position: relative;
  background: none;
  border: none;
  color: #2563eb;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 0;
  font-size: 13.5px;
  transition: color 0.2s ease;
}

.link-btn::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 1.5px;
  background: currentColor;
  transform: scaleX(0);
  transform-origin: right;
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
}

.link-btn:hover {
  color: #1d4ed8;
}

.link-btn:hover::after {
  transform: scaleX(1);
  transform-origin: left;
}

.alert {
  padding: 10px 12px;
  border-radius: 0;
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
  width: 100%;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #15803d;
}

.profile-card {
  text-align: center;
  align-items: center;
}

.avatar {
  width: 72px;
  height: 72px;
  border-radius: 0;
  overflow: hidden;
  background: #2563eb;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  font-weight: 700;
  box-shadow: 0 10px 24px -6px rgba(79, 70, 229, 0.5);
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar:hover {
  transform: scale(1.08) rotate(3deg);
  box-shadow: 0 14px 30px -6px rgba(124, 58, 237, 0.6);
}

.profile-info h2 {
  margin: 0;
  font-size: 21px;
  color: #0f172a;
}

.profile-email {
  margin: 4px 0 0;
  font-size: 14px;
  color: #64748b;
}

.logout-btn {
  width: 100%;
  background: linear-gradient(135deg, #ef4444 0%, #f43f5e 100%);
  box-shadow: 0 8px 20px -6px rgba(239, 68, 68, 0.45);
}

.logout-btn:hover:not(:disabled) {
  box-shadow:
    0 14px 28px -6px rgba(239, 68, 68, 0.55),
    0 0 20px -4px rgba(244, 63, 94, 0.4);
}

.form-swap-enter-active,
.form-swap-leave-active {
  transition: opacity 0.2s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.form-swap-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.form-swap-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.alert-pop-enter-active,
.alert-pop-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.alert-pop-enter-from,
.alert-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}

.social-auth {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 2px;
}

.social-divider {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12.5px;
  font-weight: 500;
  color: #94a3b8;
}

.social-divider::before,
.social-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: #e2e8f0;
}

.social-divider span {
  padding: 0 12px;
}

.social-buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.social-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 14px;
  border: 1px solid #d1d5db;
  border-radius: 0;
  background: #ffffff;
  color: #111827;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition:
    transform 0.2s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease;
}

.social-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 8px 18px -6px rgba(15, 23, 42, 0.14);
}

.social-btn-facebook:hover:not(:disabled) {
  border-color: #2563eb;
  background: #eff6ff;
  color: #1d4ed8;
}

.social-btn-google:hover:not(:disabled) {
  border-color: #111827;
  background: #f9fafb;
}

.social-btn:active:not(:disabled) {
  transform: translateY(0) scale(0.98);
}

.social-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.social-icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.provider-badge {
  display: inline-block;
  margin-top: 4px;
  padding: 4px 10px;
  border-radius: 0;
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  background: #eff6ff;
  color: #2563eb;
  border: 1px solid #bfdbfe;
}

.provider-badge.is-facebook {
  background: #eff6ff;
  color: #1877f2;
  border-color: #bfdbfe;
}

.provider-badge.is-google {
  background: #fef2f2;
  color: #dc2626;
  border-color: #fecaca;
}

.social-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(17, 24, 39, 0.48);
  backdrop-filter: blur(4px);
}

.social-modal {
  position: relative;
  width: 100%;
  max-width: 400px;
  background: #ffffff;
  border-radius: 0;
  border: 1px solid #d1d5db;
  padding: 24px;
  box-shadow: 0 24px 48px -12px rgba(2, 6, 23, 0.25);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.social-modal-close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 30px;
  height: 30px;
  border: 1px solid #e5e7eb;
  border-radius: 0;
  background: #f9fafb;
  color: #6b7280;
  font-size: 14px;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.social-modal-close:hover:not(:disabled) {
  background: #111827;
  color: #ffffff;
  border-color: #111827;
}

.social-modal-header {
  text-align: center;
}

.social-modal-logo {
  width: 48px;
  height: 48px;
  margin: 0 auto 10px;
  border-radius: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
}

.social-modal-logo svg {
  width: 26px;
  height: 26px;
}

.social-modal-header h3 {
  margin: 0;
  font-size: 18px;
  color: #111827;
}

.social-modal-header p {
  margin: 4px 0 0;
  font-size: 13px;
  color: #6b7280;
}

.social-account-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.social-account-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #d1d5db;
  border-radius: 0;
  background: #f9fafb;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    transform 0.18s ease;
}

.social-account-item:hover:not(:disabled) {
  border-color: #2563eb;
  background: #ffffff;
  transform: translateY(-1px);
}

.social-account-item:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.social-account-avatar {
  width: 38px;
  height: 38px;
  border-radius: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 15px;
  color: #ffffff;
  flex-shrink: 0;
}

.social-account-avatar.is-facebook {
  background: #1877f2;
}

.social-account-avatar.is-google {
  background: #dc2626;
}

.social-account-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.social-account-meta strong {
  font-size: 14px;
  color: #111827;
}

.social-account-meta small {
  font-size: 12.5px;
  color: #6b7280;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.social-account-action {
  font-size: 12.5px;
  font-weight: 600;
  color: #2563eb;
}

.social-custom-section {
  border-top: 1px solid #e5e7eb;
  padding-top: 12px;
  text-align: center;
}

.social-custom-form {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}

.home-shell {
  position: relative;
  z-index: 1;
  width: 100%;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: #f4f5f7;
}

.home-promo-bar {
  background: #111827;
  color: #ffffff;
  text-align: center;
  padding: 8px 16px;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.03em;
}

.home-navbar-wrap {
  position: sticky;
  top: 0;
  z-index: 30;
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
}

.home-navbar {
  max-width: 1180px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 14px 20px;
}

.home-main {
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 24px 20px 48px;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.home-brand {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  color: #111827;
}

.home-brand-logo {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  display: block;
}

.home-brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.1;
  text-align: left;
}

.home-brand-name {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: #111827;
}

.home-brand-tag {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #2563eb;
  margin-top: 2px;
}

.home-user-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.home-avatar-sm {
  width: 38px;
  height: 38px;
  border-radius: 0;
  overflow: hidden;
  background: #111827;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 15px;
  flex-shrink: 0;
}

.home-user-text {
  display: flex;
  flex-direction: column;
  text-align: left;
}

.home-user-text strong {
  font-size: 13.5px;
  color: #111827;
}

.home-user-text small {
  font-size: 12px;
  color: #6b7280;
}

.home-logout-btn {
  padding: 9px 14px;
  border: 1px solid #d1d5db;
  border-radius: 0;
  background: #ffffff;
  color: #dc2626;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s ease;
}

.home-logout-btn:hover {
  background: #dc2626;
  border-color: #dc2626;
  color: #ffffff;
}

.home-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.home-stat-card {
  padding: 18px 20px;
  border-radius: 0;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.home-stat-card:hover {
  border-color: #2563eb;
  box-shadow: 0 8px 20px -10px rgba(15, 23, 42, 0.14);
}

.stat-label {
  font-size: 12px;
  font-weight: 700;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.stat-value {
  font-size: 18px;
  color: #111827;
}

.stat-value.stat-active {
  color: #16a34a;
}

.stat-desc {
  margin: 0;
  font-size: 13px;
  color: #6b7280;
}
</style>
