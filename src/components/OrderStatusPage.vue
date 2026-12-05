<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import {
  formatVnd,
  getNextOrderStatus,
  ORDER_FLOW_STEPS,
  ORDER_STATUS_OPTIONS,
} from '../services/cartService'
import { useAuthStore } from '../stores/authStore'
import { useShopStore } from '../stores/shopStore'

const props = defineProps({
  defaultScope: {
    type: String,
    default: 'all',
  },
})

const router = useRouter()
const authStore = useAuthStore()
const shopStore = useShopStore()
const {
  orders: userOrders,
  allOrders,
  ordersLoading: loading,
} = storeToRefs(shopStore)

const scope = ref(props.defaultScope === 'mine' ? 'mine' : 'all') // 'mine' | 'all'
const statusFilter = ref('Tất cả')
const searchQuery = ref('')
const savingOrderId = ref('')
const feedbackMessage = ref('')
const errorMessage = ref('')

const drafts = reactive({})

const sourceOrders = computed(() =>
  scope.value === 'all' ? allOrders.value : userOrders.value,
)

const ensureDraft = (order) => {
  if (!drafts[order.id]) {
    drafts[order.id] = {
      status: order.status || 'Chờ xác nhận',
      paymentStatus: order.paymentStatus || 'unpaid',
      statusNote: order.statusNote || '',
    }
  }
  return drafts[order.id]
}

watch(
  sourceOrders,
  (list) => {
    for (const order of list) {
      drafts[order.id] = {
        status: order.status || 'Chờ xác nhận',
        paymentStatus: order.paymentStatus || 'unpaid',
        statusNote: order.statusNote || '',
      }
    }
  },
  { immediate: true, deep: true },
)

const statusCounts = computed(() => {
  const counts = { 'Tất cả': sourceOrders.value.length }
  for (const status of ORDER_STATUS_OPTIONS) {
    counts[status] = 0
  }
  for (const order of sourceOrders.value) {
    const key = order.status || 'Chờ xác nhận'
    counts[key] = (counts[key] || 0) + 1
  }
  return counts
})

const summaryStats = computed(() => {
  const list = sourceOrders.value
  const pending = list.filter((o) =>
    ['Chờ xác nhận', 'Chờ thanh toán QR', 'Đã xác nhận', 'Đã thanh toán', 'Đang chuẩn bị hàng'].includes(
      o.status || 'Chờ xác nhận',
    ),
  ).length
  const shipping = list.filter((o) => o.status === 'Đang giao hàng').length
  const completed = list.filter((o) => o.status === 'Hoàn thành').length
  return {
    total: list.length,
    pending,
    shipping,
    completed,
  }
})

const filteredOrders = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return sourceOrders.value.filter((order) => {
    const currentStatus = order.status || 'Chờ xác nhận'
    const matchStatus =
      statusFilter.value === 'Tất cả' || currentStatus === statusFilter.value
    const matchQuery =
      !q ||
      String(order.id).toLowerCase().includes(q) ||
      String(order.paymentCode || '').toLowerCase().includes(q) ||
      String(order.userId || '').toLowerCase().includes(q) ||
      (order.items || []).some((item) => item.name?.toLowerCase().includes(q))
    return matchStatus && matchQuery
  })
})

const getStepIndex = (status) => {
  if (status === 'Chờ thanh toán QR') return 0
  if (status === 'Đã thanh toán') return 1
  return ORDER_FLOW_STEPS.indexOf(status || 'Chờ xác nhận')
}

const getStatusBadgeClass = (status) => {
  if (status === 'Hoàn thành' || status === 'Đã thanh toán') return 'badge-success'
  if (status === 'Đang giao hàng' || status === 'Đang chuẩn bị hàng' || status === 'Đã xác nhận') {
    return 'badge-info'
  }
  if (status === 'Đã hủy') return 'badge-danger'
  return 'badge-warning'
}

const getPaymentStatusLabel = (paymentStatus) => {
  if (paymentStatus === 'paid') return 'Đã thanh toán'
  if (paymentStatus === 'pending') return 'Chờ thanh toán'
  return 'Chưa thanh toán'
}

const formatDate = (iso) => {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('vi-VN')
  } catch {
    return iso
  }
}

const applyStatusUpdate = async (order, overridePayload = null) => {
  if (savingOrderId.value) return
  feedbackMessage.value = ''
  errorMessage.value = ''

  const draft = ensureDraft(order)
  const payload = overridePayload || {
    status: draft.status,
    paymentStatus: draft.paymentStatus,
    statusNote: draft.statusNote,
  }

  savingOrderId.value = order.id
  try {
    const updated = await shopStore.changeOrderStatus(order.id, payload)
    drafts[order.id] = {
      status: updated.status,
      paymentStatus: updated.paymentStatus || 'unpaid',
      statusNote: updated.statusNote || '',
    }
    feedbackMessage.value = `Đã cập nhật đơn #${updated.id} sang trạng thái "${updated.status}".`
  } catch (err) {
    errorMessage.value = err?.message || 'Không thể cập nhật trạng thái đơn hàng.'
  } finally {
    savingOrderId.value = ''
  }
}

const advanceOrder = (order) => {
  const nextStatus = getNextOrderStatus(order.status || 'Chờ xác nhận')
  if (!nextStatus) return
  const draft = ensureDraft(order)
  applyStatusUpdate(order, {
    status: nextStatus,
    paymentStatus: nextStatus === 'Đã thanh toán' ? 'paid' : draft.paymentStatus,
    statusNote: draft.statusNote,
  })
}

const cancelOrder = (order) => {
  const draft = ensureDraft(order)
  applyStatusUpdate(order, {
    status: 'Đã hủy',
    paymentStatus: draft.paymentStatus,
    statusNote: draft.statusNote || 'Đơn hàng đã được hủy',
  })
}
</script>

<template>
  <section class="order-page" aria-label="Trang cập nhật trạng thái đơn hàng">
    <div class="order-page-header">
      <div>
        <span class="order-kicker">QUẢN LÝ ĐƠN HÀNG</span>
        <h1>Cập nhật trạng thái đơn hàng</h1>
        <p class="order-page-subtitle">
          Theo dõi tiến trình xử lý, thanh toán và chuyển trạng thái từng đơn hàng.
        </p>
      </div>

      <div class="order-header-actions">
        <button
          type="button"
          class="order-btn-outline"
          @click="shopStore.refreshOrders(authStore.currentUser?.id)"
        >
          Làm mới
        </button>
        <button type="button" class="order-btn-dark" @click="router.push('/')">
          ← Quay lại cửa hàng
        </button>
      </div>
    </div>

    <div class="order-summary-grid">
      <article class="order-stat-box">
        <span>Tổng đơn hàng</span>
        <strong>{{ summaryStats.total }}</strong>
      </article>
      <article class="order-stat-box">
        <span>Đang xử lý / Chờ</span>
        <strong class="is-amber">{{ summaryStats.pending }}</strong>
      </article>
      <article class="order-stat-box">
        <span>Đang giao hàng</span>
        <strong class="is-blue">{{ summaryStats.shipping }}</strong>
      </article>
      <article class="order-stat-box">
        <span>Hoàn thành</span>
        <strong class="is-green">{{ summaryStats.completed }}</strong>
      </article>
    </div>

    <Transition name="alert-pop">
      <div v-if="feedbackMessage" class="alert alert-success">
        {{ feedbackMessage }}
      </div>
    </Transition>

    <Transition name="alert-pop">
      <div v-if="errorMessage" class="alert alert-error">
        {{ errorMessage }}
      </div>
    </Transition>

    <div class="order-controls-bar">
      <div class="scope-tabs" role="tablist" aria-label="Phạm vi đơn hàng">
        <button
          type="button"
          class="scope-tab"
          :class="{ active: scope === 'mine' }"
          @click="
            scope = 'mine';
            statusFilter = 'Tất cả'
          "
        >
          Đơn của tôi ({{ userOrders.length }})
        </button>
        <button
          type="button"
          class="scope-tab"
          :class="{ active: scope === 'all' }"
          @click="
            scope = 'all';
            statusFilter = 'Tất cả'
          "
        >
          Tất cả đơn hàng ({{ allOrders.length }})
        </button>
      </div>

      <div class="order-search-wrap">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Tìm theo mã đơn, mã CK, tên sản phẩm..."
          aria-label="Tìm kiếm đơn hàng"
        />
      </div>
    </div>

    <div class="status-filter-row" role="tablist" aria-label="Lọc theo trạng thái">
      <button
        v-for="tab in ['Tất cả', ...ORDER_STATUS_OPTIONS]"
        :key="tab"
        type="button"
        class="status-filter-btn"
        :class="{ active: statusFilter === tab }"
        @click="statusFilter = tab"
      >
        <span>{{ tab }}</span>
        <span class="filter-count">{{ statusCounts[tab] || 0 }}</span>
      </button>
    </div>

    <div v-if="loading" class="order-empty-state">
      Đang tải danh sách đơn hàng...
    </div>

    <div v-else-if="filteredOrders.length === 0" class="order-empty-state">
      <h3>Không có đơn hàng nào phù hợp</h3>
      <p>Hãy thử đổi bộ lọc trạng thái hoặc quay lại cửa hàng để tạo đơn hàng mới.</p>
      <button type="button" class="order-btn-primary" @click="router.push('/')">
        Mua sắm ngay
      </button>
    </div>

    <div v-else class="orders-management-list">
      <article v-for="order in filteredOrders" :key="order.id" class="order-manage-card">
        <div class="order-card-header">
          <div class="order-id-block">
            <div class="order-id-row">
              <strong>Đơn hàng #{{ order.id }}</strong>
              <span class="status-pill" :class="getStatusBadgeClass(order.status || 'Chờ xác nhận')">
                {{ order.status || 'Chờ xác nhận' }}
              </span>
              <span
                class="payment-pill"
                :class="order.paymentStatus === 'paid' ? 'is-paid' : 'is-unpaid'"
              >
                {{ getPaymentStatusLabel(order.paymentStatus) }}
              </span>
            </div>
            <div class="order-meta-line">
              <span>Đặt lúc: {{ formatDate(order.createdAt) }}</span>
              <span>•</span>
              <span>
                Phương thức:
                {{ order.paymentMethod === 'sepay_qr' ? 'Chuyển khoản SePay QR' : 'Thanh toán khi nhận hàng (COD)' }}
              </span>
              <template v-if="order.paymentCode">
                <span>•</span>
                <span>Mã CK: <strong>{{ order.paymentCode }}</strong></span>
              </template>
              <template v-if="scope === 'all'">
                <span>•</span>
                <span>User ID: {{ order.userId }}</span>
              </template>
            </div>
          </div>

          <div class="order-total-block">
            <span>Tổng thanh toán</span>
            <strong>{{ formatVnd(order.total) }}</strong>
          </div>
        </div>

        <div v-if="order.status === 'Đã hủy'" class="order-cancelled-bar">
          Đơn hàng này đã bị hủy{{ order.statusNote ? ` — Lý do: ${order.statusNote}` : '' }}.
        </div>

        <div v-else class="order-flow-track" aria-label="Tiến độ đơn hàng">
          <div
            v-for="(stepLabel, idx) in ORDER_FLOW_STEPS"
            :key="stepLabel"
            class="flow-step"
            :class="{
              done: getStepIndex(order.status) > idx || order.status === 'Hoàn thành',
              current: getStepIndex(order.status) === idx && order.status !== 'Hoàn thành',
            }"
          >
            <span class="flow-dot">{{ idx + 1 }}</span>
            <span class="flow-name">{{ stepLabel }}</span>
          </div>
        </div>

        <div class="order-items-table">
          <div v-for="item in order.items || []" :key="item.productId" class="order-item-row">
            <span class="item-name">{{ item.name }}</span>
            <span class="item-qty">× {{ item.quantity }}</span>
            <span class="item-price">{{ formatVnd(item.lineTotal) }}</span>
          </div>
          <div v-if="order.note" class="order-customer-note">
            Ghi chú khách hàng: <strong>{{ order.note }}</strong>
          </div>
        </div>

        <div class="order-update-panel">
          <div class="update-fields-grid">
            <div class="update-field">
              <label :for="`status-${order.id}`">Trạng thái xử lý</label>
              <select
                :id="`status-${order.id}`"
                v-model="ensureDraft(order).status"
                :disabled="savingOrderId === order.id"
              >
                <option v-for="opt in ORDER_STATUS_OPTIONS" :key="opt" :value="opt">
                  {{ opt }}
                </option>
              </select>
            </div>

            <div class="update-field">
              <label :for="`pay-${order.id}`">Trạng thái thanh toán</label>
              <select
                :id="`pay-${order.id}`"
                v-model="ensureDraft(order).paymentStatus"
                :disabled="savingOrderId === order.id"
              >
                <option value="unpaid">Chưa thanh toán</option>
                <option value="pending">Chờ thanh toán</option>
                <option value="paid">Đã thanh toán</option>
              </select>
            </div>

            <div class="update-field update-field-note">
              <label :for="`note-${order.id}`">Ghi chú cập nhật</label>
              <input
                :id="`note-${order.id}`"
                v-model="ensureDraft(order).statusNote"
                type="text"
                placeholder="Ví dụ: Đã giao cho đơn vị vận chuyển..."
                :disabled="savingOrderId === order.id"
              />
            </div>
          </div>

          <div class="update-actions">
            <button
              v-if="order.status !== 'Hoàn thành' && order.status !== 'Đã hủy'"
              type="button"
              class="order-btn-danger update-btn-cancel"
              :disabled="savingOrderId === order.id"
              @click="cancelOrder(order)"
            >
              Hủy đơn
            </button>

            <div class="update-actions-right">
              <button
                v-if="order.status !== 'Đã hủy' && getNextOrderStatus(order.status || 'Chờ xác nhận')"
                type="button"
                class="order-btn-next"
                :disabled="savingOrderId === order.id"
                @click="advanceOrder(order)"
              >
                → {{ getNextOrderStatus(order.status || 'Chờ xác nhận') }}
              </button>

              <button
                type="button"
                class="order-btn-primary"
                :disabled="savingOrderId === order.id"
                @click="applyStatusUpdate(order)"
              >
                {{ savingOrderId === order.id ? 'Đang lưu...' : 'Cập nhật' }}
              </button>
            </div>
          </div>
        </div>

        <div v-if="order.statusHistory?.length" class="order-history-box">
          <span class="history-title">Lịch sử cập nhật gần nhất:</span>
          <ul class="history-list">
            <li v-for="(entry, idx) in order.statusHistory.slice(0, 3)" :key="idx">
              <strong>{{ entry.status }}</strong>
              <span v-if="entry.note">— {{ entry.note }}</span>
              <small>({{ formatDate(entry.changedAt) }})</small>
            </li>
          </ul>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.order-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
  text-align: left;
}

.order-page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 22px 24px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
}

.order-kicker {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #2563eb;
  margin-bottom: 4px;
}

.order-page-header h1 {
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  color: #111827;
}

.order-page-subtitle {
  margin: 4px 0 0;
  font-size: 13.5px;
  color: #6b7280;
}

.order-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.order-btn-outline,
.order-btn-dark,
.order-btn-primary,
.order-btn-next,
.order-btn-danger {
  padding: 9px 14px;
  border-radius: 0;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;
}

.order-btn-outline {
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #374151;
}

.order-btn-outline:hover {
  border-color: #111827;
  color: #111827;
}

.order-btn-dark {
  border: 1px solid #111827;
  background: #111827;
  color: #ffffff;
}

.order-btn-dark:hover {
  background: #2563eb;
  border-color: #2563eb;
}

.order-btn-primary {
  border: 1px solid #2563eb;
  background: #2563eb;
  color: #ffffff;
}

.order-btn-primary:hover:not(:disabled) {
  background: #1d4ed8;
  border-color: #1d4ed8;
}

.order-btn-next {
  border: 1px solid #16a34a;
  background: #f0fdf4;
  color: #15803d;
}

.order-btn-next:hover:not(:disabled) {
  background: #16a34a;
  color: #ffffff;
}

.order-btn-danger {
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #b91c1c;
}

.order-btn-danger:hover:not(:disabled) {
  background: #dc2626;
  border-color: #dc2626;
  color: #ffffff;
}

.order-btn-primary:disabled,
.order-btn-next:disabled,
.order-btn-danger:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.order-summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 14px;
}

.order-stat-box {
  padding: 16px 18px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.order-stat-box span {
  font-size: 12px;
  font-weight: 700;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.order-stat-box strong {
  font-size: 24px;
  color: #111827;
}

.order-stat-box strong.is-amber {
  color: #d97706;
}

.order-stat-box strong.is-blue {
  color: #2563eb;
}

.order-stat-box strong.is-green {
  color: #16a34a;
}

.order-controls-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 14px 16px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
}

.scope-tabs {
  display: inline-flex;
  border: 1px solid #d1d5db;
  background: #f9fafb;
}

.scope-tab {
  padding: 8px 14px;
  border: none;
  background: transparent;
  color: #4b5563;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.scope-tab.active {
  background: #111827;
  color: #ffffff;
}

.order-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  max-width: 340px;
}

.order-search-wrap svg {
  position: absolute;
  left: 11px;
  width: 16px;
  height: 16px;
  color: #9ca3af;
  pointer-events: none;
}

.order-search-wrap input {
  width: 100%;
  padding: 9px 12px 9px 34px;
  border: 1px solid #d1d5db;
  background: #f9fafb;
  font-size: 13px;
  color: #111827;
}

.order-search-wrap input:focus {
  outline: none;
  border-color: #2563eb;
  background: #ffffff;
}

.status-filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.status-filter-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #374151;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.status-filter-btn:hover:not(.active) {
  border-color: #111827;
  color: #111827;
}

.status-filter-btn.active {
  border-color: #2563eb;
  background: #2563eb;
  color: #ffffff;
}

.filter-count {
  padding: 1px 6px;
  background: rgba(15, 23, 42, 0.08);
  font-size: 11px;
  font-weight: 700;
}

.status-filter-btn.active .filter-count {
  background: rgba(255, 255, 255, 0.22);
}

.order-empty-state {
  padding: 36px 20px;
  text-align: center;
  background: #ffffff;
  border: 1px dashed #d1d5db;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.order-empty-state h3 {
  margin: 0;
  font-size: 17px;
  color: #111827;
}

.order-empty-state p {
  margin: 0;
  font-size: 13.5px;
  color: #6b7280;
}

.orders-management-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.order-manage-card {
  padding: 20px;
  background: #ffffff;
  border: 1px solid #d1d5db;
  display: flex;
  flex-direction: column;
  gap: 16px;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.order-manage-card:hover {
  border-color: #2563eb;
  box-shadow: 0 12px 26px -14px rgba(15, 23, 42, 0.2);
}

.order-card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.order-id-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.order-id-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.order-id-row strong {
  font-size: 16px;
  color: #111827;
}

.status-pill,
.payment-pill {
  padding: 3px 9px;
  font-size: 11.5px;
  font-weight: 700;
  border: 1px solid transparent;
}

.badge-success {
  background: #dcfce7;
  border-color: #86efac;
  color: #15803d;
}

.badge-info {
  background: #eff6ff;
  border-color: #93c5fd;
  color: #1d4ed8;
}

.badge-warning {
  background: #fef3c7;
  border-color: #fcd34d;
  color: #b45309;
}

.badge-danger {
  background: #fee2e2;
  border-color: #fca5a5;
  color: #b91c1c;
}

.payment-pill.is-paid {
  background: #f0fdf4;
  border-color: #bbf7d0;
  color: #166534;
}

.payment-pill.is-unpaid {
  background: #f3f4f6;
  border-color: #d1d5db;
  color: #4b5563;
}

.order-meta-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12.5px;
  color: #6b7280;
}

.order-total-block {
  text-align: right;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.order-total-block span {
  font-size: 12px;
  color: #6b7280;
}

.order-total-block strong {
  font-size: 18px;
  color: #dc2626;
}

.order-cancelled-bar {
  padding: 10px 12px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  font-size: 13px;
  font-weight: 600;
}

.order-flow-track {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
  padding: 12px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
}

.flow-step {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #6b7280;
  font-weight: 600;
}

.flow-dot {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #e5e7eb;
  color: #4b5563;
  font-size: 11px;
  font-weight: 700;
}

.flow-step.current .flow-dot {
  background: #2563eb;
  color: #ffffff;
}

.flow-step.current .flow-name {
  color: #2563eb;
}

.flow-step.done .flow-dot {
  background: #16a34a;
  color: #ffffff;
}

.flow-step.done .flow-name {
  color: #15803d;
}

.order-items-table {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
}

.order-item-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 13.5px;
  color: #111827;
}

.item-name {
  flex: 1;
  font-weight: 600;
}

.item-qty {
  color: #6b7280;
}

.item-price {
  font-weight: 700;
  color: #111827;
}

.order-customer-note {
  margin-top: 4px;
  padding-top: 6px;
  border-top: 1px dashed #d1d5db;
  font-size: 12.5px;
  color: #4b5563;
}

.order-update-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
}

.update-fields-grid {
  display: grid;
  grid-template-columns: 1fr 1fr 1.4fr;
  gap: 12px;
  align-items: end;
}

.update-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.update-field label {
  font-size: 12px;
  font-weight: 700;
  color: #1e3a8a;
}

.update-field select,
.update-field input {
  width: 100%;
  height: 38px;
  padding: 0 10px;
  border: 1px solid #93c5fd;
  background: #ffffff;
  color: #111827;
  font-size: 13px;
}

.update-field select:focus,
.update-field input:focus {
  outline: none;
  border-color: #2563eb;
}

.update-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 12px;
  border-top: 1px solid #dbeafe;
}

.update-actions-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-left: auto;
}

.order-history-box {
  padding: 10px 12px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  font-size: 12.5px;
  color: #4b5563;
}

.history-title {
  display: block;
  font-weight: 700;
  color: #111827;
  margin-bottom: 4px;
}

.history-list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.history-list small {
  margin-left: 6px;
  color: #6b7280;
}

@media (max-width: 720px) {
  .order-flow-track,
  .update-fields-grid {
    grid-template-columns: 1fr;
  }
}
</style>
