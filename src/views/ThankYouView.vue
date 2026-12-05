<script setup>
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import CartDrawer from '../components/CartDrawer.vue'
import StoreHeader from '../components/StoreHeader.vue'
import { formatVnd, getOrderById } from '../services/cartService'
import { buildPaymentCode, buildSepayQrUrl } from '../services/sepayService'
import { useAuthStore } from '../stores/authStore'
import { useShopStore } from '../stores/shopStore'

const LAST_PLACED_ORDER_KEY = 'lab5_last_placed_order'

const route = useRoute()
const authStore = useAuthStore()
const shopStore = useShopStore()

const { currentUser } = storeToRefs(authStore)
const { lastOrder, orders } = storeToRefs(shopStore)

const loading = ref(false)
const loadError = ref('')
const fetchedOrder = ref(null)

/**
 * Đọc đơn hàng đặt gần nhất từ sessionStorage để không bị mất khi F5 trang Cảm ơn.
 */
const readSessionLastOrder = () => {
  try {
    const raw = sessionStorage.getItem(LAST_PLACED_ORDER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

const order = computed(() => {
  const queryId = typeof route.query.orderId === 'string' ? route.query.orderId : ''
  if (lastOrder.value && (!queryId || String(lastOrder.value.id) === queryId)) {
    return lastOrder.value
  }
  if (fetchedOrder.value) return fetchedOrder.value
  if (queryId) {
    const matched = orders.value.find((item) => String(item.id) === queryId)
    if (matched) return matched
  }
  const cached = readSessionLastOrder()
  if (cached && (!queryId || String(cached.id) === queryId)) {
    return cached
  }
  return lastOrder.value || cached
})

/**
 * Tải lại thông tin đơn hàng từ API khi truy cập trực tiếp link Cảm ơn có ?orderId=...
 */
onMounted(async () => {
  if (shopStore.products.length === 0) {
    await shopStore.loadShopData(currentUser.value?.id || '')
  }

  const queryId = typeof route.query.orderId === 'string' ? route.query.orderId : ''
  if (!order.value && queryId) {
    loading.value = true
    loadError.value = ''
    try {
      fetchedOrder.value = await getOrderById(queryId)
    } catch (err) {
      loadError.value = err.message || 'Không thể tải thông tin đơn hàng vừa đặt.'
    } finally {
      loading.value = false
    }
  }
})

const qrCodeText = computed(() => {
  if (!order.value) return ''
  return order.value.paymentCode || buildPaymentCode(order.value.id)
})
</script>

<template>
  <section class="home-shell">
    <StoreHeader />

    <div class="home-main">
      <Transition name="alert-pop">
        <div v-if="loadError" class="alert alert-error">{{ loadError }}</div>
      </Transition>

      <div v-if="loading" class="thank-card">
        <p class="thank-loading">Đang tải thông tin đơn hàng...</p>
      </div>

      <div v-else-if="order" class="thank-wrap">
        <div class="thank-hero">
          <span class="thank-badge">ĐẶT HÀNG THÀNH CÔNG</span>
          <h1>Cảm ơn bạn đã mua sắm tại Technologia!</h1>
          <p>
            Đơn hàng <strong>#{{ order.id }}</strong> đã được ghi nhận lên hệ thống và giỏ hàng của bạn đã được làm trống.
          </p>
        </div>

        <div class="thank-grid">
          <section class="thank-card">
            <h2>Thông tin giao hàng</h2>
            <div class="thank-meta">
              <div>
                <span>Người nhận</span>
                <strong>{{ order.customer?.fullName || currentUser?.fullName || 'Khách hàng' }}</strong>
              </div>
              <div v-if="order.customer?.phone">
                <span>Số điện thoại</span>
                <strong>{{ order.customer.phone }}</strong>
              </div>
              <div v-if="order.customer?.email">
                <span>Email</span>
                <strong>{{ order.customer.email }}</strong>
              </div>
              <div v-if="order.customer?.address">
                <span>Địa chỉ giao hàng</span>
                <strong>{{ order.customer.address }}</strong>
              </div>
              <div v-if="order.note">
                <span>Ghi chú</span>
                <strong>{{ order.note }}</strong>
              </div>
              <div>
                <span>Trạng thái</span>
                <strong class="thank-status">{{ order.status }}</strong>
              </div>
            </div>

            <div v-if="order.paymentMethod === 'sepay_qr'" class="thank-qr-box">
              <p>
                Quét mã QR chuyển khoản qua SePay (Nội dung CK:
                <strong>{{ qrCodeText }}</strong>)
              </p>
              <img
                :src="buildSepayQrUrl({ amount: order.total, paymentCode: qrCodeText })"
                alt="Mã QR SePay"
                class="thank-qr-img"
              />
            </div>
          </section>

          <section class="thank-card">
            <h2>Chi tiết sản phẩm ({{ order.items?.length || 0 }})</h2>
            <div class="thank-items">
              <div v-for="item in order.items || []" :key="item.productId || item.id" class="thank-item-row">
                <div>
                  <strong>{{ item.name }}</strong>
                  <small>{{ formatVnd(item.price) }} × {{ item.quantity }}</small>
                </div>
                <strong>{{ formatVnd(item.lineTotal || item.price * item.quantity) }}</strong>
              </div>
            </div>

            <div class="thank-totals">
              <div>
                <span>Tạm tính</span>
                <span>{{ formatVnd(order.subtotal) }}</span>
              </div>
              <div>
                <span>Phí vận chuyển</span>
                <span>{{ order.shippingFee === 0 ? 'Miễn phí' : formatVnd(order.shippingFee) }}</span>
              </div>
              <div v-if="order.discount > 0" class="is-discount">
                <span>Mã giảm giá ({{ order.promoCode }})</span>
                <span>−{{ formatVnd(order.discount) }}</span>
              </div>
              <div class="is-total">
                <span>Tổng thanh toán</span>
                <strong>{{ formatVnd(order.total) }}</strong>
              </div>
            </div>

            <div class="thank-actions">
              <RouterLink to="/orders" class="submit-btn thank-btn-primary">
                Xem lịch sử đơn hàng →
              </RouterLink>
              <RouterLink to="/" class="thank-btn-secondary">
                Tiếp tục mua sắm
              </RouterLink>
            </div>
          </section>
        </div>
      </div>

      <div v-else class="thank-card thank-empty">
        <h2>Chưa có thông tin đơn hàng mới</h2>
        <p>Bạn có thể xem lại các đơn đã đặt trong mục Lịch sử đơn hoặc quay về Cửa hàng.</p>
        <div class="thank-actions">
          <RouterLink to="/orders" class="submit-btn thank-btn-primary">
            Xem lịch sử đơn hàng
          </RouterLink>
          <RouterLink to="/" class="thank-btn-secondary">
            Quay về cửa hàng
          </RouterLink>
        </div>
      </div>
    </div>

    <CartDrawer />
  </section>
</template>

<style scoped>
.thank-wrap {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.thank-hero {
  padding: 24px;
  background: #f0fdf4;
  border: 1px solid #86efac;
  text-align: left;
}

.thank-badge {
  display: inline-block;
  padding: 4px 10px;
  background: #16a34a;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  margin-bottom: 8px;
}

.thank-hero h1 {
  margin: 0 0 6px;
  font-size: 24px;
  color: #14532d;
}

.thank-hero p {
  margin: 0;
  font-size: 14px;
  color: #166534;
}

.thank-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
  align-items: start;
}

.thank-card {
  padding: 24px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.thank-card h2 {
  margin: 0;
  font-size: 17px;
  color: #111827;
  padding-bottom: 10px;
  border-bottom: 1px solid #e5e7eb;
}

.thank-meta {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.thank-meta > div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 13.5px;
  padding-bottom: 8px;
  border-bottom: 1px dashed #e5e7eb;
}

.thank-meta span {
  color: #6b7280;
}

.thank-status {
  color: #2563eb;
}

.thank-qr-box {
  padding: 14px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
}

.thank-qr-box p {
  margin: 0 0 10px;
  font-size: 13px;
}

.thank-qr-img {
  width: 210px;
  height: 210px;
  border: 1px solid #d1d5db;
}

.thank-items {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.thank-item-row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f3f4f6;
  font-size: 13.5px;
}

.thank-item-row div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.thank-item-row small {
  color: #6b7280;
}

.thank-totals {
  padding: 14px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13.5px;
}

.thank-totals > div {
  display: flex;
  justify-content: space-between;
}

.thank-totals .is-discount {
  color: #16a34a;
  font-weight: 600;
}

.thank-totals .is-total {
  padding-top: 8px;
  border-top: 1px solid #e5e7eb;
  font-size: 16px;
}

.thank-totals .is-total strong {
  color: #dc2626;
  font-size: 19px;
}

.thank-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.thank-btn-primary {
  text-decoration: none;
  margin-top: 0;
}

.thank-btn-secondary {
  padding: 11px 16px;
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #111827;
  font-size: 13.5px;
  font-weight: 700;
  text-decoration: none;
}

.thank-btn-secondary:hover {
  border-color: #111827;
}

.thank-empty {
  align-items: flex-start;
}

.thank-loading {
  margin: 0;
  color: #4b5563;
}

@media (max-width: 860px) {
  .thank-grid {
    grid-template-columns: 1fr;
  }
}
</style>
