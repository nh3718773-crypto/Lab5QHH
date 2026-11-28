const GOOGLE_GSI_SRC = 'https://accounts.google.com/gsi/client'
const FACEBOOK_SDK_SRC = 'https://connect.facebook.net/vi_VN/sdk.js'

let googleScriptPromise = null
let facebookScriptPromise = null
let initializedFbAppId = null

function loadScript(src, id) {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id)
    if (existing) {
      resolve()
      return
    }

    const script = document.createElement('script')
    script.id = id
    script.src = src
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error(`Không thể tải SDK từ ${src}`))
    document.head.appendChild(script)
  })
}

async function ensureGoogleGsi() {
  if (window.google?.accounts?.oauth2) return
  if (!googleScriptPromise) {
    googleScriptPromise = loadScript(GOOGLE_GSI_SRC, 'google-gsi-sdk').catch((err) => {
      googleScriptPromise = null
      throw err
    })
  }
  await googleScriptPromise
  if (!window.google?.accounts?.oauth2) {
    throw new Error('Google Identity Services chưa sẵn sàng.')
  }
}

async function ensureFacebookSdk(appId) {
  if (!window.FB) {
    if (!facebookScriptPromise) {
      facebookScriptPromise = new Promise((resolve, reject) => {
        window.fbAsyncInit = () => resolve()
        loadScript(FACEBOOK_SDK_SRC, 'facebook-jssdk').catch((err) => {
          facebookScriptPromise = null
          reject(err)
        })
      })
    }
    await facebookScriptPromise
  }

  if (!window.FB) {
    throw new Error('Facebook SDK chưa sẵn sàng.')
  }

  if (initializedFbAppId !== appId) {
    window.FB.init({
      appId,
      cookie: true,
      xfbml: false,
      version: 'v21.0',
    })
    initializedFbAppId = appId
  }
}

export function hasOAuthConfig(provider) {
  if (provider === 'facebook') {
    return Boolean((import.meta.env.VITE_FACEBOOK_APP_ID || '').trim())
  }
  if (provider === 'google') {
    return Boolean((import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim())
  }
  return false
}

export async function signInWithGoogle() {
  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()
  if (!clientId) {
    throw new Error(
      'Chưa cấu hình VITE_GOOGLE_CLIENT_ID trong file .env. Vui lòng thêm Google Client ID để mở cửa sổ đăng nhập Google.',
    )
  }

  await ensureGoogleGsi()

  const accessToken = await new Promise((resolve, reject) => {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: (response) => {
        if (response?.error) {
          reject(new Error(response.error_description || 'Đăng nhập Google bị hủy hoặc thất bại.'))
          return
        }
        if (!response?.access_token) {
          reject(new Error('Không nhận được access token từ Google.'))
          return
        }
        resolve(response.access_token)
      },
      error_callback: (err) => {
        reject(new Error(err?.message || 'Không thể mở cửa sổ đăng nhập Google.'))
      },
    })

    tokenClient.requestAccessToken({ prompt: 'select_account' })
  })

  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })

  if (!res.ok) {
    throw new Error('Không thể lấy thông tin tài khoản Google.')
  }

  const profile = await res.json()
  if (!profile?.email) {
    throw new Error('Tài khoản Google không cung cấp địa chỉ email.')
  }

  return {
    provider: 'google',
    fullName: profile.name || profile.email.split('@')[0],
    email: profile.email,
    avatarUrl: profile.picture || '',
  }
}

export async function signInWithFacebook() {
  const appId = (import.meta.env.VITE_FACEBOOK_APP_ID || '').trim()
  if (!appId) {
    throw new Error(
      'Chưa cấu hình VITE_FACEBOOK_APP_ID trong file .env. Vui lòng thêm Facebook App ID để mở cửa sổ đăng nhập Facebook.',
    )
  }

  await ensureFacebookSdk(appId)

  await new Promise((resolve, reject) => {
    window.FB.login(
      (response) => {
        if (response?.authResponse) {
          resolve(response.authResponse)
        } else {
          reject(new Error('Bạn đã hủy đăng nhập Facebook hoặc chưa cấp quyền.'))
        }
      },
      { scope: 'public_profile,email' },
    )
  })

  const profile = await new Promise((resolve, reject) => {
    window.FB.api('/me', { fields: 'id,name,email,picture.type(large)' }, (res) => {
      if (!res || res.error) {
        reject(new Error(res?.error?.message || 'Không thể lấy thông tin tài khoản Facebook.'))
        return
      }
      resolve(res)
    })
  })

  return {
    provider: 'facebook',
    fullName: profile.name || 'Facebook User',
    email: profile.email || `fb_${profile.id}@facebook.user`,
    avatarUrl: profile.picture?.data?.url || '',
  }
}
