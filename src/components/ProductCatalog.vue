<script setup>
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { formatVnd } from '../services/cartService'
import { useAuthStore } from '../stores/authStore'
import { useShopStore } from '../stores/shopStore'

const authStore = useAuthStore()
const shopStore = useShopStore()
const { products, cartItems, catalogLoading: loading } = storeToRefs(shopStore)

const searchQuery = ref('')
const selectedCategory = ref('Tất cả')
const recentlyAddedId = ref('')
const confirmDeleteId = ref('')
let feedbackTimer = null

const categories = computed(() => {
  const unique = new Set(products.value.map((p) => p.category))
  return ['Tất cả', ...unique]
})

const quantityById = computed(() => {
  const map = new Map()
  for (const item of cartItems.value) {
    map.set(item.productId, item.quantity)
  }
  return map
})

const filteredProducts = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return products.value.filter((product) => {
    const matchCategory =
      selectedCategory.value === 'Tất cả' || product.category === selectedCategory.value
    const matchSearch =
      !q ||
      product.name.toLowerCase().includes(q) ||
      product.description.toLowerCase().includes(q) ||
      product.category.toLowerCase().includes(q)
    return matchCategory && matchSearch
  })
})

const handleAdd = (product) => {
  shopStore.addToCart(authStore.currentUser?.id, product)
  recentlyAddedId.value = product.id
  if (feedbackTimer) clearTimeout(feedbackTimer)
  feedbackTimer = setTimeout(() => {
    recentlyAddedId.value = ''
  }, 1100)
}
</script>

<template>
  <section class="catalog-section" aria-label="Danh sách sản phẩm">
    <div class="catalog-header">
      <div>
        <h2>Cửa hàng sản phẩm</h2>
        <p class="catalog-subtitle">Chọn sản phẩm bạn muốn thêm vào giỏ hàng</p>
      </div>

      <div class="catalog-toolbar">
        <div class="catalog-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Tìm sản phẩm..."
            aria-label="Tìm sản phẩm"
          />
        </div>

        <button type="button" class="create-product-btn" @click="shopStore.openCreateProduct">
          + Thêm sản phẩm
        </button>
      </div>
    </div>

    <div class="category-bar" role="tablist" aria-label="Danh mục sản phẩm">
      <button
        v-for="cat in categories"
        :key="cat"
        type="button"
        class="category-pill"
        :class="{ active: selectedCategory === cat }"
        @click="selectedCategory = cat"
      >
        {{ cat }}
      </button>
    </div>

    <div v-if="loading" class="catalog-empty">
      Đang tải danh sách sản phẩm...
    </div>

    <div v-else-if="filteredProducts.length === 0" class="catalog-empty">
      Không tìm thấy sản phẩm phù hợp với từ khóa "{{ searchQuery }}".
    </div>

    <div v-else class="product-grid">
      <article v-for="product in filteredProducts" :key="product.id" class="product-card">
        <RouterLink :to="`/product/${product.id}`" class="product-media product-media-link">
          <img
            :src="product.imageUrl"
            :alt="product.name"
            class="product-image"
            loading="lazy"
          />
          <div class="product-media-overlay" aria-hidden="true"></div>
          <span class="product-category">{{ product.category }}</span>
          <span v-if="product.badge" class="product-badge">{{ product.badge }}</span>
        </RouterLink>

        <div class="product-body">
          <h3>
            <RouterLink :to="`/product/${product.id}`" class="product-title-link">
              {{ product.name }}
            </RouterLink>
          </h3>
          <p class="product-desc">{{ product.description }}</p>

          <div class="product-meta">
            <div class="price-group">
              <strong class="product-price">{{ formatVnd(product.price) }}</strong>
              <span v-if="product.originalPrice" class="product-old-price">
                {{ formatVnd(product.originalPrice) }}
              </span>
            </div>
            <span class="product-stock">Còn {{ product.stock }}</span>
          </div>

          <button
            type="button"
            class="add-cart-btn"
            :class="{
              'is-added': recentlyAddedId === product.id,
              'in-cart': (quantityById.get(product.id) || 0) > 0,
            }"
            :disabled="(quantityById.get(product.id) || 0) >= product.stock"
            @click="handleAdd(product)"
          >
            <template v-if="recentlyAddedId === product.id">
              <span>Đã thêm vào giỏ ✓</span>
            </template>
            <template v-else-if="(quantityById.get(product.id) || 0) >= product.stock">
              <span>Đã đạt tối đa kho</span>
            </template>
            <template v-else-if="(quantityById.get(product.id) || 0) > 0">
              <span>+ Thêm nữa ({{ quantityById.get(product.id) }} trong giỏ)</span>
            </template>
            <template v-else>
              <span>+ Thêm vào giỏ</span>
            </template>
          </button>

          <div class="product-admin-actions">
            <RouterLink :to="`/product/${product.id}`" class="admin-action-btn view-product-btn">
              Chi tiết
            </RouterLink>
            <button
              type="button"
              class="admin-action-btn edit-product-btn"
              @click="shopStore.openEditProduct(product)"
            >
              Sửa
            </button>

            <template v-if="confirmDeleteId === product.id">
              <button
                type="button"
                class="admin-action-btn confirm-delete-btn"
                @click="
                  shopStore.removeProduct(authStore.currentUser?.id, product);
                  confirmDeleteId = ''
                "
              >
                Xác nhận xóa
              </button>
              <button
                type="button"
                class="admin-action-btn cancel-delete-btn"
                @click="confirmDeleteId = ''"
              >
                Hủy
              </button>
            </template>
            <button
              v-else
              type="button"
              class="admin-action-btn delete-product-btn"
              @click="confirmDeleteId = product.id"
            >
              Xóa
            </button>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.catalog-section {
  padding: 24px;
  border-radius: 0;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 18px;
  text-align: left;
}

.catalog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.catalog-header h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
  color: #111827;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}

.catalog-subtitle {
  margin: 4px 0 0;
  font-size: 13.5px;
  color: #6b7280;
}

.catalog-search {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  max-width: 280px;
}

.catalog-search svg {
  position: absolute;
  left: 12px;
  width: 16px;
  height: 16px;
  color: #9ca3af;
  pointer-events: none;
}

.catalog-search input {
  width: 100%;
  padding: 10px 12px 10px 36px;
  border: 1px solid #d1d5db;
  border-radius: 0;
  background: #f9fafb;
  color: #111827;
  font-size: 13.5px;
  transition: border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
}

.catalog-search input:hover {
  border-color: #2563eb;
  background: #ffffff;
}

.catalog-search input:focus {
  outline: none;
  border-color: #2563eb;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);
}

.category-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f3f4f6;
}

.category-pill {
  padding: 8px 16px;
  border: 1px solid #d1d5db;
  border-radius: 0;
  background: #ffffff;
  color: #374151;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s ease;
}

.category-pill:hover:not(.active) {
  border-color: #111827;
  background: #f9fafb;
  color: #111827;
}

.category-pill.active {
  border-color: #111827;
  background: #111827;
  color: #ffffff;
}

.catalog-empty {
  padding: 32px 16px;
  text-align: center;
  border-radius: 0;
  background: #f9fafb;
  border: 1px dashed #d1d5db;
  color: #6b7280;
  font-size: 14px;
}

.product-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
  gap: 18px;
}

.product-card {
  display: flex;
  flex-direction: column;
  border-radius: 0;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  overflow: hidden;
  transition:
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.24s ease,
    box-shadow 0.24s ease;
}

.product-card:hover {
  transform: translateY(-4px);
  border-color: #111827;
  box-shadow: 0 16px 30px -12px rgba(15, 23, 42, 0.18);
}

.product-media {
  position: relative;
  height: 196px;
  overflow: hidden;
  background: #f3f4f6;
  border-bottom: 1px solid #f3f4f6;
}

.product-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1);
}

.product-card:hover .product-image {
  transform: scale(1.06);
}

.product-media-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    rgba(15, 23, 42, 0.22) 0%,
    transparent 40%
  );
}

.product-category {
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 1;
  padding: 4px 10px;
  border-radius: 0;
  background: rgba(17, 24, 39, 0.85);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.product-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 1;
  padding: 4px 10px;
  border-radius: 0;
  background: #dc2626;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
}

.product-body {
  flex: 1;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.product-body h3 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 700;
  color: #111827;
  line-height: 1.35;
}

.product-desc {
  margin: 0;
  font-size: 13px;
  color: #6b7280;
  line-height: 1.45;
  flex: 1;
}

.product-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-top: 6px;
}

.price-group {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.product-price {
  font-size: 17px;
  font-weight: 800;
  color: #dc2626;
}

.product-old-price {
  font-size: 12.5px;
  color: #9ca3af;
  text-decoration: line-through;
}

.product-stock {
  font-size: 12px;
  font-weight: 600;
  color: #6b7280;
  white-space: nowrap;
}

.add-cart-btn {
  margin-top: 8px;
  width: 100%;
  padding: 11px 12px;
  border: 1px solid #111827;
  border-radius: 0;
  background: #ffffff;
  color: #111827;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  cursor: pointer;
  transition: all 0.2s ease;
}

.add-cart-btn:hover:not(:disabled) {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}

.add-cart-btn.in-cart:not(.is-added) {
  background: #eff6ff;
  border-color: #2563eb;
  color: #1d4ed8;
}

.add-cart-btn.is-added {
  background: #16a34a;
  border-color: #16a34a;
  color: #ffffff;
}

.add-cart-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.catalog-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.create-product-btn {
  padding: 10px 16px;
  border: 1px solid #2563eb;
  border-radius: 0;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.2s ease, transform 0.18s ease;
}

.create-product-btn:hover {
  background: #1d4ed8;
  transform: translateY(-1px);
}

.product-admin-actions {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}

.admin-action-btn {
  flex: 1;
  padding: 7px 10px;
  border: 1px solid #d1d5db;
  background: #f9fafb;
  color: #374151;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s ease;
}

.edit-product-btn:hover {
  border-color: #2563eb;
  background: #eff6ff;
  color: #1d4ed8;
}

.delete-product-btn:hover {
  border-color: #ef4444;
  background: #fef2f2;
  color: #dc2626;
}

.confirm-delete-btn {
  border-color: #dc2626;
  background: #dc2626;
  color: #ffffff;
}

.confirm-delete-btn:hover {
  background: #b91c1c;
}

.cancel-delete-btn:hover {
  background: #e5e7eb;
}

.product-media-link {
  display: block;
}

.product-title-link {
  color: inherit;
  text-decoration: none;
}

.product-title-link:hover {
  color: #2563eb;
}

.view-product-btn {
  text-align: center;
  text-decoration: none;
}

.view-product-btn:hover {
  border-color: #111827;
  background: #ffffff;
  color: #111827;
}
</style>
