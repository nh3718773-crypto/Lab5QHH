import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  clearSession,
  getSavedSession,
  getSavedToken,
  loginWithSocial,
  updateUserProfile,
} from '../services/authStorage'
import { hasOAuthConfig, signInWithFacebook, signInWithGoogle } from '../services/socialOAuth'
import { useShopStore } from './shopStore'

export const useAuthStore = defineStore('auth', () => {
  const mode = ref('login') // 'login' | 'register' | 'forgot'
  const currentUser = ref(getSavedSession())
  const token = ref(getSavedToken())
  const notice = ref('')
  const guardError = ref('')
  const socialError = ref('')
  const socialLoading = ref(false)
  const socialProvider = ref(null)
  const profileSaving = ref(false)

  const isAuthenticated = computed(() => Boolean(currentUser.value && token.value))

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

  /**
   * Chuyển đổi giữa các form Đăng nhập, Đăng ký và Quên mật khẩu.
   */
  const switchMode = (nextMode) => {
    mode.value = nextMode
    notice.value = ''
    guardError.value = ''
    socialError.value = ''
  }

  /**
   * Đặt thông báo lỗi đỏ khi Route Guard chặn người dùng chưa đăng nhập.
   */
  const setGuardError = (message) => {
    guardError.value = message
    notice.value = ''
  }

  /**
   * Hoàn tất đăng nhập bằng tài khoản thường, lưu user/token và đồng bộ giỏ hàng tạm.
   */
  const onLoginSuccess = async (userWithToken) => {
    const { token: nextToken, ...user } = userWithToken
    currentUser.value = user
    token.value = nextToken || getSavedToken()
    guardError.value = ''
    socialError.value = ''
    notice.value = 'Đăng nhập thành công!'
    await useShopStore().syncAfterLogin(user.id)
  }

  /**
   * Hoàn tất đăng nhập qua Facebook/Google và lưu token vào store.
   */
  const onSocialAuthenticated = async (userWithToken) => {
    const { token: nextToken, ...user } = userWithToken
    const providerName = user.provider === 'facebook' ? 'Facebook' : 'Google'
    socialProvider.value = null
    currentUser.value = user
    token.value = nextToken || getSavedToken()
    guardError.value = ''
    socialError.value = ''
    notice.value = `Đăng nhập qua ${providerName} thành công!`
    await useShopStore().syncAfterLogin(user.id)
  }

  /**
   * Khởi chạy luồng đăng nhập mạng xã hội (OAuth thật hoặc modal chọn tài khoản demo).
   */
  const handleSocialLogin = async (provider) => {
    if (socialLoading.value) return
    socialError.value = ''
    guardError.value = ''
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
      await onSocialAuthenticated(user)
    } catch (err) {
      socialError.value = err.message || 'Đăng nhập mạng xã hội thất bại.'
    } finally {
      socialLoading.value = false
    }
  }

  /**
   * Đóng modal đăng nhập mạng xã hội.
   */
  const closeSocialModal = () => {
    socialProvider.value = null
  }

  /**
   * Xử lý sau khi đăng ký thành công: thông báo xanh và chuyển về form Đăng nhập.
   */
  const onRegisterSuccess = (user) => {
    guardError.value = ''
    notice.value = `Đăng ký thành công cho ${user.fullName}! Vui lòng đăng nhập.`
    mode.value = 'login'
  }

  /**
   * Xử lý sau khi đặt lại mật khẩu qua OTP thành công.
   */
  const onResetSuccess = ({ email }) => {
    guardError.value = ''
    notice.value = `Đặt lại mật khẩu thành công cho ${email}! Vui lòng đăng nhập bằng mật khẩu mới.`
    mode.value = 'login'
  }

  /**
   * Cập nhật thông tin hồ sơ của người dùng đang đăng nhập qua API.
   */
  const updateProfile = async ({ fullName, phone, address, avatarUrl }) => {
    if (!currentUser.value) {
      throw new Error('Vui lòng đăng nhập trước khi cập nhật hồ sơ.')
    }
    profileSaving.value = true
    try {
      const updated = await updateUserProfile({
        userId: currentUser.value.id,
        email: currentUser.value.email,
        fullName,
        phone,
        address,
        avatarUrl,
      })
      currentUser.value = updated
      return updated
    } finally {
      profileSaving.value = false
    }
  }

  /**
   * Đăng xuất người dùng, xóa token/session và làm sạch dữ liệu cá nhân trong shopStore.
   */
  const logout = () => {
    clearSession()
    currentUser.value = null
    token.value = ''
    guardError.value = ''
    notice.value = 'Bạn đã đăng xuất khỏi hệ thống.'
    useShopStore().resetShopState()
  }

  return {
    mode,
    currentUser,
    token,
    notice,
    guardError,
    socialError,
    socialLoading,
    socialProvider,
    profileSaving,
    isAuthenticated,
    userInitial,
    providerInfo,
    switchMode,
    setGuardError,
    onLoginSuccess,
    onSocialAuthenticated,
    handleSocialLogin,
    closeSocialModal,
    onRegisterSuccess,
    onResetSuccess,
    updateProfile,
    logout,
  }
})
