<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import CartDrawer from './CartDrawer.vue'
import OrderStatusPage from './OrderStatusPage.vue'
import ProductCatalog from './ProductCatalog.vue'
import ProductFormModal from './ProductFormModal.vue'
import {
  computeCartSummary,
  createProduct,
  deleteProduct,
  fetchAllOrders,
  fetchCart,
  fetchOrders,
  fetchProducts,
  formatVnd,
  markOrderPaid,
  placeOrder,
  saveCart,
  updateProduct,
} from '../services/cartService'

const props = defineProps({
  user: {
    type: Object,
    required: true,
  },
  notice: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['logout'])

const products = ref([])
const cartItems = ref([])
const orders = ref([])
const allOrders = ref([])
const catalogLoading = ref(true)
const ACTIVE_VIEW_STORAGE_KEY = 'lab5_home_active_view'
const activeView = ref(sessionStorage.getItem(ACTIVE_VIEW_STORAGE_KEY) === 'orders' ? 'orders' : 'shop')
const CART_OPEN_STORAGE_KEY = 'lab5_cart_drawer_open'
const isCartOpen = ref(sessionStorage.getItem(CART_OPEN_STORAGE_KEY) === '1')
const appliedPromo = ref('')
const checkoutLoading = ref(false)
const cartError = ref('')
const lastOrder = ref(null)
const isProductModalOpen = ref(false)
const editingProduct = ref(null)
const productSaving = ref(false)
const productFormError = ref('')

const userInitial = computed(() => {
  const name = props.user?.fullName?.trim()
  return name ? name.charAt(0).toUpperCase() : 'U'
})

const providerInfo = computed(() => {
  const provider = props.user?.provider
  if (provider === 'facebook') {
    return { label: 'Facebook', badgeClass: 'is-facebook' }
  }
  if (provider === 'google') {
    return { label: 'Google', badgeClass: 'is-google' }
  }
  return { label: 'Email & Mật khẩu', badgeClass: 'is-local' }
})

const pendingQrOrder = computed(() =>
  orders.value.find((o) => o.paymentMethod === 'sepay_qr' && o.paymentStatus === 'pending') || null,
)

const openCartDrawer = () => {
  if (lastOrder.value?.paymentStatus === 'paid' || lastOrder.value?.paymentMethod === 'cod') {
    lastOrder.value = pendingQrOrder.value
  } else if (!lastOrder.value && pendingQrOrder.value) {
    lastOrder.value = pendingQrOrder.value
  }
  isCartOpen.value = true
}

const cartSummary = computed(() =>
  computeCartSummary(cartItems.value, products.value, appliedPromo.value),
)

const loadShopData = async () => {
  catalogLoading.value = true
  cartError.value = ''
  try {
    const [productList, savedCart, savedOrders, fetchedAllOrders] = await Promise.all([
      fetchProducts(),
      fetchCart(props.user.id),
      fetchOrders(props.user.id),
      fetchAllOrders(),
    ])
    products.value = productList
    cartItems.value = savedCart
    orders.value = savedOrders
    allOrders.value = fetchedAllOrders
    if (!lastOrder.value) {
      lastOrder.value =
        savedOrders.find((o) => o.paymentMethod === 'sepay_qr' && o.paymentStatus === 'pending') ||
        null
    }
  } catch (err) {
    cartError.value = err.message || 'Không thể tải dữ liệu cửa hàng.'
  } finally {
    catalogLoading.value = false
  }
}

const refreshOrders = async () => {
  try {
    const [savedOrders, fetchedAllOrders] = await Promise.all([
      fetchOrders(props.user.id),
      fetchAllOrders(),
    ])
    orders.value = savedOrders
    allOrders.value = fetchedAllOrders
  } catch (err) {
    cartError.value = err.message || 'Không thể làm mới danh sách đơn hàng.'
  }
}

onMounted(loadShopData)
watch(activeView, (view) => {
  try {
    sessionStorage.setItem(ACTIVE_VIEW_STORAGE_KEY, view)
  } catch {
    // Ignore storage errors
  }
})
watch(isCartOpen, (open) => {
  try {
    if (open) {
      sessionStorage.setItem(CART_OPEN_STORAGE_KEY, '1')
    } else {
      sessionStorage.removeItem(CART_OPEN_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors
  }
})

watch(
  () => props.user?.id,
  (nextId, prevId) => {
    if (nextId && nextId !== prevId) {
      loadShopData()
    }
  },
)

const persistCart = async (nextItems) => {
  cartItems.value = nextItems
  try {
    const synced = await saveCart(props.user.id, nextItems)
    cartItems.value = synced
  } catch (err) {
    cartError.value = err.message || 'Không thể đồng bộ giỏ hàng.'
  }
}

const addToCart = async (product) => {
  lastOrder.value = null
  cartError.value = ''
  const existing = cartItems.value.find((item) => item.productId === product.id)
  const nextItems = existing
    ? cartItems.value.map((item) =>
        item.productId === product.id
          ? { ...item, quantity: Math.min(product.stock, item.quantity + 1) }
          : item,
      )
    : [...cartItems.value, { productId: product.id, quantity: 1 }]

  await persistCart(nextItems)
}

const updateQuantity = async ({ productId, quantity }) => {
  cartError.value = ''
  if (quantity <= 0) {
    await removeItem(productId)
    return
  }

  const product = products.value.find((p) => p.id === productId)
  const maxStock = product ? product.stock : quantity
  const clamped = Math.min(maxStock, quantity)

  const nextItems = cartItems.value.map((item) =>
    item.productId === productId ? { ...item, quantity: clamped } : item,
  )
  await persistCart(nextItems)
}

const removeItem = async (productId) => {
  cartError.value = ''
  const nextItems = cartItems.value.filter((item) => item.productId !== productId)
  await persistCart(nextItems)
}

const clearCart = async () => {
  cartError.value = ''
  appliedPromo.value = ''
  await persistCart([])
}

const handleCheckout = async ({ note, paymentMethod = 'cod' }) => {
  if (cartSummary.value.detailedItems.length === 0) return
  cartError.value = ''
  checkoutLoading.value = true

  try {
    const order = await placeOrder({
      userId: props.user.id,
      items: cartItems.value,
      promoCode: appliedPromo.value,
      note,
      paymentMethod,
    })
    lastOrder.value = order
    orders.value = [order, ...orders.value]
    allOrders.value = [order, ...allOrders.value]
    cartItems.value = []
    appliedPromo.value = ''
  } catch (err) {
    cartError.value = err.message || 'Đặt hàng thất bại.'
  } finally {
    checkoutLoading.value = false
  }
}

const syncUpdatedOrderInState = (updated) => {
  if (!updated?.id) return
  orders.value = orders.value.map((order) => (order.id === updated.id ? updated : order))
  allOrders.value = allOrders.value.map((order) => (order.id === updated.id ? updated : order))
  if (lastOrder.value?.id === updated.id) {
    lastOrder.value = updated
  }
}

const handleOrderPaid = async ({ orderId, paymentInfo, alreadyPaidInDb, updatedOrder }) => {
  cartError.value = ''
  try {
    const updated =
      alreadyPaidInDb && updatedOrder
        ? updatedOrder
        : await markOrderPaid(orderId, paymentInfo)
    syncUpdatedOrderInState(updated)
  } catch (err) {
    cartError.value = err.message || 'Không thể cập nhật trạng thái thanh toán.'
  }
}

const openCreateProduct = () => {
  editingProduct.value = null
  productFormError.value = ''
  isProductModalOpen.value = true
}

const openEditProduct = (product) => {
  editingProduct.value = product
  productFormError.value = ''
  isProductModalOpen.value = true
}

const handleSaveProduct = async (payload) => {
  productFormError.value = ''
  productSaving.value = true
  try {
    if (editingProduct.value) {
      const updated = await updateProduct(editingProduct.value.id, payload)
      products.value = products.value.map((p) => (p.id === updated.id ? updated : p))
    } else {
      const created = await createProduct(payload)
      products.value = [created, ...products.value]
    }
    isProductModalOpen.value = false
    editingProduct.value = null
  } catch (err) {
    productFormError.value = err.message || 'Không thể lưu sản phẩm.'
  } finally {
    productSaving.value = false
  }
}

const handleDeleteProduct = async (product) => {
  cartError.value = ''
  try {
    await deleteProduct(product.id)
    products.value = products.value.filter((p) => p.id !== product.id)
    if (cartItems.value.some((item) => item.productId === product.id)) {
      await persistCart(cartItems.value.filter((item) => item.productId !== product.id))
    }
  } catch (err) {
    cartError.value = err.message || 'Không thể xóa sản phẩm.'
  }
}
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
              @click="activeView = 'shop'"
            >
              Cửa hàng
            </button>
            <button
              type="button"
              class="home-nav-btn"
              :class="{ active: activeView === 'orders' }"
              @click="activeView = 'orders'"
            >
              Trạng thái đơn hàng
              <span v-if="orders.length > 0" class="nav-count">{{ orders.length }}</span>
            </button>
          </nav>

          <button
            type="button"
            class="cart-trigger-btn"
            @click="openCartDrawer"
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
              v-if="user.avatarUrl"
              :src="user.avatarUrl"
              :alt="user.fullName"
              class="avatar-img"
              referrerpolicy="no-referrer"
            />
            <span v-else>{{ userInitial }}</span>
          </div>
          <div class="home-user-text">
            <strong>{{ user.fullName }}</strong>
            <small>{{ user.email }}</small>
          </div>
          <button type="button" class="home-logout-btn" @click="emit('logout')">
            Đăng xuất
          </button>
        </div>
      </header>
    </div>

    <div class="home-main">
      <Transition name="alert-pop">
        <div v-if="notice" class="alert alert-success">{{ notice }}</div>
      </Transition>

      <OrderStatusPage
        v-if="activeView === 'orders'"
        :user="user"
        :user-orders="orders"
        :all-orders="allOrders"
        :loading="catalogLoading"
        @back-to-shop="activeView = 'shop'"
        @refresh-orders="refreshOrders"
        @order-updated="syncUpdatedOrderInState"
      />

      <template v-else>
        <div class="home-grid">
          <article class="home-stat-card">
            <span class="stat-label">Trạng thái tài khoản</span>
            <strong class="stat-value stat-active">Đang hoạt động</strong>
            <p class="stat-desc">Phiên đăng nhập đã được lưu an toàn.</p>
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
            @click="activeView = 'orders'"
            @keydown.enter="activeView = 'orders'"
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
          <button type="button" class="pending-qr-btn" @click="openCartDrawer">
            Mở lại mã QR
          </button>
        </div>

        <ProductCatalog
          :products="products"
          :cart-items="cartItems"
          :loading="catalogLoading"
          @add-to-cart="addToCart"
          @create-product="openCreateProduct"
          @edit-product="openEditProduct"
          @delete-product="handleDeleteProduct"
        />
      </template>
    </div>

    <ProductFormModal
      :open="isProductModalOpen"
      :product="editingProduct"
      :saving="productSaving"
      :error-message="productFormError"
      @close="isProductModalOpen = false"
      @submit="handleSaveProduct"
    />

    <CartDrawer
      :open="isCartOpen"
      :summary="cartSummary"
      :orders="orders"
      :applied-promo="appliedPromo"
      :checkout-loading="checkoutLoading"
      :error-message="cartError"
      :last-order="lastOrder"
      @close="isCartOpen = false"
      @update-qty="updateQuantity"
      @remove-item="removeItem"
      @clear-cart="clearCart"
      @apply-promo="appliedPromo = $event"
      @checkout="handleCheckout"
      @order-paid="handleOrderPaid"
    />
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
