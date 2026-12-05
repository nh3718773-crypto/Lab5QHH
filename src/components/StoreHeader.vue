<script setup>
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/authStore'
import { useShopStore } from '../stores/shopStore'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const shopStore = useShopStore()

const { currentUser, isAuthenticated, userInitial } = storeToRefs(authStore)
const { orders, cartSummary } = storeToRefs(shopStore)

/**
 * Đăng xuất người dùng và chuyển hướng về trang đăng nhập nếu đang ở trang cần xác thực.
 */
const handleLogout = () => {
  authStore.logout()
  if (route.meta?.requiresAuth) {
    router.push({ name: 'login' })
  }
}
</script>

<template>
  <div class="store-chrome">
    <div class="home-promo-bar">
      MIỄN PHÍ VẬN CHUYỂN ĐƠN TỪ 1.000.000₫ • NHẬP MÃ GIAM10 ĐỂ GIẢM 10% • HỖ TRỢ ĐỔI TRẢ 7 NGÀY
    </div>

    <div class="home-navbar-wrap">
      <header class="home-navbar">
        <RouterLink to="/" class="home-brand home-brand-link">
          <img
            src="/favicon.svg"
            alt="Technologia logo"
            class="home-brand-logo"
          />
          <span class="home-brand-text">
            <span class="home-brand-name">Technologia</span>
            <span class="home-brand-tag">Tech Store</span>
          </span>
        </RouterLink>

        <div class="home-user-bar">
          <nav class="home-nav-links" aria-label="Điều hướng chính">
            <RouterLink to="/" class="home-nav-btn" active-class="active" exact-active-class="active">
              Cửa hàng
            </RouterLink>
            <RouterLink to="/checkout" class="home-nav-btn" active-class="active">
              Thanh toán
            </RouterLink>
            <RouterLink to="/orders" class="home-nav-btn" active-class="active">
              Lịch sử đơn
              <span v-if="orders.length > 0" class="nav-count">{{ orders.length }}</span>
            </RouterLink>
            <RouterLink to="/profile" class="home-nav-btn" active-class="active">
              Profile
            </RouterLink>
            <RouterLink to="/admin" class="home-nav-btn" active-class="active">
              Admin
            </RouterLink>
          </nav>

          <button
            type="button"
            class="cart-trigger-btn"
            @click="shopStore.openCartDrawer"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
              <path d="M6 6h15l-1.5 9h-12z" />
              <path d="M6 6 5 3H2" />
              <circle cx="9" cy="20" r="1.5" />
              <circle cx="18" cy="20" r="1.5" />
            </svg>
            <span>GIỎ HÀNG</span>
            <span v-if="cartSummary.totalQuantity > 0" class="cart-badge">
              {{ cartSummary.totalQuantity }}
            </span>
          </button>

          <template v-if="isAuthenticated">
            <RouterLink to="/profile" class="home-user-profile-link" title="Xem hồ sơ cá nhân">
              <div class="home-avatar-sm">
                <img
                  v-if="currentUser?.avatarUrl"
                  :src="currentUser.avatarUrl"
                  :alt="currentUser.fullName"
                  class="avatar-img"
                  referrerpolicy="no-referrer"
                />
                <span v-else>{{ userInitial }}</span>
              </div>
              <div class="home-user-text">
                <strong>{{ currentUser?.fullName }}</strong>
                <small>{{ currentUser?.email }}</small>
              </div>
            </RouterLink>
            <button type="button" class="home-logout-btn" @click="handleLogout">
              Đăng xuất
            </button>
          </template>

          <RouterLink v-else to="/login" class="home-login-btn">
            Đăng nhập / Đăng ký
          </RouterLink>
        </div>
      </header>
    </div>
  </div>
</template>

<style scoped>
.home-brand-link {
  text-decoration: none;
}

.home-user-profile-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  text-decoration: none;
  color: inherit;
}

.home-nav-links {
  display: inline-flex;
  align-items: center;
  border: 1px solid #d1d5db;
  background: #f9fafb;
  flex-wrap: wrap;
}

.home-nav-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border: none;
  background: transparent;
  color: #374151;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  transition: all 0.15s ease;
}

.home-nav-btn:hover:not(.active) {
  background: #eff6ff;
  color: #2563eb;
}

.home-nav-btn.active {
  background: #2563eb;
  color: #ffffff;
}

.nav-count {
  padding: 1px 6px;
  background: rgba(15, 23, 42, 0.12);
  font-size: 11px;
  font-weight: 700;
}

.home-nav-btn.active .nav-count {
  background: rgba(255, 255, 255, 0.25);
}

.cart-trigger-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 14px;
  border: 1px solid #111827;
  border-radius: 0;
  background: #111827;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.03em;
  cursor: pointer;
  transition: all 0.2s ease;
}

.cart-trigger-btn svg {
  width: 17px;
  height: 17px;
}

.cart-trigger-btn:hover {
  background: #2563eb;
  border-color: #2563eb;
  transform: translateY(-1px);
  box-shadow: 0 8px 18px -6px rgba(37, 99, 235, 0.45);
}

.cart-badge {
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 0;
  background: #ef4444;
  color: #ffffff;
  font-size: 11.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.home-login-btn {
  padding: 9px 14px;
  border: 1px solid #2563eb;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  transition: background-color 0.15s ease;
}

.home-login-btn:hover {
  background: #1d4ed8;
}
</style>
