<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import CartDrawer from '../components/CartDrawer.vue'
import StoreHeader from '../components/StoreHeader.vue'
import { formatVnd } from '../services/cartService'
import { useAuthStore } from '../stores/authStore'
import { useShopStore } from '../stores/shopStore'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const shopStore = useShopStore()

const { currentUser } = storeToRefs(authStore)
const { products, cartItems, catalogLoading } = storeToRefs(shopStore)

const quantity = ref(1)
const addedNotice = ref('')

const product = computed(() =>
  products.value.find((item) => String(item.id) === String(route.params.id)) || null,
)

/**
 * Lọc tối đa 4 sản phẩm liên quan cùng danh mục và loại trừ sản phẩm đang xem.
 */
const relatedProducts = computed(() => {
  if (!product.value) return []
  return products.value
    .filter(
      (item) =>
        item.category === product.value.category &&
        String(item.id) !== String(product.value.id),
    )
    .slice(0, 4)
})

const inCartQty = computed(() => {
  if (!product.value) return 0
  const matched = cartItems.value.find((item) => item.productId === product.value.id)
  return matched ? matched.quantity : 0
})

watch(
  () => route.params.id,
  () => {
    quantity.value = 1
    addedNotice.value = ''
  },
)

onMounted(() => {
  if (products.value.length === 0) {
    shopStore.loadShopData(currentUser.value?.id || '')
  }
})

/**
 * Giảm số lượng chọn mua (giữ tối thiểu bằng 1).
 */
const decreaseQty = () => {
  quantity.value = Math.max(1, quantity.value - 1)
}

/**
 * Tăng số lượng chọn mua (tối đa bằng số lượng tồn kho).
 */
const increaseQty = () => {
  const maxStock = product.value ? Math.max(1, Number(product.value.stock) || 1) : 1
  quantity.value = Math.min(maxStock, quantity.value + 1)
}

/**
 * Thêm sản phẩm hiện tại (theo số lượng đã chọn) vào giỏ hàng Pinia.
 */
const handleAddToCart = async () => {
  if (!product.value) return
  await shopStore.addToCart(currentUser.value?.id, product.value, quantity.value)
  addedNotice.value = `Đã thêm ${quantity.value} × ${product.value.name} vào giỏ hàng!`
}

/**
 * Thêm nhanh sản phẩm liên quan vào giỏ hàng.
 */
const handleQuickAddRelated = async (item) => {
  await shopStore.addToCart(currentUser.value?.id, item, 1)
  addedNotice.value = `Đã thêm ${item.name} vào giỏ hàng!`
}

/**
 * Thêm vào giỏ hàng và chuyển ngay tới trang Checkout.
 */
const handleBuyNow = async () => {
  if (!product.value) return
  await shopStore.addToCart(currentUser.value?.id, product.value, quantity.value)
  router.push('/checkout')
}
</script>

<template>
  <section class="home-shell">
    <StoreHeader />

    <div class="home-main">
      <div class="detail-breadcrumb">
        <RouterLink to="/">Cửa hàng</RouterLink>
        <span>/</span>
        <span>{{ product?.category || 'Chi tiết sản phẩm' }}</span>
        <span v-if="product">/</span>
        <strong v-if="product">{{ product.name }}</strong>
      </div>

      <Transition name="alert-pop">
        <div v-if="addedNotice" class="alert alert-success">{{ addedNotice }}</div>
      </Transition>

      <div v-if="catalogLoading" class="detail-card">
        <p class="detail-state">Đang tải thông tin chi tiết sản phẩm...</p>
      </div>

      <div v-else-if="!product" class="detail-card detail-missing">
        <h2>Không tìm thấy sản phẩm</h2>
        <p>Sản phẩm bạn đang tìm không tồn tại hoặc đã bị xóa.</p>
        <RouterLink to="/" class="submit-btn detail-back-link">
          ← Quay lại cửa hàng
        </RouterLink>
      </div>

      <template v-else>
        <article class="detail-card detail-main-grid">
          <div class="detail-media">
            <img :src="product.imageUrl" :alt="product.name" class="detail-image" />
            <span class="detail-cat-badge">{{ product.category }}</span>
            <span v-if="product.badge" class="detail-tag-badge">{{ product.badge }}</span>
          </div>

          <div class="detail-info">
            <div v-if="product.brand" class="detail-brand">
              Thương hiệu: <strong>{{ product.brand }}</strong>
            </div>

            <h1>{{ product.name }}</h1>

            <div class="detail-rating-row">
              <span v-if="product.rating" class="detail-rating">
                ★ {{ product.rating }} ({{ product.reviewCount || 0 }} đánh giá)
              </span>
              <span class="detail-stock" :class="{ 'is-empty': product.stock <= 0 }">
                {{ product.stock > 0 ? `Còn ${product.stock} sản phẩm` : 'Tạm hết hàng' }}
              </span>
            </div>

            <div class="detail-price-box">
              <strong class="detail-price">{{ formatVnd(product.price) }}</strong>
              <span v-if="product.originalPrice" class="detail-old-price">
                {{ formatVnd(product.originalPrice) }}
              </span>
              <span v-if="product.discountPercent" class="detail-discount-pill">
                -{{ product.discountPercent }}%
              </span>
            </div>

            <p class="detail-desc">{{ product.description }}</p>

            <div v-if="Array.isArray(product.specs) && product.specs.length > 0" class="detail-specs">
              <strong>Thông số nổi bật</strong>
              <div class="detail-specs-grid">
                <span v-for="spec in product.specs" :key="spec" class="spec-chip">{{ spec }}</span>
              </div>
            </div>

            <div class="detail-purchase-row">
              <div class="detail-qty-stepper">
                <button
                  type="button"
                  class="detail-qty-btn"
                  :disabled="quantity <= 1"
                  aria-label="Giảm số lượng"
                  @click="decreaseQty"
                >
                  −
                </button>
                <span class="detail-qty-val">{{ quantity }}</span>
                <button
                  type="button"
                  class="detail-qty-btn"
                  :disabled="quantity >= product.stock"
                  aria-label="Tăng số lượng"
                  @click="increaseQty"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                class="detail-add-btn"
                :disabled="product.stock <= 0 || inCartQty >= product.stock"
                @click="handleAddToCart"
              >
                {{
                  inCartQty >= product.stock
                    ? 'Đã đạt tối đa tồn kho trong giỏ'
                    : `+ Thêm vào giỏ${inCartQty > 0 ? ` (đã có ${inCartQty})` : ''}`
                }}
              </button>

              <button
                type="button"
                class="detail-buy-btn"
                :disabled="product.stock <= 0"
                @click="handleBuyNow"
              >
                Mua ngay →
              </button>
            </div>
          </div>
        </article>

        <section class="related-section" aria-label="Sản phẩm liên quan">
          <div class="related-head">
            <div>
              <span class="related-kicker">GỢI Ý CÙNG DANH MỤC</span>
              <h2>Sản phẩm liên quan ({{ relatedProducts.length }})</h2>
            </div>
            <RouterLink to="/" class="related-all-link">Xem tất cả sản phẩm →</RouterLink>
          </div>

          <div v-if="relatedProducts.length === 0" class="related-empty">
            Hiện chưa có sản phẩm khác trong danh mục <strong>{{ product.category }}</strong>.
          </div>

          <div v-else class="related-grid">
            <article v-for="item in relatedProducts" :key="item.id" class="related-card">
              <RouterLink :to="`/product/${item.id}`" class="related-media-link">
                <img :src="item.imageUrl" :alt="item.name" class="related-img" loading="lazy" />
                <span class="related-cat">{{ item.category }}</span>
              </RouterLink>

              <div class="related-body">
                <RouterLink :to="`/product/${item.id}`" class="related-title-link">
                  <h3>{{ item.name }}</h3>
                </RouterLink>
                <p class="related-desc">{{ item.description }}</p>

                <div class="related-price-row">
                  <strong>{{ formatVnd(item.price) }}</strong>
                  <span v-if="item.originalPrice" class="related-old">{{ formatVnd(item.originalPrice) }}</span>
                </div>

                <div class="related-actions">
                  <button
                    type="button"
                    class="related-add-btn"
                    :disabled="item.stock <= 0"
                    @click="handleQuickAddRelated(item)"
                  >
                    + Thêm giỏ
                  </button>
                  <RouterLink :to="`/product/${item.id}`" class="related-detail-btn">
                    Chi tiết
                  </RouterLink>
                </div>
              </div>
            </article>
          </div>
        </section>
      </template>
    </div>

    <CartDrawer />
  </section>
</template>

<style scoped>
.detail-breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 18px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  font-size: 13px;
  color: #6b7280;
}

.detail-breadcrumb a {
  color: #2563eb;
  font-weight: 600;
  text-decoration: none;
}

.detail-card {
  padding: 24px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  text-align: left;
}

.detail-main-grid {
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  gap: 28px;
  align-items: start;
}

.detail-media {
  position: relative;
  aspect-ratio: 4 / 3;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  overflow: hidden;
}

.detail-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.detail-cat-badge {
  position: absolute;
  left: 12px;
  top: 12px;
  padding: 5px 10px;
  background: #ffffff;
  border: 1px solid #d1d5db;
  color: #111827;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
}

.detail-tag-badge {
  position: absolute;
  right: 12px;
  top: 12px;
  padding: 5px 10px;
  background: #dc2626;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
}

.detail-info {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-brand {
  font-size: 13px;
  color: #6b7280;
}

.detail-info h1 {
  margin: 0;
  font-size: 26px;
  line-height: 1.25;
  color: #111827;
}

.detail-rating-row {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  font-size: 13.5px;
}

.detail-rating {
  color: #d97706;
  font-weight: 700;
}

.detail-stock {
  padding: 4px 10px;
  background: #f0fdf4;
  border: 1px solid #86efac;
  color: #15803d;
  font-size: 12px;
  font-weight: 700;
}

.detail-stock.is-empty {
  background: #fef2f2;
  border-color: #fecaca;
  color: #dc2626;
}

.detail-price-box {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 14px 16px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
}

.detail-price {
  font-size: 26px;
  color: #dc2626;
}

.detail-old-price {
  font-size: 15px;
  color: #9ca3af;
  text-decoration: line-through;
}

.detail-discount-pill {
  padding: 3px 8px;
  background: #fef2f2;
  border: 1px solid #fca5a5;
  color: #dc2626;
  font-size: 12px;
  font-weight: 700;
}

.detail-desc {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.6;
  color: #374151;
}

.detail-specs {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13.5px;
}

.detail-specs-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.spec-chip {
  padding: 6px 10px;
  background: #f3f4f6;
  border: 1px solid #d1d5db;
  font-size: 12.5px;
  font-weight: 600;
  color: #111827;
}

.detail-purchase-row {
  display: flex;
  align-items: stretch;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 6px;
}

.detail-qty-stepper {
  display: inline-flex;
  align-items: center;
  border: 1px solid #d1d5db;
  background: #ffffff;
}

.detail-qty-btn {
  width: 38px;
  height: 44px;
  border: none;
  background: #f9fafb;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
}

.detail-qty-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.detail-qty-val {
  min-width: 40px;
  text-align: center;
  font-weight: 700;
  font-size: 14px;
}

.detail-add-btn,
.detail-buy-btn {
  padding: 0 20px;
  min-height: 44px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid #111827;
}

.detail-add-btn {
  background: #ffffff;
  color: #111827;
  flex: 1;
}

.detail-add-btn:hover:not(:disabled) {
  background: #111827;
  color: #ffffff;
}

.detail-buy-btn {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}

.detail-buy-btn:hover:not(:disabled) {
  background: #1d4ed8;
}

.detail-add-btn:disabled,
.detail-buy-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.related-section {
  padding: 24px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 16px;
  text-align: left;
}

.related-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.related-kicker {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #2563eb;
  margin-bottom: 4px;
}

.related-head h2 {
  margin: 0;
  font-size: 20px;
  color: #111827;
}

.related-all-link {
  padding: 8px 12px;
  border: 1px solid #d1d5db;
  color: #111827;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
}

.related-empty {
  padding: 20px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  color: #6b7280;
  font-size: 14px;
}

.related-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.related-card {
  border: 1px solid #e5e7eb;
  background: #ffffff;
  display: flex;
  flex-direction: column;
}

.related-card:hover {
  border-color: #2563eb;
}

.related-media-link {
  position: relative;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: #f3f4f6;
  display: block;
}

.related-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.related-cat {
  position: absolute;
  left: 8px;
  top: 8px;
  padding: 3px 7px;
  background: #ffffff;
  border: 1px solid #d1d5db;
  color: #111827;
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
}

.related-body {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}

.related-title-link {
  text-decoration: none;
  color: #111827;
}

.related-title-link:hover {
  color: #2563eb;
}

.related-body h3 {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.35;
}

.related-desc {
  margin: 0;
  font-size: 12.5px;
  color: #6b7280;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.related-price-row {
  margin-top: auto;
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.related-price-row strong {
  color: #dc2626;
  font-size: 15px;
}

.related-old {
  font-size: 12px;
  color: #9ca3af;
  text-decoration: line-through;
}

.related-actions {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
}

.related-add-btn,
.related-detail-btn {
  padding: 8px 10px;
  font-size: 12.5px;
  font-weight: 700;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
}

.related-add-btn {
  border: 1px solid #111827;
  background: #ffffff;
  color: #111827;
}

.related-add-btn:hover:not(:disabled) {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}

.related-detail-btn {
  border: 1px solid #d1d5db;
  background: #f9fafb;
  color: #111827;
}

.related-detail-btn:hover {
  border-color: #111827;
}

.detail-missing,
.detail-state {
  margin: 0;
}

.detail-back-link {
  display: inline-block;
  text-decoration: none;
  margin-top: 12px;
}

@media (max-width: 1020px) {
  .related-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 820px) {
  .detail-main-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .related-grid {
    grid-template-columns: 1fr;
  }
}
</style>
