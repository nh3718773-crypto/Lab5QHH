<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import CartDrawer from '../components/CartDrawer.vue'
import StoreHeader from '../components/StoreHeader.vue'
import { formatVnd } from '../services/cartService'
import { useAuthStore } from '../stores/authStore'
import { useShopStore } from '../stores/shopStore'

const router = useRouter()
const authStore = useAuthStore()
const shopStore = useShopStore()

const { currentUser } = storeToRefs(authStore)
const { coupons, cartSummary, appliedPromo, checkoutLoading, cartError } = storeToRefs(shopStore)

const customerForm = reactive({
  fullName: currentUser.value?.fullName || '',
  email: currentUser.value?.email || '',
  phone: currentUser.value?.phone || '',
  address: currentUser.value?.address || '',
  note: '',
  paymentMethod: 'cod',
})

const fieldErrors = reactive({
  fullName: '',
  phone: '',
  address: '',
})

const promoInput = ref(appliedPromo.value)
const promoError = ref('')
const promoSuccess = ref('')
const validationError = ref('')

const availableCoupons = computed(() =>
  (coupons.value || []).filter((item) => item?.active !== false),
)

onMounted(() => {
  if (shopStore.products.length === 0 || shopStore.coupons.length === 0) {
    shopStore.loadShopData(currentUser.value?.id || '')
  }
})

/**
 * Xóa thông báo lỗi của từng trường khi người dùng nhập lại dữ liệu.
 */
const clearFieldError = (fieldName) => {
  fieldErrors[fieldName] = ''
  if (!fieldErrors.fullName && !fieldErrors.phone && !fieldErrors.address) {
    validationError.value = ''
  }
}

/**
 * Áp dụng mã khuyến mãi lấy từ danh sách coupons trong db.json.
 */
const applyPromo = async (overrideCode) => {
  promoError.value = ''
  promoSuccess.value = ''
  if (typeof overrideCode === 'string') {
    promoInput.value = overrideCode
  }

  const raw = promoInput.value.trim().toUpperCase()
  const result = await shopStore.applyCouponCode(raw)
  if (!result.ok) {
    promoError.value = result.error
    return
  }

  if (result.coupon) {
    promoSuccess.value = `Đã áp dụng mã ${result.coupon.code}: ${result.coupon.label}`
  }
}

/**
 * Gỡ bỏ mã khuyến mãi đang áp dụng.
 */
const removePromo = () => {
  promoInput.value = ''
  promoError.value = ''
  promoSuccess.value = ''
  shopStore.setAppliedPromo('')
}

/**
 * Kiểm tra bỏ trống thông tin khách hàng (họ tên, SĐT, địa chỉ) trước khi gửi đơn.
 */
const validateCustomerForm = () => {
  fieldErrors.fullName = ''
  fieldErrors.phone = ''
  fieldErrors.address = ''
  validationError.value = ''

  if (!customerForm.fullName.trim()) {
    fieldErrors.fullName = 'Vui lòng nhập họ và tên người nhận.'
  }

  const digits = customerForm.phone.replace(/\D/g, '')
  if (!customerForm.phone.trim()) {
    fieldErrors.phone = 'Vui lòng nhập số điện thoại.'
  } else if (digits.length < 9 || digits.length > 11) {
    fieldErrors.phone = 'Số điện thoại phải gồm từ 9 đến 11 chữ số.'
  }

  if (!customerForm.address.trim()) {
    fieldErrors.address = 'Vui lòng nhập địa chỉ nhận hàng.'
  }

  if (fieldErrors.fullName || fieldErrors.phone || fieldErrors.address) {
    validationError.value = 'Vui lòng kiểm tra và điền đầy đủ thông tin bắt buộc (*).'
    return false
  }
  return true
}

/**
 * Gửi đơn hàng lên API qua Pinia shopStore, xóa sạch giỏ hàng và chuyển sang trang Cảm ơn.
 */
const submitCheckout = async () => {
  if (cartSummary.value.detailedItems.length === 0) {
    validationError.value = 'Giỏ hàng đang trống, vui lòng chọn sản phẩm trước khi thanh toán.'
    return
  }
  if (!validateCustomerForm()) return

  const order = await shopStore.checkout(currentUser.value?.id, {
    customer: {
      fullName: customerForm.fullName,
      email: customerForm.email,
      phone: customerForm.phone,
      address: customerForm.address,
    },
    note: customerForm.note,
    paymentMethod: customerForm.paymentMethod,
  })

  if (order) {
    await router.push({
      name: 'thank-you',
      query: { orderId: order.id },
    })
  }
}
</script>

<template>
  <section class="home-shell">
    <StoreHeader />

    <div class="home-main">
      <div class="checkout-head">
        <div>
          <span class="checkout-kicker">THANH TOÁN ĐƠN HÀNG</span>
          <h1>Thông tin giao hàng &amp; xác nhận</h1>
        </div>
        <RouterLink to="/" class="checkout-back-btn">← Quay lại cửa hàng</RouterLink>
      </div>

      <Transition name="alert-pop">
        <div v-if="validationError || cartError" class="alert alert-error">
          {{ validationError || cartError }}
        </div>
      </Transition>

      <div v-if="cartSummary.detailedItems.length === 0" class="checkout-empty">
        <h3>Giỏ hàng của bạn đang trống</h3>
        <p>Hãy quay lại cửa hàng để thêm sản phẩm trước khi tiến hành thanh toán.</p>
        <RouterLink to="/" class="submit-btn placed-link-btn">
          Khám phá sản phẩm →
        </RouterLink>
      </div>

      <div v-else class="checkout-grid">
        <form class="checkout-card" novalidate @submit.prevent="submitCheckout">
          <h2>Thông tin khách hàng</h2>

          <div class="field">
            <label for="chk-name">Họ và tên người nhận *</label>
            <input
              id="chk-name"
              v-model="customerForm.fullName"
              type="text"
              placeholder="Nguyễn Văn A"
              :class="{ 'is-invalid': Boolean(fieldErrors.fullName) }"
              @input="clearFieldError('fullName')"
            />
            <small v-if="fieldErrors.fullName" class="field-err-msg">{{ fieldErrors.fullName }}</small>
          </div>

          <div class="checkout-row-2">
            <div class="field">
              <label for="chk-phone">Số điện thoại *</label>
              <input
                id="chk-phone"
                v-model="customerForm.phone"
                type="tel"
                placeholder="09xx xxx xxx"
                :class="{ 'is-invalid': Boolean(fieldErrors.phone) }"
                @input="clearFieldError('phone')"
              />
              <small v-if="fieldErrors.phone" class="field-err-msg">{{ fieldErrors.phone }}</small>
            </div>

            <div class="field">
              <label for="chk-email">Email</label>
              <input id="chk-email" v-model="customerForm.email" type="email" placeholder="example@gmail.com" />
            </div>
          </div>

          <div class="field">
            <label for="chk-address">Địa chỉ nhận hàng *</label>
            <input
              id="chk-address"
              v-model="customerForm.address"
              type="text"
              placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP"
              :class="{ 'is-invalid': Boolean(fieldErrors.address) }"
              @input="clearFieldError('address')"
            />
            <small v-if="fieldErrors.address" class="field-err-msg">{{ fieldErrors.address }}</small>
          </div>

          <div class="field">
            <label for="chk-note">Ghi chú giao hàng</label>
            <input
              id="chk-note"
              v-model="customerForm.note"
              type="text"
              placeholder="Ví dụ: Giao giờ hành chính, gọi trước khi giao..."
            />
          </div>

          <div class="field">
            <label>Phương thức thanh toán</label>
            <div class="payment-group">
              <label class="payment-choice" :class="{ active: customerForm.paymentMethod === 'cod' }">
                <input v-model="customerForm.paymentMethod" type="radio" value="cod" />
                <div>
                  <strong>Thanh toán khi nhận hàng (COD)</strong>
                  <small>Trả tiền mặt khi nhận sản phẩm</small>
                </div>
              </label>

              <label class="payment-choice" :class="{ active: customerForm.paymentMethod === 'sepay_qr' }">
                <input v-model="customerForm.paymentMethod" type="radio" value="sepay_qr" />
                <div>
                  <strong>Chuyển khoản QR (SePay)</strong>
                  <small>Quét VietQR tự động đối chiếu giao dịch</small>
                </div>
              </label>
            </div>
          </div>

          <button type="submit" class="submit-btn checkout-submit-btn" :disabled="checkoutLoading">
            {{ checkoutLoading ? 'Đang gửi đơn hàng...' : `Xác nhận đặt hàng • ${formatVnd(cartSummary.total)}` }}
          </button>
        </form>

        <aside class="checkout-card checkout-summary">
          <h2>Đơn hàng của bạn ({{ cartSummary.totalQuantity }})</h2>

          <div class="summary-items">
            <div v-for="item in cartSummary.detailedItems" :key="item.id" class="summary-item-row">
              <img :src="item.imageUrl" :alt="item.name" class="summary-thumb" />
              <div class="summary-item-meta">
                <strong>{{ item.name }}</strong>
                <small>{{ formatVnd(item.price) }} × {{ item.quantity }}</small>
              </div>
              <strong class="summary-line-total">{{ formatVnd(item.lineTotal) }}</strong>
            </div>
          </div>

          <div class="promo-inline">
            <input
              v-model="promoInput"
              type="text"
              placeholder="Nhập mã khuyến mãi..."
              @keydown.enter.prevent="applyPromo()"
            />
            <button type="button" class="promo-inline-btn" @click="applyPromo()">Áp dụng</button>
            <button
              v-if="cartSummary.promoCode"
              type="button"
              class="promo-clear-btn"
              @click="removePromo"
            >
              Gỡ mã
            </button>
          </div>
          <p v-if="promoError" class="promo-err-msg">{{ promoError }}</p>
          <p v-else-if="promoSuccess || cartSummary.promoLabel" class="promo-ok-msg">
            {{ promoSuccess || `Đang áp dụng ${cartSummary.promoCode}: ${cartSummary.promoLabel}` }}
          </p>

          <div v-if="availableCoupons.length > 0" class="coupon-hint-list">
            <span>Mã khả dụng:</span>
            <button
              v-for="coupon in availableCoupons"
              :key="coupon.id || coupon.code"
              type="button"
              class="coupon-chip"
              :class="{ active: cartSummary.promoCode === coupon.code.toUpperCase() }"
              :title="coupon.label"
              @click="applyPromo(coupon.code)"
            >
              {{ coupon.code }}
            </button>
          </div>

          <div class="totals-box">
            <div>
              <span>Tạm tính</span>
              <span>{{ formatVnd(cartSummary.subtotal) }}</span>
            </div>
            <div>
              <span>Phí vận chuyển</span>
              <span>{{ cartSummary.shippingFee === 0 ? 'Miễn phí' : formatVnd(cartSummary.shippingFee) }}</span>
            </div>
            <div v-if="cartSummary.discount > 0" class="is-discount">
              <span>Giảm giá ({{ cartSummary.promoCode }})</span>
              <span>−{{ formatVnd(cartSummary.discount) }}</span>
            </div>
            <div class="is-grand-total">
              <span>Tổng thanh toán</span>
              <strong>{{ formatVnd(cartSummary.total) }}</strong>
            </div>
          </div>
        </aside>
      </div>
    </div>

    <CartDrawer />
  </section>
</template>

<style scoped>
.checkout-head {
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

.checkout-kicker {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #2563eb;
  margin-bottom: 4px;
}

.checkout-head h1 {
  margin: 0;
  font-size: 22px;
  color: #111827;
}

.checkout-back-btn {
  padding: 9px 14px;
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #111827;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
}

.checkout-back-btn:hover {
  border-color: #111827;
}

.checkout-grid {
  display: grid;
  grid-template-columns: 1.25fr 1fr;
  gap: 18px;
  align-items: start;
}

.checkout-card {
  padding: 24px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 14px;
  text-align: left;
}

.checkout-card h2 {
  margin: 0;
  font-size: 18px;
  color: #111827;
}

.checkout-card .field input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #d1d5db;
  background: #f9fafb;
  font-size: 14px;
  color: #111827;
}

.checkout-card .field input:focus {
  outline: none;
  border-color: #2563eb;
  background: #ffffff;
}

.checkout-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.payment-group {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.payment-choice {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px;
  border: 1px solid #d1d5db;
  background: #f9fafb;
  cursor: pointer;
}

.payment-choice.active {
  border-color: #2563eb;
  background: #eff6ff;
}

.payment-choice strong {
  display: block;
  font-size: 13.5px;
  color: #111827;
}

.payment-choice small {
  font-size: 12px;
  color: #6b7280;
}

.checkout-submit-btn {
  width: 100%;
}

.summary-items {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.summary-item-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
}

.summary-thumb {
  width: 50px;
  height: 50px;
  object-fit: cover;
  border: 1px solid #e5e7eb;
}

.summary-item-meta {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.summary-item-meta strong {
  font-size: 13.5px;
  color: #111827;
}

.summary-item-meta small {
  font-size: 12px;
  color: #6b7280;
}

.summary-line-total {
  font-size: 14px;
  color: #111827;
}

.promo-inline {
  display: flex;
  gap: 8px;
}

.promo-inline input {
  flex: 1;
  padding: 9px 10px;
  border: 1px solid #d1d5db;
  font-size: 13px;
}

.promo-inline-btn {
  padding: 9px 14px;
  border: none;
  background: #111827;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.promo-err-msg,
.field-err-msg {
  font-size: 12.5px;
  color: #dc2626;
  font-weight: 500;
}

.promo-err-msg {
  margin: -6px 0 0;
}

.promo-ok-msg {
  margin: -6px 0 0;
  font-size: 12.5px;
  color: #16a34a;
  font-weight: 600;
}

.promo-clear-btn {
  padding: 0 12px;
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #374151;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.coupon-hint-list {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #6b7280;
}

.coupon-chip {
  padding: 4px 8px;
  border: 1px dashed #2563eb;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}

.coupon-chip.active {
  background: #2563eb;
  color: #ffffff;
  border-style: solid;
}

.checkout-card .field input.is-invalid {
  border-color: #dc2626;
  background: #fef2f2;
}

.totals-box {
  padding: 14px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13.5px;
}

.totals-box > div {
  display: flex;
  justify-content: space-between;
}

.totals-box .is-discount {
  color: #16a34a;
  font-weight: 600;
}

.totals-box .is-grand-total {
  padding-top: 8px;
  border-top: 1px solid #e5e7eb;
  font-size: 16px;
}

.totals-box .is-grand-total strong {
  color: #dc2626;
  font-size: 19px;
}

.checkout-empty,
.checkout-success-box {
  padding: 28px 24px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 14px;
  text-align: left;
}

.checkout-empty {
  align-items: center;
  text-align: center;
}

.placed-order-card {
  padding: 16px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.placed-order-card h3,
.placed-order-card p {
  margin: 0;
  font-size: 14px;
}

.checkout-qr-img {
  width: 210px;
  height: 210px;
  border: 1px solid #d1d5db;
  margin-top: 8px;
}

.placed-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.placed-link-btn {
  text-decoration: none;
  margin-top: 0;
}

@media (max-width: 860px) {
  .checkout-grid,
  .checkout-row-2,
  .payment-group {
    grid-template-columns: 1fr;
  }
}
</style>
