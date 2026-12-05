<script setup>
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import CartDrawer from '../components/CartDrawer.vue'
import StoreHeader from '../components/StoreHeader.vue'
import { formatVnd, ORDER_FLOW_STEPS } from '../services/cartService'
import { useAuthStore } from '../stores/authStore'
import { useShopStore } from '../stores/shopStore'

const authStore = useAuthStore()
const shopStore = useShopStore()

const { currentUser } = storeToRefs(authStore)
const { orders, ordersLoading, cartError } = storeToRefs(shopStore)

onMounted(() => {
  if (currentUser.value?.id) {
    shopStore.loadShopData(currentUser.value.id)
  }
})

const formatDate = (iso) => {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('vi-VN')
  } catch {
    return iso
  }
}

const getStepIndex = (status) => {
  if (status === 'Chờ thanh toán QR') return 0
  if (status === 'Đã thanh toán') return 1
  return ORDER_FLOW_STEPS.indexOf(status || 'Chờ xác nhận')
}
</script>

<template>
  <section class="home-shell">
    <StoreHeader />

    <div class="home-main">
      <div class="orders-head">
        <div>
          <span class="orders-kicker">LỊCH SỬ MUA HÀNG</span>
          <h1>Đơn hàng cá nhân của bạn</h1>
        </div>

        <div class="orders-head-actions">
          <button
            type="button"
            class="orders-btn-outline"
            :disabled="ordersLoading"
            @click="shopStore.refreshOrders(currentUser?.id)"
          >
            {{ ordersLoading ? 'Đang tải...' : 'Làm mới' }}
          </button>
          <RouterLink to="/" class="orders-btn-dark">← Tiếp tục mua sắm</RouterLink>
        </div>
      </div>

      <Transition name="alert-pop">
        <div v-if="cartError" class="alert alert-error">{{ cartError }}</div>
      </Transition>

      <div v-if="ordersLoading" class="orders-empty">
        Đang tải lịch sử đơn hàng...
      </div>

      <div v-else-if="orders.length === 0" class="orders-empty">
        <h3>Bạn chưa có đơn hàng nào</h3>
        <p>Hãy thêm sản phẩm vào giỏ hàng và đặt đơn đầu tiên của bạn.</p>
        <RouterLink to="/" class="submit-btn orders-shop-btn">Mua sắm ngay →</RouterLink>
      </div>

      <div v-else class="orders-list-page">
        <article v-for="order in orders" :key="order.id" class="personal-order-card">
          <div class="personal-order-top">
            <div>
              <strong>Đơn hàng #{{ order.id }}</strong>
              <small>Đặt lúc: {{ formatDate(order.createdAt) }}</small>
            </div>
            <div class="personal-order-badges">
              <span class="status-tag">{{ order.status || 'Chờ xác nhận' }}</span>
              <span class="total-tag">{{ formatVnd(order.total) }}</span>
            </div>
          </div>

          <div v-if="order.customer?.fullName || order.customer?.address" class="customer-box">
            <span><strong>Người nhận:</strong> {{ order.customer.fullName }}</span>
            <span v-if="order.customer.phone"><strong>SĐT:</strong> {{ order.customer.phone }}</span>
            <span v-if="order.customer.address"><strong>Địa chỉ:</strong> {{ order.customer.address }}</span>
          </div>

          <div v-if="order.status !== 'Đã hủy'" class="order-mini-steps">
            <span
              v-for="(label, idx) in ORDER_FLOW_STEPS"
              :key="label"
              class="mini-step"
              :class="{
                done: getStepIndex(order.status) > idx || order.status === 'Hoàn thành',
                current: getStepIndex(order.status) === idx && order.status !== 'Hoàn thành',
              }"
            >
              {{ idx + 1 }}. {{ label }}
            </span>
          </div>

          <div class="personal-items">
            <div v-for="item in order.items || []" :key="item.productId" class="personal-item-row">
              <span>{{ item.name }} × {{ item.quantity }}</span>
              <strong>{{ formatVnd(item.lineTotal) }}</strong>
            </div>
          </div>

          <div class="personal-order-foot">
            <span>
              Thanh toán:
              <strong>{{ order.paymentMethod === 'sepay_qr' ? 'SePay QR' : 'COD' }}</strong>
              ({{ order.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán' }})
            </span>
            <button
              v-if="order.paymentMethod === 'sepay_qr' && order.paymentStatus !== 'paid'"
              type="button"
              class="orders-btn-primary"
              @click="shopStore.openCartDrawer"
            >
              Mở mã QR thanh toán
            </button>
          </div>
        </article>
      </div>
    </div>

    <CartDrawer />
  </section>
</template>

<style scoped>
.orders-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 20px 24px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  text-align: left;
}

.orders-kicker {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #2563eb;
  margin-bottom: 4px;
}

.orders-head h1 {
  margin: 0;
  font-size: 22px;
  color: #111827;
}

.orders-head-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.orders-btn-outline,
.orders-btn-dark,
.orders-btn-primary {
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
}

.orders-btn-outline {
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #111827;
}

.orders-btn-dark {
  border: 1px solid #111827;
  background: #111827;
  color: #ffffff;
}

.orders-btn-primary {
  border: 1px solid #2563eb;
  background: #2563eb;
  color: #ffffff;
}

.orders-empty {
  padding: 36px 20px;
  background: #ffffff;
  border: 1px dashed #d1d5db;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.orders-shop-btn {
  text-decoration: none;
}

.orders-list-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.personal-order-card {
  padding: 20px;
  background: #ffffff;
  border: 1px solid #d1d5db;
  display: flex;
  flex-direction: column;
  gap: 12px;
  text-align: left;
}

.personal-order-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.personal-order-top strong {
  display: block;
  font-size: 16px;
  color: #111827;
}

.personal-order-top small {
  font-size: 12.5px;
  color: #6b7280;
}

.personal-order-badges {
  display: flex;
  align-items: center;
  gap: 10px;
}

.status-tag {
  padding: 4px 10px;
  background: #eff6ff;
  border: 1px solid #93c5fd;
  color: #1d4ed8;
  font-size: 12px;
  font-weight: 700;
}

.total-tag {
  font-size: 17px;
  font-weight: 800;
  color: #dc2626;
}

.customer-box {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  padding: 10px 12px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  font-size: 13px;
  color: #374151;
}

.order-mini-steps {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.mini-step {
  padding: 4px 9px;
  font-size: 11.5px;
  font-weight: 600;
  background: #f3f4f6;
  color: #6b7280;
}

.mini-step.current {
  background: #2563eb;
  color: #ffffff;
}

.mini-step.done {
  background: #dcfce7;
  color: #15803d;
}

.personal-items {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
}

.personal-item-row {
  display: flex;
  justify-content: space-between;
  font-size: 13.5px;
}

.personal-order-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 13px;
  color: #4b5563;
}
</style>
