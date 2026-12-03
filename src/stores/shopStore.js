import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import {
  computeCartSummary,
  createProduct,
  deleteProduct,
  fetchAllOrders,
  fetchCart,
  fetchOrders,
  fetchProducts,
  markOrderPaid,
  placeOrder,
  saveCart,
  updateOrderStatus,
  updateProduct,
} from '../services/cartService'

const ACTIVE_VIEW_STORAGE_KEY = 'lab5_home_active_view'
const CART_OPEN_STORAGE_KEY = 'lab5_cart_drawer_open'

export const useShopStore = defineStore('shop', () => {
  const products = ref([])
  const cartItems = ref([])
  const orders = ref([])
  const allOrders = ref([])
  const catalogLoading = ref(true)
  const activeView = ref(sessionStorage.getItem(ACTIVE_VIEW_STORAGE_KEY) === 'orders' ? 'orders' : 'shop')
  const isCartOpen = ref(sessionStorage.getItem(CART_OPEN_STORAGE_KEY) === '1')
  const appliedPromo = ref('')
  const checkoutLoading = ref(false)
  const cartError = ref('')
  const lastOrder = ref(null)
  const isProductModalOpen = ref(false)
  const editingProduct = ref(null)
  const productSaving = ref(false)
  const productFormError = ref('')

  watch(activeView, (view) => {
    try {
      sessionStorage.setItem(ACTIVE_VIEW_STORAGE_KEY, view)
    } catch {
      // Ignore storage errors
    }
  })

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
    computeCartSummary(cartItems.value, products.value, appliedPromo.value),
  )

  const pendingQrOrder = computed(() =>
    orders.value.find((o) => o.paymentMethod === 'sepay_qr' && o.paymentStatus === 'pending') || null,
  )

  const setActiveView = (view) => {
    activeView.value = view === 'orders' ? 'orders' : 'shop'
  }

  const openCartDrawer = () => {
    if (lastOrder.value?.paymentStatus === 'paid' || lastOrder.value?.paymentMethod === 'cod') {
      lastOrder.value = pendingQrOrder.value
    } else if (!lastOrder.value && pendingQrOrder.value) {
      lastOrder.value = pendingQrOrder.value
    }
    isCartOpen.value = true
  }

  const closeCartDrawer = () => {
    isCartOpen.value = false
  }

  const loadShopData = async (userId) => {
    if (!userId) return
    catalogLoading.value = true
    cartError.value = ''
    try {
      const [productList, savedCart, savedOrders, fetchedAllOrders] = await Promise.all([
        fetchProducts(),
        fetchCart(userId),
        fetchOrders(userId),
        fetchAllOrders(),
      ])
      products.value = productList
      cartItems.value = savedCart
      orders.value = savedOrders
      allOrders.value = fetchedAllOrders
      if (!lastOrder.value) {
        lastOrder.value =
          savedOrders.find((o) => o.paymentMethod === 'sepay_qr' && o.paymentStatus === 'pending') ||
          null
      }
    } catch (err) {
      cartError.value = err.message || 'Không thể tải dữ liệu cửa hàng.'
    } finally {
      catalogLoading.value = false
    }
  }

  const refreshOrders = async (userId) => {
    if (!userId) return
    try {
      const [savedOrders, fetchedAllOrders] = await Promise.all([
        fetchOrders(userId),
        fetchAllOrders(),
      ])
      orders.value = savedOrders
      allOrders.value = fetchedAllOrders
    } catch (err) {
      cartError.value = err.message || 'Không thể làm mới danh sách đơn hàng.'
    }
  }

  const persistCart = async (userId, nextItems) => {
    cartItems.value = nextItems
    try {
      const synced = await saveCart(userId, nextItems)
      cartItems.value = synced
    } catch (err) {
      cartError.value = err.message || 'Không thể đồng bộ giỏ hàng.'
    }
  }

  const addToCart = async (userId, product) => {
    lastOrder.value = null
    cartError.value = ''
    const existing = cartItems.value.find((item) => item.productId === product.id)
    const nextItems = existing
      ? cartItems.value.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: Math.min(product.stock, item.quantity + 1) }
            : item,
        )
      : [...cartItems.value, { productId: product.id, quantity: 1 }]

    await persistCart(userId, nextItems)
  }

  const updateQuantity = async (userId, { productId, quantity }) => {
    cartError.value = ''
    if (quantity <= 0) {
      await removeItem(userId, productId)
      return
    }

    const product = products.value.find((p) => p.id === productId)
    const maxStock = product ? product.stock : quantity
    const clamped = Math.min(maxStock, quantity)

    const nextItems = cartItems.value.map((item) =>
      item.productId === productId ? { ...item, quantity: clamped } : item,
    )
    await persistCart(userId, nextItems)
  }

  const removeItem = async (userId, productId) => {
    cartError.value = ''
    const nextItems = cartItems.value.filter((item) => item.productId !== productId)
    await persistCart(userId, nextItems)
  }

  const clearCart = async (userId) => {
    cartError.value = ''
    appliedPromo.value = ''
    await persistCart(userId, [])
  }

  const setAppliedPromo = (code) => {
    appliedPromo.value = code
  }

  const syncUpdatedOrder = (updated) => {
    if (!updated?.id) return
    orders.value = orders.value.map((order) => (order.id === updated.id ? updated : order))
    allOrders.value = allOrders.value.map((order) => (order.id === updated.id ? updated : order))
    if (lastOrder.value?.id === updated.id) {
      lastOrder.value = updated
    }
  }

  const checkout = async (userId, { note, paymentMethod = 'cod' }) => {
    if (cartSummary.value.detailedItems.length === 0) return
    cartError.value = ''
    checkoutLoading.value = true

    try {
      const order = await placeOrder({
        userId,
        items: cartItems.value,
        promoCode: appliedPromo.value,
        note,
        paymentMethod,
      })
      lastOrder.value = order
      orders.value = [order, ...orders.value]
      allOrders.value = [order, ...allOrders.value]
      cartItems.value = []
      appliedPromo.value = ''
    } catch (err) {
      cartError.value = err.message || 'Đặt hàng thất bại.'
    } finally {
      checkoutLoading.value = false
    }
  }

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

  const saveProduct = async (payload) => {
    productFormError.value = ''
    productSaving.value = true
    try {
      if (editingProduct.value) {
        const updated = await updateProduct(editingProduct.value.id, payload)
        products.value = products.value.map((p) => (p.id === updated.id ? updated : p))
      } else {
        const created = await createProduct(payload)
        products.value = [created, ...products.value]
      }
      isProductModalOpen.value = false
      editingProduct.value = null
    } catch (err) {
      productFormError.value = err.message || 'Không thể lưu sản phẩm.'
    } finally {
      productSaving.value = false
    }
  }

  const removeProduct = async (userId, product) => {
    cartError.value = ''
    try {
      await deleteProduct(product.id)
      products.value = products.value.filter((p) => p.id !== product.id)
      if (cartItems.value.some((item) => item.productId === product.id)) {
        await persistCart(
          userId,
          cartItems.value.filter((item) => item.productId !== product.id),
        )
      }
    } catch (err) {
      cartError.value = err.message || 'Không thể xóa sản phẩm.'
    }
  }

  const resetShopState = () => {
    cartItems.value = []
    orders.value = []
    allOrders.value = []
    appliedPromo.value = ''
    lastOrder.value = null
    cartError.value = ''
    isCartOpen.value = false
    activeView.value = 'shop'
  }

  return {
    products,
    cartItems,
    orders,
    allOrders,
    catalogLoading,
    activeView,
    isCartOpen,
    appliedPromo,
    checkoutLoading,
    cartError,
    lastOrder,
    isProductModalOpen,
    editingProduct,
    productSaving,
    productFormError,
    cartSummary,
    pendingQrOrder,
    setActiveView,
    openCartDrawer,
    closeCartDrawer,
    loadShopData,
    refreshOrders,
    addToCart,
    updateQuantity,
    removeItem,
    clearCart,
    setAppliedPromo,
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
