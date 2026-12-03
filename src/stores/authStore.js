import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { clearSession, getSavedSession, loginWithSocial } from '../services/authStorage'
import { hasOAuthConfig, signInWithFacebook, signInWithGoogle } from '../services/socialOAuth'
import { useShopStore } from './shopStore'

export const useAuthStore = defineStore('auth', () => {
  const mode = ref('login') // 'login' | 'register' | 'forgot'
  const currentUser = ref(getSavedSession())
  const notice = ref('')
  const socialError = ref('')
  const socialLoading = ref(false)
  const socialProvider = ref(null)

  const isAuthenticated = computed(() => Boolean(currentUser.value))

  const userInitial = computed(() => {
    const name = currentUser.value?.fullName?.trim()
    return name ? name.charAt(0).toUpperCase() : 'U'
  })

  const providerInfo = computed(() => {
    const provider = currentUser.value?.provider
    if (provider === 'facebook') {
      return { label: 'Facebook', badgeClass: 'is-facebook' }
    }
    if (provider === 'google') {
      return { label: 'Google', badgeClass: 'is-google' }
    }
    return { label: 'Email & Mật khẩu', badgeClass: 'is-local' }
  })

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

  const closeSocialModal = () => {
    socialProvider.value = null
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
    useShopStore().resetShopState()
  }

  return {
    mode,
    currentUser,
    notice,
    socialError,
    socialLoading,
    socialProvider,
    isAuthenticated,
    userInitial,
    providerInfo,
    switchMode,
    onLoginSuccess,
    onSocialAuthenticated,
    handleSocialLogin,
    closeSocialModal,
    onRegisterSuccess,
    onResetSuccess,
    logout,
  }
})
