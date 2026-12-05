<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import CartDrawer from '../components/CartDrawer.vue'
import StoreHeader from '../components/StoreHeader.vue'
import { formatVnd } from '../services/cartService'
import { useAuthStore } from '../stores/authStore'
import { useShopStore } from '../stores/shopStore'

const authStore = useAuthStore()
const shopStore = useShopStore()

const { currentUser, userInitial, providerInfo, profileSaving } = storeToRefs(authStore)
const { orders, ordersLoading } = storeToRefs(shopStore)

const isEditing = ref(false)
const profileError = ref('')
const profileNotice = ref('')

const form = reactive({
  fullName: '',
  phone: '',
  address: '',
  avatarUrl: '',
})

/**
 * Đồng bộ dữ liệu từ tài khoản đang đăng nhập vào form xem/chỉnh sửa hồ sơ.
 */
const syncFormFromUser = () => {
  form.fullName = currentUser.value?.fullName || ''
  form.phone = currentUser.value?.phone || ''
  form.address = currentUser.value?.address || ''
  form.avatarUrl = currentUser.value?.avatarUrl || ''
}

watch(
  currentUser,
  () => {
    if (!isEditing.value) {
      syncFormFromUser()
    }
  },
  { immediate: true },
)

onMounted(() => {
  syncFormFromUser()
  if (currentUser.value?.id) {
    shopStore.loadShopData(currentUser.value.id)
  }
})

/**
 * Bật hoặc hủy chế độ chỉnh sửa thông tin cá nhân.
 */
const toggleEdit = () => {
  profileError.value = ''
  profileNotice.value = ''
  if (isEditing.value) {
    syncFormFromUser()
    isEditing.value = false
  } else {
    syncFormFromUser()
    isEditing.value = true
  }
}

/**
 * Kiểm tra dữ liệu và gửi yêu cầu cập nhật hồ sơ lên Auth API.
 */
const saveProfile = async () => {
  profileError.value = ''
  profileNotice.value = ''

  if (!form.fullName.trim()) {
    profileError.value = 'Họ và tên không được để trống.'
    return
  }

  if (form.phone.trim()) {
    const digits = form.phone.replace(/\D/g, '')
    if (digits.length < 9 || digits.length > 11) {
      profileError.value = 'Số điện thoại phải gồm từ 9 đến 11 chữ số.'
      return
    }
  }

  try {
    await authStore.updateProfile({
      fullName: form.fullName,
      phone: form.phone,
      address: form.address,
      avatarUrl: form.avatarUrl,
    })
    isEditing.value = false
    profileNotice.value = 'Đã cập nhật thông tin hồ sơ thành công!'
  } catch (err) {
    profileError.value = err.message || 'Không thể cập nhật thông tin hồ sơ.'
  }
}

const totalSpent = computed(() =>
  orders.value
    .filter((order) => order.status !== 'Đã hủy')
    .reduce((sum, order) => sum + (Number(order.total) || 0), 0),
)

const formatDate = (iso) => {
  try {
    return new Date(iso).toLocaleString('vi-VN')
  } catch {
    return iso || '—'
  }
}

const statusTone = (status) => {
  if (status === 'Hoàn thành' || status === 'Đã thanh toán') return 'is-done'
  if (status === 'Đã hủy') return 'is-cancel'
  if (status === 'Đang giao hàng' || status === 'Đang chuẩn bị hàng' || status === 'Đã xác nhận') {
    return 'is-progress'
  }
  return 'is-pending'
}
</script>

<template>
  <section class="home-shell">
    <StoreHeader />

    <div class="home-main">
      <div class="profile-head">
        <div>
          <span class="profile-kicker">TÀI KHOẢN CÁ NHÂN</span>
          <h1>Hồ sơ &amp; Lịch sử đơn hàng của bạn</h1>
        </div>
        <RouterLink to="/" class="profile-back-btn">← Quay lại cửa hàng</RouterLink>
      </div>

      <Transition name="alert-pop">
        <div v-if="profileNotice" class="alert alert-success">{{ profileNotice }}</div>
      </Transition>
      <Transition name="alert-pop">
        <div v-if="profileError" class="alert alert-error">{{ profileError }}</div>
      </Transition>

      <div class="profile-grid">
        <section class="profile-card">
          <div class="profile-card-head">
            <h2>Thông tin cá nhân</h2>
            <button type="button" class="profile-edit-btn" @click="toggleEdit">
              {{ isEditing ? 'Hủy chỉnh sửa' : 'Sửa thông tin' }}
            </button>
          </div>

          <div class="profile-identity">
            <div class="profile-avatar">
              <img
                v-if="currentUser?.avatarUrl"
                :src="currentUser.avatarUrl"
                :alt="currentUser.fullName"
                class="profile-avatar-img"
                referrerpolicy="no-referrer"
              />
              <span v-else>{{ userInitial }}</span>
            </div>
            <div>
              <span class="provider-badge" :class="providerInfo.badgeClass">
                {{ providerInfo.label }}
              </span>
              <h3>{{ currentUser?.fullName }}</h3>
              <p>{{ currentUser?.email }}</p>
            </div>
          </div>

          <form v-if="isEditing" class="profile-form" novalidate @submit.prevent="saveProfile">
            <div class="field">
              <label for="prof-name">Họ và tên *</label>
              <input id="prof-name" v-model="form.fullName" type="text" placeholder="Nhập họ và tên" />
            </div>

            <div class="field">
              <label for="prof-email">Email (không thể đổi)</label>
              <input id="prof-email" :value="currentUser?.email || ''" type="email" disabled />
            </div>

            <div class="field">
              <label for="prof-phone">Số điện thoại</label>
              <input id="prof-phone" v-model="form.phone" type="tel" placeholder="09xx xxx xxx" />
            </div>

            <div class="field">
              <label for="prof-address">Địa chỉ nhận hàng mặc định</label>
              <input
                id="prof-address"
                v-model="form.address"
                type="text"
                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP"
              />
            </div>

            <div class="field">
              <label for="prof-avatar">URL ảnh đại diện (tùy chọn)</label>
              <input
                id="prof-avatar"
                v-model="form.avatarUrl"
                type="url"
                placeholder="https://example.com/avatar.jpg"
              />
            </div>

            <button type="submit" class="submit-btn profile-save-btn" :disabled="profileSaving">
              {{ profileSaving ? 'Đang lưu thay đổi...' : 'Lưu thông tin hồ sơ' }}
            </button>
          </form>

          <div v-else class="profile-info-list">
            <div>
              <span>Họ và tên</span>
              <strong>{{ currentUser?.fullName || 'Chưa cập nhật' }}</strong>
            </div>
            <div>
              <span>Email</span>
              <strong>{{ currentUser?.email || 'Chưa cập nhật' }}</strong>
            </div>
            <div>
              <span>Số điện thoại</span>
              <strong>{{ currentUser?.phone || 'Chưa cập nhật' }}</strong>
            </div>
            <div>
              <span>Địa chỉ</span>
              <strong>{{ currentUser?.address || 'Chưa cập nhật' }}</strong>
            </div>
          </div>

          <div class="profile-stats">
            <div>
              <span>Đơn hàng của tôi</span>
              <strong>{{ orders.length }} đơn</strong>
            </div>
            <div>
              <span>Tổng giá trị đã đặt</span>
              <strong class="is-money">{{ formatVnd(totalSpent) }}</strong>
            </div>
          </div>
        </section>

        <section class="profile-card">
          <div class="profile-card-head">
            <h2>Lịch sử đơn hàng cá nhân ({{ orders.length }})</h2>
            <div class="profile-order-actions">
              <button
                type="button"
                class="profile-refresh-btn"
                :disabled="ordersLoading"
                @click="shopStore.refreshOrders(currentUser?.id)"
              >
                {{ ordersLoading ? 'Đang tải...' : 'Làm mới' }}
              </button>
              <RouterLink to="/orders" class="profile-all-link">
                Quản lý chi tiết →
              </RouterLink>
            </div>
          </div>

          <div v-if="ordersLoading" class="profile-empty">
            Đang tải lịch sử đơn hàng của bạn...
          </div>

          <div v-else-if="orders.length === 0" class="profile-empty">
            <p>Tài khoản này chưa có đơn hàng nào.</p>
            <RouterLink to="/" class="submit-btn profile-save-btn">
              Mua sắm ngay →
            </RouterLink>
          </div>

          <div v-else class="profile-orders-list">
            <article v-for="order in orders" :key="order.id" class="profile-order-item">
              <div class="profile-order-top">
                <div>
                  <strong>Đơn #{{ order.id }}</strong>
                  <small>{{ formatDate(order.createdAt) }}</small>
                </div>
                <span class="order-pill" :class="statusTone(order.status)">
                  {{ order.status }}
                </span>
              </div>

              <div class="profile-order-products">
                <div
                  v-for="item in order.items || []"
                  :key="`${order.id}-${item.productId || item.id}`"
                  class="profile-order-product"
                >
                  <span>{{ item.name }} × {{ item.quantity }}</span>
                  <strong>{{ formatVnd(item.lineTotal || item.price * item.quantity) }}</strong>
                </div>
              </div>

              <div class="profile-order-bottom">
                <span>
                  {{ order.paymentMethod === 'sepay_qr' ? 'Chuyển khoản SePay QR' : 'COD khi nhận hàng' }}
                  •
                  {{ order.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán' }}
                </span>
                <strong class="order-total">{{ formatVnd(order.total) }}</strong>
              </div>
            </article>
          </div>
        </section>
      </div>
    </div>

    <CartDrawer />
  </section>
</template>

<style scoped>
.profile-head {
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

.profile-kicker {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #2563eb;
  margin-bottom: 4px;
}

.profile-head h1 {
  margin: 0;
  font-size: 22px;
  color: #111827;
}

.profile-back-btn {
  padding: 9px 14px;
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #111827;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
}

.profile-grid {
  display: grid;
  grid-template-columns: 1fr 1.25fr;
  gap: 18px;
  align-items: start;
}

.profile-card {
  padding: 24px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.profile-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-bottom: 12px;
  border-bottom: 1px solid #e5e7eb;
}

.profile-card-head h2 {
  margin: 0;
  font-size: 17px;
  color: #111827;
}

.profile-edit-btn,
.profile-refresh-btn,
.profile-all-link {
  padding: 7px 12px;
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #111827;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
}

.profile-edit-btn:hover,
.profile-refresh-btn:hover,
.profile-all-link:hover {
  border-color: #2563eb;
  color: #2563eb;
}

.profile-identity {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px;
  background: #f8fafc;
  border: 1px solid #e5e7eb;
}

.profile-avatar {
  width: 56px;
  height: 56px;
  background: #2563eb;
  color: #ffffff;
  font-size: 22px;
  font-weight: 700;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  overflow: hidden;
}

.profile-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.profile-identity h3 {
  margin: 6px 0 2px;
  font-size: 17px;
  color: #111827;
}

.profile-identity p {
  margin: 0;
  font-size: 13px;
  color: #6b7280;
}

.profile-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.profile-save-btn {
  margin-top: 4px;
  text-decoration: none;
}

.profile-info-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.profile-info-list > div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 13.5px;
  padding-bottom: 10px;
  border-bottom: 1px dashed #e5e7eb;
}

.profile-info-list span {
  color: #6b7280;
}

.profile-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.profile-stats > div {
  padding: 12px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.profile-stats span {
  font-size: 12px;
  color: #6b7280;
}

.profile-stats strong {
  font-size: 16px;
  color: #111827;
}

.profile-stats strong.is-money {
  color: #dc2626;
}

.profile-order-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.profile-empty {
  padding: 24px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  text-align: center;
  color: #6b7280;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.profile-orders-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.profile-order-item {
  padding: 14px;
  border: 1px solid #e5e7eb;
  background: #f9fafb;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.profile-order-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}

.profile-order-top div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.profile-order-top small {
  font-size: 12px;
  color: #6b7280;
}

.order-pill {
  padding: 4px 8px;
  font-size: 11.5px;
  font-weight: 700;
  border: 1px solid transparent;
}

.order-pill.is-done {
  background: #f0fdf4;
  color: #15803d;
  border-color: #86efac;
}

.order-pill.is-progress {
  background: #eff6ff;
  color: #1d4ed8;
  border-color: #bfdbfe;
}

.order-pill.is-pending {
  background: #fffbeb;
  color: #b45309;
  border-color: #fde68a;
}

.order-pill.is-cancel {
  background: #fef2f2;
  color: #b91c1c;
  border-color: #fecaca;
}

.profile-order-products {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 0;
  border-top: 1px solid #e5e7eb;
  border-bottom: 1px solid #e5e7eb;
}

.profile-order-product {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
  color: #374151;
}

.profile-order-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: #6b7280;
}

.order-total {
  font-size: 15px;
  color: #dc2626;
}

@media (max-width: 900px) {
  .profile-grid {
    grid-template-columns: 1fr;
  }
}
</style>
