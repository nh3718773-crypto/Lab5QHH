import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import {
  clearLocalCart,
  computeCartSummary,
  createProduct,
  deleteProduct,
  fetchAllOrders,
  fetchCart,
  fetchCoupons,
  fetchOrders,
  fetchProducts,
  findCoupon,
  markOrderPaid,
  placeOrder,
  saveCart,
  updateOrderStatus,
  updateProduct,
} from '../services/cartService'

const CART_OPEN_STORAGE_KEY = 'lab5_cart_drawer_open'
const LAST_PLACED_ORDER_KEY = 'lab5_last_placed_order'
const GUEST_CART_ID = 'guest'

export const useShopStore = defineStore('shop', () => {
  const products = ref([])
  const coupons = ref([])
  const cartItems = ref([])
  const orders = ref([])
  const allOrders = ref([])
  const catalogLoading = ref(true)
  const ordersLoading = ref(false)
  const isCartOpen = ref(sessionStorage.getItem(CART_OPEN_STORAGE_KEY) === '1')
  const appliedPromo = ref('')
  const checkoutLoading = ref(false)
  const cartError = ref('')
  const cartNotice = ref('')
  const lastOrder = ref(null)
  const isProductModalOpen = ref(false)
  const editingProduct = ref(null)
  const productSaving = ref(false)
  const productFormError = ref('')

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

  const cartSummary = computed(() =>
    computeCartSummary(cartItems.value, products.value, appliedPromo.value, coupons.value),
  )

  const pendingQrOrder = computed(() =>
    orders.value.find((o) => o.paymentMethod === 'sepay_qr' && o.paymentStatus === 'pending') || null,
  )

  /**
   * Trả về định danh giỏ hàng hiện tại (userId nếu đã đăng nhập hoặc 'guest').
   */
  const resolveCartOwnerId = (userId) => userId || GUEST_CART_ID

  /**
   * Mở ngăn kéo giỏ hàng và khôi phục đơn QR đang chờ thanh toán nếu có.
   */
  const openCartDrawer = () => {
    if (lastOrder.value?.paymentStatus === 'paid' || lastOrder.value?.paymentMethod === 'cod') {
      lastOrder.value = pendingQrOrder.value
    } else if (!lastOrder.value && pendingQrOrder.value) {
      lastOrder.value = pendingQrOrder.value
    }
    isCartOpen.value = true
  }

  /**
   * Đóng ngăn kéo giỏ hàng.
   */
  const closeCartDrawer = () => {
    isCartOpen.value = false
  }

  /**
   * Tải danh sách sản phẩm, giỏ hàng và đơn hàng từ API (hoặc localStorage fallback).
   */
  const loadShopData = async (userId) => {
    catalogLoading.value = true
    cartError.value = ''
    try {
      const ownerId = resolveCartOwnerId(userId)
      const [productList, couponList, savedCart] = await Promise.all([
        fetchProducts(),
        fetchCoupons(),
        fetchCart(ownerId),
      ])
      products.value = productList
      coupons.value = couponList
      cartItems.value = savedCart

      if (userId) {
        ordersLoading.value = true
        const [savedOrders, fetchedAllOrders] = await Promise.all([
          fetchOrders(userId),
          fetchAllOrders(),
        ])
        orders.value = savedOrders
        allOrders.value = fetchedAllOrders
        if (!lastOrder.value) {
          lastOrder.value =
            savedOrders.find((o) => o.paymentMethod === 'sepay_qr' && o.paymentStatus === 'pending') ||
            null
        }
      } else {
        orders.value = []
        allOrders.value = []
      }
    } catch (err) {
      cartError.value = err.message || 'Không thể tải dữ liệu cửa hàng.'
    } finally {
      catalogLoading.value = false
      ordersLoading.value = false
    }
  }

  /**
   * Gộp giỏ hàng tạm của khách vào giỏ hàng của tài khoản vừa đăng nhập.
   */
  const syncAfterLogin = async (userId) => {
    if (!userId) return
    const guestItems = await fetchCart(GUEST_CART_ID)
    const userItems = await fetchCart(userId)

    if (guestItems.length > 0) {
      const mergedMap = new Map()
      for (const item of userItems) {
        mergedMap.set(item.productId, item.quantity)
      }
      for (const item of guestItems) {
        mergedMap.set(item.productId, (mergedMap.get(item.productId) || 0) + item.quantity)
      }
      const merged = Array.from(mergedMap.entries()).map(([productId, quantity]) => ({
        productId,
        quantity,
      }))
      await saveCart(userId, merged)
      await saveCart(GUEST_CART_ID, [])
    }

    await loadShopData(userId)
  }

  /**
   * Làm mới danh sách đơn hàng cá nhân và toàn bộ đơn hàng cho trang Admin.
   */
  const refreshOrders = async (userId) => {
    ordersLoading.value = true
    cartError.value = ''
    try {
      const [savedOrders, fetchedAllOrders] = await Promise.all([
        userId ? fetchOrders(userId) : Promise.resolve([]),
        fetchAllOrders(),
      ])
      orders.value = savedOrders
      allOrders.value = fetchedAllOrders
    } catch (err) {
      cartError.value = err.message || 'Không thể làm mới danh sách đơn hàng.'
    } finally {
      ordersLoading.value = false
    }
  }

  /**
   * Đồng bộ mảng giỏ hàng mới xuống localStorage và API backend.
   */
  const persistCart = async (userId, nextItems) => {
    const ownerId = resolveCartOwnerId(userId)
    cartItems.value = nextItems
    try {
      const synced = await saveCart(ownerId, nextItems)
      cartItems.value = synced
    } catch (err) {
      cartError.value = err.message || 'Không thể đồng bộ giỏ hàng.'
    }
  }

  /**
   * Thêm sản phẩm vào giỏ hàng (trùng thì cộng số lượng, tối đa bằng tồn kho).
   */
  const addToCart = async (userId, product, addCount = 1) => {
    lastOrder.value = null
    cartError.value = ''
    const delta = Math.max(1, Math.floor(Number(addCount) || 1))
    const existing = cartItems.value.find((item) => item.productId === product.id)
    const nextItems = existing
      ? cartItems.value.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: Math.min(product.stock, item.quantity + delta) }
            : item,
        )
      : [...cartItems.value, { productId: product.id, quantity: Math.min(product.stock, delta) }]

    await persistCart(userId, nextItems)
  }

  /**
   * Cập nhật số lượng của một sản phẩm trong giỏ (giữ tối thiểu là 1, tối đa bằng tồn kho).
   */
  const updateQuantity = async (userId, { productId, quantity }) => {
    cartError.value = ''
    const targetQty = Math.max(1, Math.floor(Number(quantity) || 1))

    const product = products.value.find((p) => p.id === productId)
    const maxStock = product ? Math.max(1, Number(product.stock) || 1) : targetQty
    const clamped = Math.min(maxStock, targetQty)

    const nextItems = cartItems.value.map((item) =>
      item.productId === productId ? { ...item, quantity: clamped } : item,
    )
    await persistCart(userId, nextItems)
  }

  /**
   * Xóa một sản phẩm khỏi giỏ hàng.
   */
  const removeItem = async (userId, productId) => {
    cartError.value = ''
    const nextItems = cartItems.value.filter((item) => item.productId !== productId)
    await persistCart(userId, nextItems)
  }

  /**
   * Xóa toàn bộ sản phẩm khỏi giỏ hàng hiện tại.
   */
  const clearCart = async (userId) => {
    cartError.value = ''
    appliedPromo.value = ''
    await persistCart(userId, [])
  }

  /**
   * Áp dụng hoặc gỡ mã giảm giá.
   */
  const setAppliedPromo = (code) => {
    appliedPromo.value = code
  }

  /**
   * Kiểm tra và áp dụng mã khuyến mãi từ danh sách coupons trong db.json.
   */
  const applyCouponCode = async (rawCode) => {
    const normalized = String(rawCode || '').trim().toUpperCase()
    if (!normalized) {
      appliedPromo.value = ''
      return { ok: true, coupon: null, error: '' }
    }

    if (coupons.value.length === 0) {
      coupons.value = await fetchCoupons()
    }

    const matched = findCoupon(coupons.value, normalized)
    if (!matched) {
      appliedPromo.value = ''
      return {
        ok: false,
        coupon: null,
        error: `Mã khuyến mãi "${normalized}" không hợp lệ hoặc không tồn tại.`,
      }
    }

    appliedPromo.value = matched.code.toUpperCase()
    return { ok: true, coupon: matched, error: '' }
  }

  /**
   * Đồng bộ bản ghi đơn hàng vừa cập nhật vào danh sách orders, allOrders và lastOrder.
   */
  const syncUpdatedOrder = (updated) => {
    if (!updated?.id) return
    orders.value = orders.value.map((order) => (order.id === updated.id ? updated : order))
    allOrders.value = allOrders.value.map((order) => (order.id === updated.id ? updated : order))
    if (lastOrder.value?.id === updated.id) {
      lastOrder.value = updated
    }
  }

  /**
   * Gửi đơn hàng (thông tin khách + mảng sản phẩm) lên API và làm trống giỏ hàng.
   */
  const checkout = async (userId, { customer = {}, note = '', paymentMethod = 'cod' }) => {
    if (cartSummary.value.detailedItems.length === 0) return null
    cartError.value = ''
    cartNotice.value = ''
    checkoutLoading.value = true

    try {
      const order = await placeOrder({
        userId,
        customer,
        items: cartItems.value,
        promoCode: appliedPromo.value,
        note,
        paymentMethod,
      })
      lastOrder.value = order
      try {
        sessionStorage.setItem(LAST_PLACED_ORDER_KEY, JSON.stringify(order))
      } catch {
        // Ignore storage errors
      }
      orders.value = [order, ...orders.value]
      allOrders.value = [order, ...allOrders.value]
      cartItems.value = []
      appliedPromo.value = ''
      clearLocalCart(userId)
      cartNotice.value = `Đặt hàng thành công! Mã đơn hàng: #${order.id}`
      return order
    } catch (err) {
      cartError.value = err.message || 'Đặt hàng thất bại.'
      return null
    } finally {
      checkoutLoading.value = false
    }
  }

  /**
   * Cập nhật trạng thái đã thanh toán cho đơn hàng qua SePay hoặc Demo.
   */
  const handleOrderPaid = async ({ orderId, paymentInfo, alreadyPaidInDb, updatedOrder }) => {
    cartError.value = ''
    try {
      const updated =
        alreadyPaidInDb && updatedOrder
          ? updatedOrder
          : await markOrderPaid(orderId, paymentInfo)
      syncUpdatedOrder(updated)
    } catch (err) {
      cartError.value = err.message || 'Không thể cập nhật trạng thái thanh toán.'
    }
  }

  /**
   * Cập nhật trạng thái duyệt/giao hàng của đơn hàng trên trang Admin.
   */
  const changeOrderStatus = async (orderId, payload) => {
    const updated = await updateOrderStatus(orderId, payload)
    syncUpdatedOrder(updated)
    return updated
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

  const closeProductModal = () => {
    isProductModalOpen.value = false
  }

  /**
   * Lưu sản phẩm mới hoặc cập nhật thông tin sản phẩm hiện có.
   */
  const saveProduct = async (payload) => {
    productFormError.value = ''
    cartNotice.value = ''
    productSaving.value = true
    try {
      if (editingProduct.value) {
        const updated = await updateProduct(editingProduct.value.id, payload)
        products.value = products.value.map((p) => (p.id === updated.id ? updated : p))
        cartNotice.value = `Đã cập nhật sản phẩm "${updated.name}".`
      } else {
        const created = await createProduct(payload)
        products.value = [created, ...products.value]
        cartNotice.value = `Đã thêm sản phẩm "${created.name}".`
      }
      isProductModalOpen.value = false
      editingProduct.value = null
    } catch (err) {
      productFormError.value = err.message || 'Không thể lưu sản phẩm.'
    } finally {
      productSaving.value = false
    }
  }

  /**
   * Xóa sản phẩm khỏi danh mục và dọn khỏi giỏ hàng nếu đang có.
   */
  const removeProduct = async (userId, product) => {
    cartError.value = ''
    cartNotice.value = ''
    try {
      await deleteProduct(product.id)
      products.value = products.value.filter((p) => p.id !== product.id)
      if (cartItems.value.some((item) => item.productId === product.id)) {
        await persistCart(
          userId,
          cartItems.value.filter((item) => item.productId !== product.id),
        )
      }
      cartNotice.value = `Đã xóa sản phẩm "${product.name}".`
    } catch (err) {
      cartError.value = err.message || 'Không thể xóa sản phẩm.'
    }
  }

  /**
   * Đặt lại trạng thái cửa hàng khi người dùng đăng xuất.
   */
  const resetShopState = () => {
    cartItems.value = []
    orders.value = []
    allOrders.value = []
    appliedPromo.value = ''
    lastOrder.value = null
    cartError.value = ''
    cartNotice.value = ''
    isCartOpen.value = false
  }

  return {
    products,
    coupons,
    cartItems,
    orders,
    allOrders,
    catalogLoading,
    ordersLoading,
    isCartOpen,
    appliedPromo,
    checkoutLoading,
    cartError,
    cartNotice,
    lastOrder,
    isProductModalOpen,
    editingProduct,
    productSaving,
    productFormError,
    cartSummary,
    pendingQrOrder,
    openCartDrawer,
    closeCartDrawer,
    loadShopData,
    syncAfterLogin,
    refreshOrders,
    addToCart,
    updateQuantity,
    removeItem,
    clearCart,
    setAppliedPromo,
    applyCouponCode,
    syncUpdatedOrder,
    checkout,
    handleOrderPaid,
    changeOrderStatus,
    openCreateProduct,
    openEditProduct,
    closeProductModal,
    saveProduct,
    removeProduct,
    resetShopState,
  }
})
