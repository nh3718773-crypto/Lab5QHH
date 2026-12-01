<script setup>
import { reactive, watch } from 'vue'

const props = defineProps({
  open: {
    type: Boolean,
    default: false,
  },
  product: {
    type: Object,
    default: null,
  },
  saving: {
    type: Boolean,
    default: false,
  },
  errorMessage: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['close', 'submit'])

const PRESET_IMAGES = [
  '/images/products/prod-1.jpg',
  '/images/products/prod-2.jpg',
  '/images/products/prod-3.jpg',
  '/images/products/prod-4.jpg',
  '/images/products/prod-5.jpg',
  '/images/products/prod-6.jpg',
]

const form = reactive({
  name: '',
  category: 'Phụ kiện',
  price: '',
  originalPrice: '',
  stock: '10',
  badge: '',
  imageUrl: PRESET_IMAGES[0],
  description: '',
})

watch(
  () => [props.open, props.product],
  ([isOpen, item]) => {
    if (!isOpen) return
    if (item) {
      form.name = item.name || ''
      form.category = item.category || 'Phụ kiện'
      form.price = String(item.price ?? '')
      form.originalPrice = item.originalPrice ? String(item.originalPrice) : ''
      form.stock = String(item.stock ?? 0)
      form.badge = item.badge || ''
      form.imageUrl = item.imageUrl || PRESET_IMAGES[0]
      form.description = item.description || ''
    } else {
      form.name = ''
      form.category = 'Phụ kiện'
      form.price = ''
      form.originalPrice = ''
      form.stock = '10'
      form.badge = ''
      form.imageUrl = PRESET_IMAGES[0]
      form.description = ''
    }
  },
  { immediate: true },
)

const handleSubmit = () => {
  emit('submit', {
    name: form.name.trim(),
    category: form.category.trim(),
    price: Number(form.price),
    originalPrice: form.originalPrice ? Number(form.originalPrice) : 0,
    stock: Number(form.stock),
    badge: form.badge.trim(),
    imageUrl: form.imageUrl.trim() || PRESET_IMAGES[0],
    description: form.description.trim(),
  })
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="open"
        class="social-modal-backdrop"
        role="dialog"
        aria-modal="true"
        :aria-label="product ? 'Sửa sản phẩm' : 'Thêm sản phẩm mới'"
        @click.self="!saving && emit('close')"
        @keydown.esc="!saving && emit('close')"
      >
        <div class="product-modal">
          <button
            type="button"
            class="social-modal-close"
            aria-label="Đóng"
            :disabled="saving"
            @click="emit('close')"
          >
            ✕
          </button>

          <div class="product-modal-header">
            <h3>{{ product ? 'Cập nhật sản phẩm' : 'Thêm sản phẩm mới' }}</h3>
            <p>{{ product ? 'Chỉnh sửa thông tin sản phẩm bên dưới' : 'Nhập thông tin sản phẩm muốn thêm vào cửa hàng' }}</p>
          </div>

          <div v-if="errorMessage" class="alert alert-error">
            {{ errorMessage }}
          </div>

          <form class="product-modal-form" @submit.prevent="handleSubmit">
            <div class="field">
              <label for="prod-name">Tên sản phẩm *</label>
              <input
                id="prod-name"
                v-model="form.name"
                type="text"
                placeholder="Ví dụ: Bàn phím cơ Keychron K2"
                required
              />
            </div>

            <div class="product-form-row">
              <div class="field">
                <label for="prod-category">Danh mục *</label>
                <input
                  id="prod-category"
                  v-model="form.category"
                  type="text"
                  list="prod-category-list"
                  placeholder="Phụ kiện / Thiết bị..."
                  required
                />
                <datalist id="prod-category-list">
                  <option value="Phụ kiện" />
                  <option value="Thiết bị" />
                  <option value="Khóa học" />
                </datalist>
              </div>

              <div class="field">
                <label for="prod-badge">Nhãn nổi bật</label>
                <input
                  id="prod-badge"
                  v-model="form.badge"
                  type="text"
                  placeholder="Mới / Bán chạy / -20%"
                />
              </div>
            </div>

            <div class="product-form-row three-cols">
              <div class="field">
                <label for="prod-price">Giá bán (₫) *</label>
                <input
                  id="prod-price"
                  v-model="form.price"
                  type="number"
                  min="1000"
                  step="1000"
                  placeholder="590000"
                  required
                />
              </div>

              <div class="field">
                <label for="prod-old-price">Giá gốc (₫)</label>
                <input
                  id="prod-old-price"
                  v-model="form.originalPrice"
                  type="number"
                  min="0"
                  step="1000"
                  placeholder="790000"
                />
              </div>

              <div class="field">
                <label for="prod-stock">Kho *</label>
                <input
                  id="prod-stock"
                  v-model="form.stock"
                  type="number"
                  min="0"
                  step="1"
                  required
                />
              </div>
            </div>

            <div class="field">
              <label for="prod-image">Ảnh sản phẩm (chọn nhanh hoặc nhập URL)</label>
              <div class="preset-image-row">
                <button
                  v-for="(img, idx) in PRESET_IMAGES"
                  :key="img"
                  type="button"
                  class="preset-thumb"
                  :class="{ active: form.imageUrl === img }"
                  :title="`Ảnh mẫu ${idx + 1}`"
                  @click="form.imageUrl = img"
                >
                  <img :src="img" :alt="`Mẫu ${idx + 1}`" />
                </button>
              </div>
              <input
                id="prod-image"
                v-model="form.imageUrl"
                type="text"
                placeholder="/images/products/prod-1.jpg"
              />
            </div>

            <div class="field">
              <label for="prod-desc">Mô tả ngắn</label>
              <textarea
                id="prod-desc"
                v-model="form.description"
                rows="2"
                placeholder="Mô tả tính năng nổi bật của sản phẩm..."
              ></textarea>
            </div>

            <div class="product-modal-actions">
              <button type="button" class="cancel-btn" :disabled="saving" @click="emit('close')">
                Hủy
              </button>
              <button type="submit" class="submit-btn" :disabled="saving">
                <span>{{ saving ? 'Đang lưu...' : product ? 'Lưu thay đổi' : 'Thêm sản phẩm' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.product-modal {
  position: relative;
  width: 100%;
  max-width: 520px;
  max-height: 92vh;
  overflow-y: auto;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  padding: 24px;
  box-shadow: 0 24px 48px -12px rgba(2, 6, 23, 0.45);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.product-modal-header h3 {
  margin: 0;
  font-size: 19px;
  font-weight: 800;
  color: #111827;
}

.product-modal-header p {
  margin: 4px 0 0;
  font-size: 13px;
  color: #6b7280;
}

.product-modal-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.product-modal-form input,
.product-modal-form textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #d1d5db;
  background: #f9fafb;
  color: #111827;
  font-size: 13.5px;
  font-family: inherit;
}

.product-modal-form input:focus,
.product-modal-form textarea:focus {
  outline: none;
  border-color: #2563eb;
  background: #ffffff;
}

.product-form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.product-form-row.three-cols {
  grid-template-columns: 1fr 1fr 0.7fr;
}

.preset-image-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.preset-thumb {
  width: 44px;
  height: 44px;
  padding: 2px;
  border: 2px solid #e5e7eb;
  background: #ffffff;
  cursor: pointer;
}

.preset-thumb.active {
  border-color: #2563eb;
}

.preset-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.product-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 6px;
}

.cancel-btn {
  padding: 11px 16px;
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #374151;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.cancel-btn:hover:not(:disabled) {
  background: #f3f4f6;
}
</style>

