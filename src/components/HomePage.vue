<script setup>
import { onMounted, watch } from 'vue'
import { storeToRefs } from 'pinia'
import CartDrawer from './CartDrawer.vue'
import OrderStatusPage from './OrderStatusPage.vue'
import ProductCatalog from './ProductCatalog.vue'
import ProductFormModal from './ProductFormModal.vue'
import { formatVnd } from '../services/cartService'
import { useAuthStore } from '../stores/authStore'
import { useShopStore } from '../stores/shopStore'

const authStore = useAuthStore()
const shopStore = useShopStore()

const { currentUser, notice, userInitial, providerInfo } = storeToRefs(authStore)
const {
  orders,
  activeView,
  cartSummary,
  pendingQrOrder,
  isProductModalOpen,
  editingProduct,
  productSaving,
  productFormError,
} = storeToRefs(shopStore)

onMounted(() => {
  if (currentUser.value?.id) {
    shopStore.loadShopData(currentUser.value.id)
  }
})

watch(
  () => currentUser.value?.id,
  (nextId, prevId) => {
    if (nextId && nextId !== prevId) {
      shopStore.loadShopData(nextId)
    }
  },
)
</script>

<template>
  <section class="home-shell">
    <div class="home-promo-bar">
      MIỄN PHÍ VẬN CHUYỂN ĐƠN TỪ 1.000.000₫ • NHẬP MÃ GIAM10 ĐỂ GIẢM 10% • HỖ TRỢ ĐỔI TRẢ 7 NGÀY
    </div>

    <div class="home-navbar-wrap">
      <header class="home-navbar">
        <div class="home-brand">
          <img
            src="/favicon.svg"
            alt="Technologia logo"
            class="home-brand-logo"
          />
          <span class="home-brand-text">
            <span class="home-brand-name">Technologia</span>
            <span class="home-brand-tag">Tech Store</span>
          </span>
        </div>

        <div class="home-user-bar">
          <nav class="home-nav-links" aria-label="Điều hướng chính">
            <button
              type="button"
              class="home-nav-btn"
              :class="{ active: activeView === 'shop' }"
              @click="shopStore.setActiveView('shop')"
            >
              Cửa hàng
            </button>
            <button
              type="button"
              class="home-nav-btn"
              :class="{ active: activeView === 'orders' }"
              @click="shopStore.setActiveView('orders')"
            >
              Trạng thái đơn hàng
              <span v-if="orders.length > 0" class="nav-count">{{ orders.length }}</span>
            </button>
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
          <button type="button" class="home-logout-btn" @click="authStore.logout">
            Đăng xuất
          </button>
        </div>
      </header>
    </div>

    <div class="home-main">
      <Transition name="alert-pop">
        <div v-if="notice" class="alert alert-success">{{ notice }}</div>
      </Transition>

      <OrderStatusPage v-if="activeView === 'orders'" />

      <template v-else>
        <div class="home-grid">
          <article class="home-stat-card">
            <span class="stat-label">Trạng thái tài khoản</span>
            <strong class="stat-value stat-active">Đang hoạt động</strong>
            <p class="stat-desc">Phiên đăng nhập ({{ providerInfo.label }}) đã lưu an toàn.</p>
          </article>

          <article class="home-stat-card">
            <span class="stat-label">Giỏ hàng hiện tại</span>
            <strong class="stat-value">{{ cartSummary.totalQuantity }} sản phẩm</strong>
            <p class="stat-desc">Tạm tính: {{ formatVnd(cartSummary.subtotal) }}</p>
          </article>

          <article
            class="home-stat-card home-stat-clickable"
            role="button"
            tabindex="0"
            @click="shopStore.setActiveView('orders')"
            @keydown.enter="shopStore.setActiveView('orders')"
          >
            <span class="stat-label">Đơn hàng đã đặt</span>
            <strong class="stat-value">{{ orders.length }} đơn</strong>
            <p class="stat-desc">Bấm để mở trang cập nhật trạng thái →</p>
          </article>
        </div>

        <div v-if="pendingQrOrder" class="pending-qr-banner">
          <span>
            Bạn có đơn <strong>#{{ pendingQrOrder.id }}</strong> ({{ pendingQrOrder.paymentCode }}) đang chờ thanh toán QR:
            <strong>{{ formatVnd(pendingQrOrder.total) }}</strong>
          </span>
          <button type="button" class="pending-qr-btn" @click="shopStore.openCartDrawer">
            Mở lại mã QR
          </button>
        </div>

        <ProductCatalog />
      </template>
    </div>

    <ProductFormModal
      :open="isProductModalOpen"
      :product="editingProduct"
      :saving="productSaving"
      :error-message="productFormError"
      @close="shopStore.closeProductModal"
      @submit="shopStore.saveProduct"
    />

    <CartDrawer />
  </section>
</template>

<style scoped>
.home-nav-links {
  display: inline-flex;
  align-items: center;
  border: 1px solid #d1d5db;
  background: #f9fafb;
}

.home-nav-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 13px;
  border: none;
  background: transparent;
  color: #374151;
  font-size: 13px;
  font-weight: 700;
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

.home-stat-clickable {
  cursor: pointer;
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

.pending-qr-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 16px;
  background: #eff6ff;
  border: 1px solid #93c5fd;
  color: #1e3a8a;
  font-size: 13.5px;
}

.pending-qr-btn {
  padding: 7px 14px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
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
</style>
