<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { formatVnd, getOrderById } from '../services/cartService'
import {
  buildPaymentCode,
  buildSepayQrUrl,
  checkSepayTransaction,
  getSepayConfig,
} from '../services/sepayService'
import { useAuthStore } from '../stores/authStore'
import { useShopStore } from '../stores/shopStore'

const router = useRouter()
const authStore = useAuthStore()
const shopStore = useShopStore()
const {
  isCartOpen: open,
  coupons,
  cartSummary: summary,
  orders,
  appliedPromo,
  checkoutLoading,
  cartError: errorMessage,
  lastOrder,
} = storeToRefs(shopStore)

const activeTab = ref('cart') // 'cart' | 'orders'
const promoInput = ref(appliedPromo.value)
const promoFeedback = ref('')
const note = ref('')
const paymentMethod = ref('sepay_qr') // 'sepay_qr' | 'cod'

const sepayConfig = getSepayConfig()
const checkingPayment = ref(false)
const paymentCheckMessage = ref('')
const paymentCheckError = ref('')
const copiedCode = ref(false)
const selectedQrOrderId = ref('')
let sseSource = null

const closeSse = () => {
  if (sseSource) {
    sseSource.close()
    sseSource = null
  }
}

const openSseIfNeeded = () => {
  closeSse()
  const order = activeQrOrder.value
  if (!open.value || !order || order.paymentStatus === 'paid' || typeof EventSource === 'undefined') {
    return
  }

  sseSource = new EventSource('/api/sepay-events')
  sseSource.addEventListener('order-paid', (event) => {
    try {
      const updated = JSON.parse(event.data)
      if (updated?.id && updated.id === activeQrOrder.value?.id) {
        paymentCheckError.value = ''
        paymentCheckMessage.value = 'Webhook SePay đã xác nhận thanh toán thành công!'
        shopStore.handleOrderPaid({
          orderId: updated.id,
          alreadyPaidInDb: true,
          updatedOrder: updated,
        })
        closeSse()
      }
    } catch {
      // Ignore malformed SSE payload
    }
  })
}

const promoHints = computed(() =>
  (coupons.value || []).filter((c) => c?.active !== false).map((c) => c.code),
)

const activeQrOrder = computed(() => {
  if (selectedQrOrderId.value) {
    const found = orders.value.find((o) => o.id === selectedQrOrderId.value)
    if (found?.paymentMethod === 'sepay_qr') return found
  }
  if (lastOrder.value?.paymentMethod === 'sepay_qr') {
    return lastOrder.value
  }
  return null
})

const displayedOrder = computed(() => activeQrOrder.value || lastOrder.value)

const qrPaymentCode = computed(() => {
  if (!activeQrOrder.value) return ''
  return activeQrOrder.value.paymentCode || buildPaymentCode(activeQrOrder.value.id)
})

const qrImageUrl = computed(() => {
  if (!activeQrOrder.value) return ''
  return buildSepayQrUrl({
    amount: activeQrOrder.value.total,
    paymentCode: qrPaymentCode.value,
  })
})

const verifySepayPayment = async () => {
  const order = activeQrOrder.value
  if (!order || order.paymentStatus === 'paid' || checkingPayment.value) return

  checkingPayment.value = true
  paymentCheckError.value = ''
  paymentCheckMessage.value = ''

  try {
    // 1. Kiểm tra xem SePay Webhook đã cập nhật đơn trong db.json chưa
    const latestOrder = await getOrderById(order.id).catch(() => null)
    if (latestOrder?.paymentStatus === 'paid') {
      paymentCheckMessage.value = 'Webhook SePay đã xác nhận thanh toán thành công!'
      await shopStore.handleOrderPaid({
        orderId: latestOrder.id,
        alreadyPaidInDb: true,
        updatedOrder: latestOrder,
      })
      return
    }

    // 2. Nếu chưa có webhook, đối chiếu trực tiếp qua SePay API khi bấm nút
    if (sepayConfig.hasApiToken && sepayConfig.hasBankConfig) {
      const result = await checkSepayTransaction({
        amount: order.total,
        paymentCode: qrPaymentCode.value,
      })

      if (result.paid) {
        paymentCheckMessage.value = 'Đã nhận được tiền qua SePay! Đơn hàng đã được xác nhận.'
        await shopStore.handleOrderPaid({
          orderId: order.id,
          paymentInfo: {
            sepayTransactionId: result.transaction?.id || '',
            sepayReference: result.transaction?.referenceNumber || '',
          },
        })
        return
      }
    }

    paymentCheckMessage.value =
      'Chưa nhận được xác nhận thanh toán từ SePay. Nếu bạn vừa chuyển khoản, vui lòng bấm kiểm tra lại sau vài giây.'
  } catch (err) {
    paymentCheckError.value = err?.message || 'Không thể kiểm tra giao dịch SePay.'
  } finally {
    checkingPayment.value = false
  }
}

const confirmDemoPaid = () => {
  const order = activeQrOrder.value
  if (!order || order.paymentStatus === 'paid') return
  paymentCheckError.value = ''
  paymentCheckMessage.value = 'Đã xác nhận thanh toán (chế độ Demo).'
  shopStore.handleOrderPaid({
    orderId: order.id,
    paymentInfo: { demoConfirmed: true },
  })
}

const openOrderQr = (order) => {
  selectedQrOrderId.value = order.id
  paymentCheckMessage.value = ''
  paymentCheckError.value = ''
  activeTab.value = 'cart'
}

const copyPaymentCode = async () => {
  if (!qrPaymentCode.value) return
  try {
    await navigator.clipboard.writeText(qrPaymentCode.value)
    copiedCode.value = true
    setTimeout(() => {
      copiedCode.value = false
    }, 1500)
  } catch {
    copiedCode.value = false
  }
}

watch(open, (isOpen) => {
  if (isOpen) {
    promoInput.value = appliedPromo.value
    promoFeedback.value = ''
    paymentCheckMessage.value = ''
    paymentCheckError.value = ''
  } else {
    selectedQrOrderId.value = ''
    closeSse()
  }
})

watch(
  () => [open.value, activeQrOrder.value?.id, activeQrOrder.value?.paymentStatus],
  () => {
    openSseIfNeeded()
  },
  { immediate: true },
)

onUnmounted(() => {
  closeSse()
})

const submitPromo = async () => {
  const code = promoInput.value.trim().toUpperCase()
  const result = await shopStore.applyCouponCode(code)
  if (!result.ok) {
    promoFeedback.value = result.error
    return
  }
  promoFeedback.value = ''
}

const usePromoHint = (code) => {
  promoInput.value = code
  submitPromo()
}

const removePromo = () => {
  promoInput.value = ''
  promoFeedback.value = ''
  shopStore.setAppliedPromo('')
}

const goToCheckoutPage = () => {
  shopStore.closeCartDrawer()
  router.push('/checkout')
}

const handleCheckout = () => {
  paymentCheckMessage.value = ''
  paymentCheckError.value = ''
  if (!authStore.isAuthenticated) {
    goToCheckoutPage()
    return
  }
  shopStore.checkout(authStore.currentUser?.id, {
    customer: {
      fullName: authStore.currentUser?.fullName || '',
      email: authStore.currentUser?.email || '',
    },
    note: note.value,
    paymentMethod: paymentMethod.value,
  })
  note.value = ''
}

const formatDate = (iso) => {
  try {
    return new Date(iso).toLocaleString('vi-VN')
  } catch {
    return iso
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="drawer-fade">
      <div
        v-if="open"
        class="cart-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Giỏ hàng"
        @click.self="shopStore.closeCartDrawer"
        @keydown.esc="shopStore.closeCartDrawer"
      >
        <aside class="cart-drawer">
          <header class="drawer-header">
            <div class="drawer-tabs">
              <button
                type="button"
                class="drawer-tab"
                :class="{ active: activeTab === 'cart' }"
                @click="activeTab = 'cart'"
              >
                Giỏ hàng ({{ summary.totalQuantity }})
              </button>
              <button
                type="button"
                class="drawer-tab"
                :class="{ active: activeTab === 'orders' }"
                @click="activeTab = 'orders'"
              >
                Đơn đã đặt ({{ orders.length }})
              </button>
            </div>
            <button type="button" class="drawer-close" aria-label="Đóng giỏ hàng" @click="shopStore.closeCartDrawer">
              ✕
            </button>
          </header>

          <div v-if="activeTab === 'cart'" class="drawer-body">
            <Transition name="alert-pop">
              <div v-if="displayedOrder" class="order-success-card">
                <strong>Đơn hàng #{{ displayedOrder.id }}</strong>
                <p>
                  Tổng thanh toán: <strong>{{ formatVnd(displayedOrder.total) }}</strong> — Trạng thái:
                  <strong>{{ displayedOrder.status }}</strong>
                </p>

                <div v-if="activeQrOrder" class="sepay-qr-box">
                  <div v-if="activeQrOrder.paymentStatus === 'paid'" class="sepay-paid-banner">
                    ✓ Thanh toán SePay thành công! Cảm ơn bạn đã mua hàng.
                  </div>

                  <template v-else>
                    <p class="sepay-guide">
                      Quét mã QR bằng ứng dụng ngân hàng để thanh toán tự động qua <strong>SePay</strong>:
                    </p>

                    <div class="sepay-qr-frame">
                      <img
                        :src="qrImageUrl"
                        alt="Mã QR thanh toán SePay"
                        class="sepay-qr-img"
                      />
                    </div>

                    <div class="sepay-info-list">
                      <div>
                        <span>Ngân hàng</span>
                        <strong>{{ sepayConfig.bankCode }}</strong>
                      </div>
                      <div>
                        <span>Số tài khoản</span>
                        <strong>{{ sepayConfig.accountNumber }}</strong>
                      </div>
                      <div>
                        <span>Chủ tài khoản</span>
                        <strong>{{ sepayConfig.accountName }}</strong>
                      </div>
                      <div>
                        <span>Số tiền</span>
                        <strong class="sepay-amount">{{ formatVnd(activeQrOrder.total) }}</strong>
                      </div>
                      <div>
                        <span>Nội dung CK</span>
                        <span class="sepay-code-wrap">
                          <strong>{{ qrPaymentCode }}</strong>
                          <button type="button" class="copy-code-btn" @click="copyPaymentCode">
                            {{ copiedCode ? 'Đã chép' : 'Chép' }}
                          </button>
                        </span>
                      </div>
                    </div>

                    <p v-if="!sepayConfig.hasBankConfig || !sepayConfig.hasApiToken" class="sepay-env-hint">
                      Cấu hình <code>VITE_SEPAY_BANK_CODE</code>, <code>VITE_SEPAY_ACCOUNT_NUMBER</code> và
                      <code>VITE_SEPAY_API_TOKEN</code> trong <code>.env</code> để đối chiếu giao dịch thật.
                    </p>

                    <p v-if="paymentCheckMessage" class="sepay-status-msg">{{ paymentCheckMessage }}</p>
                    <p v-if="paymentCheckError" class="sepay-error-msg">{{ paymentCheckError }}</p>

                    <div class="sepay-actions">
                      <button
                        type="button"
                        class="submit-btn sepay-check-btn"
                        :disabled="checkingPayment"
                        @click="verifySepayPayment()"
                      >
                        {{ checkingPayment ? 'Đang kiểm tra...' : 'Kiểm tra thanh toán' }}
                      </button>

                      <button
                        v-if="!sepayConfig.hasApiToken || !sepayConfig.hasBankConfig"
                        type="button"
                        class="clear-cart-btn sepay-demo-btn"
                        @click="confirmDemoPaid"
                      >
                        Xác nhận Demo
                      </button>
                    </div>
                  </template>
                </div>
              </div>
            </Transition>

            <Transition name="alert-pop">
              <div v-if="errorMessage" class="alert alert-error">
                {{ errorMessage }}
              </div>
            </Transition>

            <div v-if="summary.detailedItems.length === 0" class="cart-empty">
              <div class="cart-empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
                  <path d="M6 6h15l-1.5 9h-12z" />
                  <path d="M6 6 5 3H2" />
                  <circle cx="9" cy="20" r="1.5" />
                  <circle cx="18" cy="20" r="1.5" />
                </svg>
              </div>
              <h3>Giỏ hàng của bạn đang trống</h3>
              <p>Hãy chọn vài sản phẩm từ cửa hàng để bắt đầu mua sắm.</p>
              <button type="button" class="submit-btn" @click="shopStore.closeCartDrawer">
                Tiếp tục mua sắm
              </button>
            </div>

            <template v-else>
              <div class="freeship-banner">
                <span v-if="summary.remainingForFreeShip === 0">
                  Đơn hàng của bạn đã được <strong>miễn phí vận chuyển</strong>!
                </span>
                <span v-else>
                  Mua thêm <strong>{{ formatVnd(summary.remainingForFreeShip) }}</strong> để được miễn phí vận chuyển.
                </span>
              </div>

              <div class="cart-items-list">
                <div v-for="item in summary.detailedItems" :key="item.id" class="cart-item">
                  <img
                    v-if="item.imageUrl"
                    :src="item.imageUrl"
                    :alt="item.name"
                    class="cart-item-thumb"
                  />
                  <div class="cart-item-info">
                    <div class="cart-item-top">
                      <strong>{{ item.name }}</strong>
                      <button
                        type="button"
                        class="remove-item-btn"
                        title="Xóa sản phẩm"
                        aria-label="Xóa sản phẩm"
                        @click="shopStore.removeItem(authStore.currentUser?.id, item.id)"
                      >
                        ✕
                      </button>
                    </div>
                    <span class="cart-item-unit">{{ formatVnd(item.price) }} / sản phẩm</span>

                    <div class="cart-item-bottom">
                      <div class="qty-stepper">
                        <button
                          type="button"
                          class="qty-btn"
                          :disabled="item.quantity <= 1"
                          aria-label="Giảm số lượng"
                          @click="
                            shopStore.updateQuantity(authStore.currentUser?.id, {
                              productId: item.id,
                              quantity: Math.max(1, item.quantity - 1),
                            })
                          "
                        >
                          −
                        </button>
                        <span class="qty-value">{{ item.quantity }}</span>
                        <button
                          type="button"
                          class="qty-btn"
                          :disabled="item.quantity >= item.stock"
                          aria-label="Tăng số lượng"
                          @click="
                            shopStore.updateQuantity(authStore.currentUser?.id, {
                              productId: item.id,
                              quantity: item.quantity + 1,
                            })
                          "
                        >
                          +
                        </button>
                      </div>

                      <strong class="cart-item-subtotal">{{ formatVnd(item.lineTotal) }}</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div class="promo-box">
                <form class="promo-form" @submit.prevent="submitPromo">
                  <input
                    v-model="promoInput"
                    type="text"
                    placeholder="Nhập mã giảm giá (vd: GIAM10)"
                    aria-label="Mã giảm giá"
                  />
                  <button type="submit" class="promo-apply-btn">Áp dụng</button>
                </form>

                <p v-if="promoFeedback" class="promo-error">{{ promoFeedback }}</p>

                <div v-if="summary.promoCode" class="promo-active">
                  <span>Đã áp dụng <strong>{{ summary.promoCode }}</strong>: {{ summary.promoLabel }}</span>
                  <button type="button" class="link-btn" @click="removePromo">Gỡ</button>
                </div>

                <div class="promo-hints">
                  <span>Mã gợi ý:</span>
                  <button
                    v-for="code in promoHints"
                    :key="code"
                    type="button"
                    class="promo-chip"
                    @click="usePromoHint(code)"
                  >
                    {{ code }}
                  </button>
                </div>
              </div>

              <div class="field">
                <label for="order-note">Ghi chú đơn hàng (không bắt buộc)</label>
                <input
                  id="order-note"
                  v-model="note"
                  type="text"
                  class="note-input"
                  placeholder="Ví dụ: Giao giờ hành chính..."
                />
              </div>

              <div class="field">
                <label>Phương thức thanh toán</label>
                <div class="payment-method-group">
                  <label class="payment-option" :class="{ active: paymentMethod === 'sepay_qr' }">
                    <input v-model="paymentMethod" type="radio" value="sepay_qr" />
                    <div>
                      <strong>Chuyển khoản QR (SePay)</strong>
                      <small>Quét VietQR, tự động đối chiếu giao dịch</small>
                    </div>
                  </label>
                  <label class="payment-option" :class="{ active: paymentMethod === 'cod' }">
                    <input v-model="paymentMethod" type="radio" value="cod" />
                    <div>
                      <strong>Thanh toán khi nhận hàng (COD)</strong>
                      <small>Trả tiền mặt khi shipper giao tới</small>
                    </div>
                  </label>
                </div>
              </div>

              <div class="summary-card">
                <div class="summary-row">
                  <span>Tạm tính ({{ summary.totalQuantity }} sản phẩm)</span>
                  <span>{{ formatVnd(summary.subtotal) }}</span>
                </div>
                <div class="summary-row">
                  <span>Phí vận chuyển</span>
                  <span>{{ summary.shippingFee === 0 ? 'Miễn phí' : formatVnd(summary.shippingFee) }}</span>
                </div>
                <div v-if="summary.discount > 0" class="summary-row is-discount">
                  <span>Giảm giá ({{ summary.promoCode }})</span>
                  <span>−{{ formatVnd(summary.discount) }}</span>
                </div>
                <div class="summary-row is-total">
                  <span>Tổng thanh toán</span>
                  <strong>{{ formatVnd(summary.total) }}</strong>
                </div>
              </div>

              <div class="drawer-footer-actions">
                <button
                  type="button"
                  class="clear-cart-btn"
                  :disabled="checkoutLoading"
                  @click="shopStore.clearCart(authStore.currentUser?.id)"
                >
                  Xóa hết
                </button>
                <button
                  type="button"
                  class="submit-btn checkout-btn"
                  :disabled="checkoutLoading"
                  @click="goToCheckoutPage"
                >
                  Thanh toán • {{ formatVnd(summary.total) }} →
                </button>
              </div>
              <button
                type="button"
                class="quick-order-link"
                :disabled="checkoutLoading"
                @click="handleCheckout"
              >
                {{ checkoutLoading ? 'Đang đặt nhanh...' : 'Hoặc đặt nhanh với thông tin tài khoản hiện tại' }}
              </button>
            </template>
          </div>

          <div v-else class="drawer-body">
            <div v-if="orders.length === 0" class="cart-empty">
              <h3>Chưa có đơn hàng nào</h3>
              <p>Các đơn hàng bạn đặt thành công sẽ hiển thị tại đây.</p>
            </div>

            <div v-else class="orders-list">
              <article v-for="order in orders" :key="order.id" class="order-card">
                <div class="order-card-head">
                  <div>
                    <strong>Đơn #{{ order.id }}</strong>
                    <small>{{ formatDate(order.createdAt) }}</small>
                  </div>
                  <span class="order-status">{{ order.status }}</span>
                </div>

                <ul class="order-items-mini">
                  <li v-for="item in order.items" :key="item.productId">
                    <span>{{ item.name }} × {{ item.quantity }}</span>
                    <span>{{ formatVnd(item.lineTotal) }}</span>
                  </li>
                </ul>

                <div class="order-card-foot">
                  <span v-if="order.promoCode" class="order-promo">Mã: {{ order.promoCode }}</span>
                  <span v-else></span>
                  <div class="order-foot-right">
                    <button
                      v-if="order.paymentMethod === 'sepay_qr' && order.paymentStatus !== 'paid'"
                      type="button"
                      class="order-qr-btn"
                      @click="openOrderQr(order)"
                    >
                      Xem QR / Kiểm tra
                    </button>
                    <strong>Tổng: {{ formatVnd(order.total) }}</strong>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.cart-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(17, 24, 39, 0.45);
  backdrop-filter: blur(3px);
  display: flex;
  justify-content: flex-end;
}

.cart-drawer {
  width: 100%;
  max-width: 440px;
  height: 100%;
  background: #ffffff;
  color: #111827;
  border-left: 1px solid #d1d5db;
  box-shadow: -16px 0 40px rgba(15, 23, 42, 0.18);
  display: flex;
  flex-direction: column;
}

.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border-bottom: 1px solid #e5e7eb;
  background: #f9fafb;
}

.drawer-tabs {
  display: flex;
  gap: 6px;
  background: #e5e7eb;
  padding: 4px;
  border-radius: 0;
}

.drawer-tab {
  padding: 7px 12px;
  border: none;
  border-radius: 0;
  background: transparent;
  color: #4b5563;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.drawer-tab.active {
  background: #ffffff;
  color: #2563eb;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
}

.drawer-close {
  width: 34px;
  height: 34px;
  border: 1px solid #d1d5db;
  border-radius: 0;
  background: #ffffff;
  color: #4b5563;
  font-size: 15px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.drawer-close:hover {
  background: #111827;
  border-color: #111827;
  color: #ffffff;
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.order-success-card {
  padding: 12px 14px;
  border-radius: 0;
  background: #f0fdf4;
  border: 1px solid #86efac;
  color: #166534;
  font-size: 13.5px;
}

.order-success-card p {
  margin: 4px 0 0;
}

.cart-empty {
  margin: auto 0;
  text-align: center;
  padding: 28px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.cart-empty-icon {
  width: 60px;
  height: 60px;
  border-radius: 0;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #2563eb;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cart-empty-icon svg {
  width: 30px;
  height: 30px;
}

.cart-empty h3 {
  margin: 0;
  font-size: 17px;
  color: #111827;
}

.cart-empty p {
  margin: 0;
  font-size: 13.5px;
  color: #6b7280;
}

.freeship-banner {
  padding: 9px 12px;
  border-radius: 0;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e40af;
  font-size: 12.5px;
}

.cart-items-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cart-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  border-radius: 0;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.cart-item:hover {
  border-color: #2563eb;
  background: #ffffff;
}

.cart-item-thumb {
  width: 62px;
  height: 62px;
  border-radius: 0;
  object-fit: cover;
  flex-shrink: 0;
  border: 1px solid #e5e7eb;
}

.cart-item-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cart-item-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.cart-item-top strong {
  font-size: 14px;
  color: #111827;
}

.remove-item-btn {
  border: none;
  background: transparent;
  color: #9ca3af;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 0;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.remove-item-btn:hover {
  color: #dc2626;
  background: #fee2e2;
}

.cart-item-unit {
  font-size: 12.5px;
  color: #6b7280;
}

.cart-item-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 4px;
}

.qty-stepper {
  display: inline-flex;
  align-items: center;
  border: 1px solid #d1d5db;
  border-radius: 0;
  background: #ffffff;
  overflow: hidden;
}

.qty-btn {
  width: 30px;
  height: 28px;
  border: none;
  background: transparent;
  color: #374151;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.qty-btn:hover:not(:disabled) {
  background: #eff6ff;
  color: #2563eb;
}

.qty-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.qty-value {
  min-width: 28px;
  text-align: center;
  font-size: 13.5px;
  font-weight: 700;
  color: #111827;
}

.cart-item-subtotal {
  font-size: 14.5px;
  color: #dc2626;
}

.promo-box {
  padding: 12px;
  border-radius: 0;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.promo-form {
  display: flex;
  gap: 8px;
}

.promo-form input {
  flex: 1;
  padding: 8px 10px;
  border: 1px solid #d1d5db;
  border-radius: 0;
  font-size: 13px;
  background: #ffffff;
}

.promo-form input:focus {
  outline: none;
  border-color: #2563eb;
}

.promo-apply-btn {
  padding: 8px 14px;
  border: none;
  border-radius: 0;
  background: #111827;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.promo-apply-btn:hover {
  background: #2563eb;
}

.promo-error {
  margin: 0;
  font-size: 12.5px;
  color: #dc2626;
}

.promo-active {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12.5px;
  color: #15803d;
}

.promo-hints {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  color: #6b7280;
}

.promo-chip {
  padding: 3px 8px;
  border: 1px dashed #60a5fa;
  border-radius: 0;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.promo-chip:hover {
  background: #2563eb;
  color: #ffffff;
  border-style: solid;
}

.note-input {
  width: 100%;
  padding: 9px 12px;
  border: 1px solid #d1d5db;
  border-radius: 0;
  font-size: 13.5px;
  background: #f9fafb;
}

.note-input:focus {
  outline: none;
  border-color: #2563eb;
  background: #ffffff;
}

.summary-card {
  padding: 14px;
  border-radius: 0;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.summary-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13.5px;
  color: #4b5563;
}

.summary-row.is-discount {
  color: #16a34a;
  font-weight: 600;
}

.summary-row.is-total {
  padding-top: 8px;
  border-top: 1px solid #e5e7eb;
  font-size: 15px;
  color: #111827;
}

.summary-row.is-total strong {
  font-size: 18px;
  color: #dc2626;
}

.drawer-footer-actions {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 10px;
}

.clear-cart-btn {
  padding: 12px 14px;
  border: 1px solid #fecaca;
  border-radius: 0;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.clear-cart-btn:hover:not(:disabled) {
  background: #fee2e2;
}

.checkout-btn {
  margin-top: 0;
  width: 100%;
}

.quick-order-link {
  width: 100%;
  padding: 6px 8px;
  border: none;
  background: transparent;
  color: #2563eb;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;
}

.quick-order-link:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.orders-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.order-card {
  padding: 14px;
  border-radius: 0;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.order-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.order-card-head strong {
  display: block;
  font-size: 14.5px;
  color: #111827;
}

.order-card-head small {
  font-size: 12px;
  color: #6b7280;
}

.order-status {
  padding: 3px 9px;
  border-radius: 0;
  background: #dcfce7;
  color: #15803d;
  font-size: 11.5px;
  font-weight: 700;
}

.order-items-mini {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  color: #4b5563;
}

.order-items-mini li {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.order-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 8px;
  border-top: 1px dashed #d1d5db;
  font-size: 14px;
  color: #111827;
}

.order-promo {
  font-size: 12px;
  font-weight: 600;
  color: #2563eb;
}

.drawer-fade-enter-active,
.drawer-fade-leave-active {
  transition: opacity 0.22s ease;
}

.drawer-fade-enter-active .cart-drawer,
.drawer-fade-leave-active .cart-drawer {
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.drawer-fade-enter-from,
.drawer-fade-leave-to {
  opacity: 0;
}

.drawer-fade-enter-from .cart-drawer,
.drawer-fade-leave-to .cart-drawer {
  transform: translateX(100%);
}

.payment-method-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.payment-option {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid #d1d5db;
  background: #ffffff;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.payment-option.active {
  border-color: #2563eb;
  background: #eff6ff;
}

.payment-option input {
  margin-top: 3px;
}

.payment-option div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.payment-option strong {
  font-size: 13px;
  color: #111827;
}

.payment-option small {
  font-size: 11.5px;
  color: #6b7280;
}

.sepay-qr-box {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed #86efac;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sepay-guide {
  margin: 0;
  font-size: 12.5px;
  color: #1e293b;
}

.sepay-qr-frame {
  display: flex;
  justify-content: center;
  padding: 10px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
}

.sepay-qr-img {
  width: 210px;
  height: auto;
  display: block;
}

.sepay-info-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  font-size: 12.5px;
}

.sepay-info-list > div {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.sepay-info-list span {
  color: #64748b;
}

.sepay-amount {
  color: #dc2626;
}

.sepay-code-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.copy-code-btn {
  padding: 2px 7px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #1e293b;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.sepay-env-hint {
  margin: 0;
  font-size: 11.5px;
  color: #92400e;
  background: #fef3c7;
  padding: 8px 10px;
  border: 1px solid #fcd34d;
}

.sepay-status-msg {
  margin: 0;
  font-size: 12px;
  color: #1d4ed8;
}

.sepay-error-msg {
  margin: 0;
  font-size: 12px;
  color: #b91c1c;
}

.sepay-actions {
  display: flex;
  gap: 8px;
}

.sepay-check-btn {
  flex: 1;
  padding: 10px 14px;
  font-size: 13px;
}

.sepay-demo-btn {
  padding: 10px 12px;
  font-size: 12.5px;
  white-space: nowrap;
}

.order-foot-right {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.order-qr-btn {
  padding: 4px 10px;
  border: 1px solid #2563eb;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.sepay-paid-banner {
  padding: 10px 12px;
  background: #dcfce7;
  border: 1px solid #4ade80;
  color: #166534;
  font-size: 13px;
  font-weight: 700;
}
</style>
