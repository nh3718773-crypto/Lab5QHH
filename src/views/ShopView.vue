<script setup>
import { onMounted, watch } from 'vue'
import { storeToRefs } from 'pinia'
import CartDrawer from '../components/CartDrawer.vue'
import ProductCatalog from '../components/ProductCatalog.vue'
import ProductFormModal from '../components/ProductFormModal.vue'
import StoreHeader from '../components/StoreHeader.vue'
import { formatVnd } from '../services/cartService'
import { useAuthStore } from '../stores/authStore'
import { useShopStore } from '../stores/shopStore'

const authStore = useAuthStore()
const shopStore = useShopStore()

const { currentUser, isAuthenticated, notice, providerInfo } = storeToRefs(authStore)
const {
  orders,
  cartSummary,
  cartNotice,
  cartError,
  pendingQrOrder,
  isProductModalOpen,
  editingProduct,
  productSaving,
  productFormError,
} = storeToRefs(shopStore)

onMounted(() => {
  shopStore.loadShopData(currentUser.value?.id || '')
})

watch(
  () => currentUser.value?.id,
  (nextId, prevId) => {
    if (nextId !== prevId) {
      shopStore.loadShopData(nextId || '')
    }
  },
)
</script>

<template>
  <section class="home-shell">
    <StoreHeader />

    <div class="home-main">
      <Transition name="alert-pop">
        <div v-if="notice" class="alert alert-success">{{ notice }}</div>
      </Transition>

      <Transition name="alert-pop">
        <div v-if="cartNotice" class="alert alert-success">{{ cartNotice }}</div>
      </Transition>

      <Transition name="alert-pop">
        <div v-if="cartError" class="alert alert-error">{{ cartError }}</div>
      </Transition>

      <div class="home-grid">
        <article class="home-stat-card">
          <span class="stat-label">Trạng thái tài khoản</span>
          <strong class="stat-value" :class="{ 'stat-active': isAuthenticated }">
            {{ isAuthenticated ? 'Đang hoạt động' : 'Khách vãng lai' }}
          </strong>
          <p class="stat-desc">
            {{
              isAuthenticated
                ? `Phiên đăng nhập (${providerInfo.label}) đã lưu token.`
                : 'Đăng nhập để thanh toán và xem lịch sử đơn hàng.'
            }}
          </p>
        </article>

        <article class="home-stat-card">
          <span class="stat-label">Giỏ hàng hiện tại</span>
          <strong class="stat-value">{{ cartSummary.totalQuantity }} sản phẩm</strong>
          <p class="stat-desc">Tạm tính: {{ formatVnd(cartSummary.subtotal) }}</p>
        </article>

        <RouterLink to="/orders" class="home-stat-card home-stat-link">
          <span class="stat-label">Lịch sử đơn hàng</span>
          <strong class="stat-value">{{ orders.length }} đơn</strong>
          <p class="stat-desc">Bấm để xem đơn hàng cá nhân →</p>
        </RouterLink>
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
.home-stat-link {
  text-decoration: none;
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
</style>
