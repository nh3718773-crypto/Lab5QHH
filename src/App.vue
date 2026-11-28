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

    const user = loginWithSocial({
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
  <main class="auth-page">
    <div class="bg-orb orb-1" aria-hidden="true"></div>
    <div class="bg-orb orb-2" aria-hidden="true"></div>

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
  overflow: hidden;
  background: radial-gradient(circle at top left, #1e1b4b 0%, #0f172a 55%, #090d16 100%);
}

.bg-orb {
  position: absolute;
  border-radius: 999px;
  filter: blur(80px);
  opacity: 0.45;
  pointer-events: none;
  animation: orb-float 12s ease-in-out infinite alternate;
}

.orb-1 {
  width: 360px;
  height: 360px;
  top: -80px;
  left: -60px;
  background: radial-gradient(circle, #6366f1, #4f46e5);
}

.orb-2 {
  width: 320px;
  height: 320px;
  right: -60px;
  bottom: -80px;
  background: radial-gradient(circle, #a855f7, #ec4899);
  animation-delay: -6s;
}

@keyframes orb-float {
  from {
    transform: translate3d(0, 0, 0) scale(1);
  }
  to {
    transform: translate3d(24px, -20px, 0) scale(1.08);
  }
}

.auth-card {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 430px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(18px);
  padding: 28px;
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.65);
  box-shadow:
    0 24px 48px -12px rgba(2, 6, 23, 0.45),
    0 0 0 1px rgba(99, 102, 241, 0.1);
  display: flex;
  flex-direction: column;
  gap: 18px;
  overflow: hidden;
  transition:
    transform 0.35s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.35s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.35s ease;
}

.auth-card::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  background: radial-gradient(
    340px circle at var(--mx, 50%) var(--my, 50%),
    rgba(99, 102, 241, 0.14),
    rgba(168, 85, 247, 0.06) 40%,
    transparent 70%
  );
  transition: opacity 0.3s ease;
}

.auth-card.is-hovered::before {
  opacity: 1;
}

.auth-card:hover {
  transform: translateY(-4px);
  border-color: rgba(165, 180, 252, 0.9);
  box-shadow:
    0 32px 64px -14px rgba(2, 6, 23, 0.55),
    0 0 36px -8px rgba(99, 102, 241, 0.35);
}

.auth-card > * {
  position: relative;
  z-index: 1;
}

.tabs {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: #f1f5f9;
  padding: 4px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
}

.tab-indicator {
  position: absolute;
  top: 4px;
  left: 4px;
  width: calc(50% - 4px);
  height: calc(100% - 8px);
  border-radius: 9px;
  background: #ffffff;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.1);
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
  border-radius: 9px;
  background: transparent;
  color: #64748b;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: color 0.2s ease, transform 0.18s ease;
}

.tab-btn:hover:not(.active) {
  color: #1e293b;
  transform: translateY(-1px);
}

.tab-btn.active {
  color: #4f46e5;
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
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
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
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12.5px;
  font-weight: 700;
  background: #e2e8f0;
  color: #64748b;
  transition: all 0.25s ease;
}

.step-dot svg {
  width: 14px;
  height: 14px;
}

.step-label {
  font-size: 11.5px;
  font-weight: 600;
  color: #64748b;
  transition: color 0.25s ease;
}

.step-item.active .step-dot {
  background: #4f46e5;
  color: #ffffff;
  box-shadow: 0 0 0 4px rgba(79, 70, 229, 0.16);
}

.step-item.active .step-label {
  color: #4f46e5;
}

.step-item.completed .step-dot {
  background: #10b981;
  color: #ffffff;
}

.step-item.completed .step-label {
  color: #059669;
}

.otp-demo-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 11px;
  background: #eef2ff;
  border: 1px dashed #818cf8;
  font-size: 13px;
  color: #312e81;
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
  color: #4f46e5;
}

.otp-fill-btn {
  padding: 6px 10px;
  border: 1px solid #a5b4fc;
  background: #ffffff;
  color: #4f46e5;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.18s ease;
}

.otp-fill-btn:hover {
  background: #4f46e5;
  color: #ffffff;
  border-color: #4f46e5;
  transform: translateY(-1px);
  box-shadow: 0 4px 10px -2px rgba(79, 70, 229, 0.35);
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
  color: #0f172a;
  background: #f8fafc;
  border: 1.5px solid #e2e8f0;
  border-radius: 11px;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease,
    transform 0.18s ease;
}

.otp-box:hover {
  border-color: #a5b4fc;
  background: #ffffff;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px -4px rgba(79, 70, 229, 0.16);
}

.otp-box:focus {
  outline: none;
  border-color: #4f46e5;
  background: #ffffff;
  box-shadow: 0 0 0 4px rgba(79, 70, 229, 0.16);
  transform: translateY(-1px);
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
  color: #4f46e5;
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
  color: #94a3b8;
  pointer-events: none;
  transition: color 0.2s ease, transform 0.2s ease;
}

.input-wrap input {
  width: 100%;
  padding: 11px 12px 11px 40px;
  border: 1.5px solid #e2e8f0;
  border-radius: 10px;
  font-size: 14px;
  color: #0f172a;
  background: #f8fafc;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease,
    transform 0.2s ease;
}

.input-wrap.has-action input {
  padding-right: 44px;
}

.input-wrap input::placeholder {
  color: #94a3b8;
}

.input-wrap:hover input {
  border-color: #a5b4fc;
  background: #ffffff;
  box-shadow: 0 4px 12px -4px rgba(79, 70, 229, 0.14);
}

.input-wrap:hover .input-icon {
  color: #6366f1;
}

.input-wrap input:focus {
  outline: none;
  border-color: #4f46e5;
  background: #ffffff;
  box-shadow:
    0 0 0 4px rgba(79, 70, 229, 0.14),
    0 6px 16px -6px rgba(79, 70, 229, 0.25);
}

.input-wrap:focus-within .input-icon {
  color: #4f46e5;
  transform: scale(1.08);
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
  color: #64748b;
  border-radius: 8px;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    border-color 0.2s ease,
    transform 0.15s ease;
}

.toggle-btn svg {
  width: 17px;
  height: 17px;
}

.toggle-btn:hover {
  background: #eef2ff;
  color: #4f46e5;
  border-color: #c7d2fe;
  transform: scale(1.05);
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
  border-radius: 8px;
  font-size: 13.5px;
  color: #475569;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.checkbox-row:hover {
  background: #eef2ff;
  color: #312e81;
}

.checkbox-row input[type='checkbox'] {
  width: 16px;
  height: 16px;
  accent-color: #4f46e5;
  cursor: pointer;
}

.submit-btn {
  position: relative;
  overflow: hidden;
  margin-top: 4px;
  padding: 12px 18px;
  border: none;
  border-radius: 11px;
  background: linear-gradient(135deg, #4f46e5 0%, #6366f1 50%, #7c3aed 100%);
  background-size: 180% 180%;
  background-position: 0% 50%;
  color: #ffffff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-shadow: 0 8px 20px -6px rgba(79, 70, 229, 0.45);
  transition:
    transform 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.22s ease,
    background-position 0.4s ease;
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
    rgba(255, 255, 255, 0.38) 50%,
    transparent 100%
  );
  transform: skewX(-20deg);
  transition: left 0.55s ease;
}

.submit-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  background-position: 100% 50%;
  box-shadow:
    0 14px 28px -6px rgba(79, 70, 229, 0.58),
    0 0 20px -4px rgba(124, 58, 237, 0.4);
}

.submit-btn:hover:not(:disabled)::after {
  left: 145%;
}

.submit-btn:active:not(:disabled) {
  transform: translateY(0) scale(0.985);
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
  color: #64748b;
}

.link-btn {
  position: relative;
  background: none;
  border: none;
  color: #4f46e5;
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
  color: #4338ca;
}

.link-btn:hover::after {
  transform: scaleX(1);
  transform-origin: left;
}

.alert {
  padding: 10px 12px;
  border-radius: 10px;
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
  border-radius: 999px;
  overflow: hidden;
  background: linear-gradient(135deg, #4f46e5, #7c3aed);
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
  border: 1.5px solid #e2e8f0;
  border-radius: 10px;
  background: #ffffff;
  color: #1e293b;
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
  box-shadow: 0 8px 18px -6px rgba(15, 23, 42, 0.16);
}

.social-btn-facebook:hover:not(:disabled) {
  border-color: #93c5fd;
  background: #eff6ff;
  color: #1d4ed8;
}

.social-btn-google:hover:not(:disabled) {
  border-color: #cbd5e1;
  background: #f8fafc;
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
  margin-top: 8px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  background: #eef2ff;
  color: #4f46e5;
}

.provider-badge.is-facebook {
  background: #eff6ff;
  color: #1877f2;
}

.provider-badge.is-google {
  background: #fef2f2;
  color: #dc2626;
}

.social-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(6px);
}

.social-modal {
  position: relative;
  width: 100%;
  max-width: 400px;
  background: #ffffff;
  border-radius: 18px;
  padding: 24px;
  box-shadow: 0 24px 48px -12px rgba(2, 6, 23, 0.45);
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
  border: none;
  border-radius: 8px;
  background: #f1f5f9;
  color: #64748b;
  font-size: 14px;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.social-modal-close:hover:not(:disabled) {
  background: #e2e8f0;
  color: #0f172a;
}

.social-modal-header {
  text-align: center;
}

.social-modal-logo {
  width: 48px;
  height: 48px;
  margin: 0 auto 10px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.social-modal-logo svg {
  width: 26px;
  height: 26px;
}

.social-modal-header h3 {
  margin: 0;
  font-size: 18px;
  color: #0f172a;
}

.social-modal-header p {
  margin: 4px 0 0;
  font-size: 13px;
  color: #64748b;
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
  border: 1.5px solid #e2e8f0;
  border-radius: 12px;
  background: #f8fafc;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    transform 0.18s ease;
}

.social-account-item:hover:not(:disabled) {
  border-color: #a5b4fc;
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
  border-radius: 999px;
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
  background: linear-gradient(135deg, #ea4335, #fbbc05);
}

.social-account-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.social-account-meta strong {
  font-size: 14px;
  color: #0f172a;
}

.social-account-meta small {
  font-size: 12.5px;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.social-account-action {
  font-size: 12.5px;
  font-weight: 600;
  color: #4f46e5;
}

.social-custom-section {
  border-top: 1px solid #e2e8f0;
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
  max-width: 920px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.home-navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 14px 20px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.65);
  box-shadow: 0 18px 40px -12px rgba(2, 6, 23, 0.4);
}

.home-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 16px;
  font-weight: 700;
  color: #0f172a;
}

.home-brand-dot {
  width: 12px;
  height: 12px;
  border-radius: 999px;
  background: linear-gradient(135deg, #4f46e5, #a855f7);
  box-shadow: 0 0 12px rgba(99, 102, 241, 0.6);
}

.home-user-bar {
  display: flex;
  align-items: center;
  gap: 12px;
}

.home-avatar-sm {
  width: 38px;
  height: 38px;
  border-radius: 999px;
  overflow: hidden;
  background: linear-gradient(135deg, #4f46e5, #7c3aed);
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
  font-size: 14px;
  color: #0f172a;
}

.home-user-text small {
  font-size: 12px;
  color: #64748b;
}

.home-logout-btn {
  padding: 8px 14px;
  border: none;
  border-radius: 10px;
  background: linear-gradient(135deg, #ef4444 0%, #f43f5e 100%);
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.2s ease;
}

.home-logout-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 8px 18px -6px rgba(239, 68, 68, 0.55);
}

.home-hero {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
  padding: 28px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.65);
  box-shadow: 0 24px 48px -12px rgba(2, 6, 23, 0.45);
  text-align: left;
}

.home-hero-avatar {
  width: 76px;
  height: 76px;
  border-radius: 999px;
  overflow: hidden;
  background: linear-gradient(135deg, #4f46e5, #7c3aed);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30px;
  font-weight: 700;
  flex-shrink: 0;
  box-shadow: 0 12px 26px -6px rgba(79, 70, 229, 0.5);
}

.home-hero-content h1 {
  margin: 8px 0 6px;
  font-size: 24px;
  color: #0f172a;
}

.home-hero-content p {
  margin: 0;
  font-size: 14.5px;
  color: #475569;
}

.home-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.home-stat-card {
  padding: 20px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.65);
  box-shadow: 0 16px 32px -12px rgba(2, 6, 23, 0.35);
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.stat-label {
  font-size: 12.5px;
  font-weight: 600;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.stat-value {
  font-size: 18px;
  color: #0f172a;
}

.stat-value.stat-active {
  color: #16a34a;
}

.stat-desc {
  margin: 0;
  font-size: 13px;
  color: #64748b;
}
</style>
