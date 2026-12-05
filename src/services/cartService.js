const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '')
const LOCAL_CART_PREFIX = 'lab5_cart_'
const LOCAL_PRODUCTS_KEY = 'vue_shop_products'
const LOCAL_CARTS_KEY = 'vue_shop_carts'
const LOCAL_ORDERS_KEY = 'vue_shop_orders'

function readLocalCart(userId) {
  if (!userId) return null
  try {
    const raw = localStorage.getItem(`${LOCAL_CART_PREFIX}${userId}`)
    if (raw === null) return null
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

function writeLocalCart(userId, items) {
  if (!userId) return
  try {
    localStorage.setItem(`${LOCAL_CART_PREFIX}${userId}`, JSON.stringify(items || []))
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Xóa sạch khóa giỏ hàng khỏi localStorage (của user hiện tại và khách tạm).
 */
export function clearLocalCart(userId) {
  try {
    if (userId) {
      localStorage.removeItem(`${LOCAL_CART_PREFIX}${userId}`)
    }
    localStorage.removeItem(`${LOCAL_CART_PREFIX}guest`)
  } catch {
    // Ignore storage errors
  }
}

export const SHIPPING_FEE = 30000
export const FREE_SHIPPING_THRESHOLD = 1000000

export const ORDER_STATUS_OPTIONS = [
  'Chờ xác nhận',
  'Chờ thanh toán QR',
  'Đã xác nhận',
  'Đã thanh toán',
  'Đang chuẩn bị hàng',
  'Đang giao hàng',
  'Hoàn thành',
  'Đã hủy',
]

export const ORDER_FLOW_STEPS = [
  'Chờ xác nhận',
  'Đã xác nhận',
  'Đang chuẩn bị hàng',
  'Đang giao hàng',
  'Hoàn thành',
]

export function getNextOrderStatus(currentStatus) {
  if (currentStatus === 'Chờ thanh toán QR') return 'Đã thanh toán'
  if (currentStatus === 'Đã thanh toán') return 'Đang chuẩn bị hàng'
  const idx = ORDER_FLOW_STEPS.indexOf(currentStatus)
  if (idx === -1) return 'Đã xác nhận'
  if (idx >= ORDER_FLOW_STEPS.length - 1) return null
  return ORDER_FLOW_STEPS[idx + 1]
}

export const DEFAULT_COUPONS = [
  { id: 'CP001', code: 'GIAM10', type: 'percent', value: 10, label: 'Giảm 10% giá trị đơn hàng', active: true },
  { id: 'CP002', code: 'GIAM20', type: 'percent', value: 20, label: 'Giảm 20% giá trị đơn hàng', active: true },
  { id: 'CP003', code: 'GIAM50K', type: 'fixed', value: 50000, label: 'Giảm trực tiếp 50.000₫', active: true },
  { id: 'CP004', code: 'GIAM100K', type: 'fixed', value: 100000, label: 'Giảm trực tiếp 100.000₫', active: true },
  { id: 'CP005', code: 'FREESHIP', type: 'freeship', value: 0, label: 'Miễn phí vận chuyển', active: true },
]

export const PROMO_CODES = {
  GIAM10: { type: 'percent', value: 10, label: 'Giảm 10% giá trị đơn hàng' },
  GIAM50K: { type: 'fixed', value: 50000, label: 'Giảm trực tiếp 50.000₫' },
  FREESHIP: { type: 'freeship', value: 0, label: 'Miễn phí vận chuyển' },
}

/**
 * Tìm mã khuyến mãi hợp lệ trong danh sách coupons lấy từ db.json.
 */
export function findCoupon(coupons, promoCode) {
  const normalizedCode = String(promoCode || '').trim().toUpperCase()
  if (!normalizedCode) return null

  const list = Array.isArray(coupons) && coupons.length > 0 ? coupons : DEFAULT_COUPONS
  const matched = list.find(
    (item) => String(item?.code || '').trim().toUpperCase() === normalizedCode && item?.active !== false,
  )
  return matched || null
}

const DEFAULT_PRODUCTS = [
  {
    id: 'prod-1',
    name: 'Tai nghe Bluetooth Studio Pro',
    category: 'Phụ kiện',
    price: 1290000,
    originalPrice: 1590000,
    stock: 12,
    badge: 'Bán chạy',
    accent: 'indigo',
    imageUrl: '/images/products/prod-1.jpg',
    description: 'Chống ồn chủ động ANC, pin 40 giờ, kết nối đa thiết bị.',
  },
  {
    id: 'prod-2',
    name: 'Bàn phím cơ Wireless 75%',
    category: 'Thiết bị',
    price: 1650000,
    originalPrice: 1950000,
    stock: 8,
    badge: 'Mới',
    accent: 'violet',
    imageUrl: '/images/products/prod-2.jpg',
    description: 'Switch êm ái hot-swap, đèn nền RGB, kết nối 3 chế độ.',
  },
  {
    id: 'prod-3',
    name: 'Khóa học Vue 3 & Node.js Fullstack',
    category: 'Khóa học',
    price: 790000,
    originalPrice: 1200000,
    stock: 50,
    badge: '-34%',
    accent: 'emerald',
    imageUrl: '/images/products/prod-3.jpg',
    description: 'Xây dựng ứng dụng thực chiến từ Frontend tới Backend API.',
  },
  {
    id: 'prod-4',
    name: 'Chuột công thái học Silent',
    category: 'Thiết bị',
    price: 540000,
    originalPrice: 680000,
    stock: 15,
    badge: '',
    accent: 'sky',
    imageUrl: '/images/products/prod-4.jpg',
    description: 'Cảm biến chính xác 4000 DPI, giảm mỏi cổ tay khi code lâu.',
  },
  {
    id: 'prod-5',
    name: 'Giá đỡ Laptop Nhôm Nguyên Khối',
    category: 'Phụ kiện',
    price: 380000,
    originalPrice: 490000,
    stock: 20,
    badge: 'Phổ biến',
    accent: 'amber',
    imageUrl: '/images/products/prod-5.jpg',
    description: 'Điều chỉnh 6 góc độ, tản nhiệt thoáng khí, gấp gọn tiện lợi.',
  },
  {
    id: 'prod-6',
    name: 'Đèn treo màn hình bảo vệ mắt',
    category: 'Phụ kiện',
    price: 620000,
    originalPrice: 750000,
    stock: 10,
    badge: '',
    accent: 'rose',
    imageUrl: '/images/products/prod-6.jpg',
    description: 'Ánh sáng bất đối xứng không chói màn hình, điều chỉnh độ ấm.',
  },
]

class BackendUnavailableError extends Error {}

function readLocalJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeLocalJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
}

function readLocalProducts() {
  const saved = readLocalJson(LOCAL_PRODUCTS_KEY, null)
  if (Array.isArray(saved)) return saved
  writeLocalJson(LOCAL_PRODUCTS_KEY, DEFAULT_PRODUCTS)
  return DEFAULT_PRODUCTS
}

async function requestJson(url, options = {}) {
  let response
  try {
    response = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    })
  } catch {
    throw new BackendUnavailableError('Không thể kết nối tới server API.')
  }

  const contentType = response.headers.get('content-type') || ''
  let data = null
  if (contentType.includes('application/json')) {
    try {
      data = await response.json()
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    if (!data && [404, 405, 500, 502, 503, 504].includes(response.status)) {
      throw new BackendUnavailableError('Server API chưa sẵn sàng.')
    }
    throw new Error(data?.error || 'Yêu cầu thất bại. Vui lòng thử lại.')
  }

  if (!data) {
    throw new BackendUnavailableError('Phản hồi server không hợp lệ.')
  }

  return data
}

export function formatVnd(amount) {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount || 0))}₫`
}

/**
 * Tính tạm tính, giảm giá (theo coupons trong db.json), phí vận chuyển và tổng thanh toán.
 */
export function computeCartSummary(cartEntries, products, promoCode = '', coupons = DEFAULT_COUPONS) {
  const productMap = new Map((products || []).map((p) => [p.id, p]))
  const detailedItems = []
  let subtotal = 0
  let totalQuantity = 0

  for (const entry of cartEntries || []) {
    const product = productMap.get(entry.productId)
    if (!product || entry.quantity <= 0) continue

    const quantity = Math.min(entry.quantity, product.stock)
    const lineTotal = product.price * quantity
    subtotal += lineTotal
    totalQuantity += quantity

    detailedItems.push({
      ...product,
      quantity,
      lineTotal,
    })
  }

  const normalizedCode = String(promoCode || '').trim().toUpperCase()
  const promo = findCoupon(coupons, normalizedCode)

  let discount = 0
  if (promo && subtotal > 0) {
    if (promo.type === 'percent') {
      discount = Math.round((subtotal * Number(promo.value || 0)) / 100)
    } else if (promo.type === 'fixed') {
      discount = Math.min(subtotal, Math.max(0, Number(promo.value || 0)))
    }
  }

  const shippingFee =
    subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD || promo?.type === 'freeship'
      ? 0
      : SHIPPING_FEE

  const total = Math.max(0, subtotal - discount + shippingFee)
  const remainingForFreeShip =
    subtotal > 0 && shippingFee > 0 ? Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal) : 0

  return {
    detailedItems,
    totalQuantity,
    subtotal,
    discount,
    shippingFee,
    total,
    promoCode: promo ? normalizedCode : '',
    promoLabel: promo ? promo.label : '',
    remainingForFreeShip,
  }
}

/**
 * Lấy danh sách mã khuyến mãi từ endpoint /coupons trong db.json.
 */
export async function fetchCoupons() {
  try {
    const data = await requestJson(`${API_BASE_URL}/coupons`)
    const list = Array.isArray(data) ? data : data.coupons || []
    return list.length > 0 ? list : DEFAULT_COUPONS
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err
    return DEFAULT_COUPONS
  }
}

export async function fetchProducts() {
  try {
    const data = await requestJson(`${API_BASE_URL}/products`)
    return Array.isArray(data) ? data : data.products || []
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err
    return readLocalProducts()
  }
}

export async function createProduct(payload) {
  try {
    const data = await requestJson(`${API_BASE_URL}/products`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return data.product || data
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err
    const products = readLocalProducts()
    const newProduct = {
      id: `prod-${Date.now()}`,
      name: String(payload.name || '').trim(),
      category: String(payload.category || '').trim(),
      price: Math.round(Number(payload.price || 0)),
      originalPrice: Number(payload.originalPrice) > Number(payload.price) ? Math.round(Number(payload.originalPrice)) : 0,
      stock: Math.max(0, Math.floor(Number(payload.stock || 0))),
      badge: String(payload.badge || '').trim(),
      accent: 'indigo',
      imageUrl: String(payload.imageUrl || '/images/products/prod-1.jpg').trim(),
      description: String(payload.description || '').trim(),
    }
    const next = [newProduct, ...products]
    writeLocalJson(LOCAL_PRODUCTS_KEY, next)
    return newProduct
  }
}

export async function updateProduct(id, payload) {
  try {
    const data = await requestJson(`${API_BASE_URL}/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return data.product || data
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err
    const products = readLocalProducts()
    const index = products.findIndex((p) => p.id === id)
    if (index === -1) throw new Error('Không tìm thấy sản phẩm.')
    const updated = {
      ...products[index],
      ...payload,
      price: Math.round(Number(payload.price ?? products[index].price)),
      originalPrice:
        Number(payload.originalPrice) > Number(payload.price ?? products[index].price)
          ? Math.round(Number(payload.originalPrice))
          : 0,
      stock: Math.max(0, Math.floor(Number(payload.stock ?? products[index].stock))),
    }
    products[index] = updated
    writeLocalJson(LOCAL_PRODUCTS_KEY, products)
    return updated
  }
}

export async function deleteProduct(id) {
  try {
    await requestJson(`${API_BASE_URL}/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
    return id
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err
    const products = readLocalProducts()
    const next = products.filter((p) => p.id !== id)
    writeLocalJson(LOCAL_PRODUCTS_KEY, next)
    return id
  }
}

export async function fetchCart(userId) {
  const localItems = readLocalCart(userId)
  if (localItems !== null) {
    return localItems
  }

  try {
    const data = await requestJson(`${API_BASE_URL}/carts`)
    const list = Array.isArray(data) ? data : []
    const matched = list.find((c) => String(c.userId) === String(userId))
    const dbItems = matched?.items || []
    writeLocalCart(userId, dbItems)
    return dbItems
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err
    return []
  }
}

export async function saveCart(userId, items) {
  const normalizedItems = Array.isArray(items) ? items : []
  writeLocalCart(userId, normalizedItems)

  try {
    const data = await requestJson(`${API_BASE_URL}/carts`)
    const list = Array.isArray(data) ? data : []
    const existing = list.find((c) => String(c.userId) === String(userId)) || null

    if (existing?.id) {
      const updated = await requestJson(`${API_BASE_URL}/carts/${encodeURIComponent(existing.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ items: normalizedItems }),
      })
      return updated.items || normalizedItems
    }

    const created = await requestJson(`${API_BASE_URL}/carts`, {
      method: 'POST',
      body: JSON.stringify({ userId: String(userId), items: normalizedItems }),
    })
    return created.items || normalizedItems
  } catch {
    return normalizedItems
  }
}

export async function fetchOrders(userId) {
  try {
    const data = await requestJson(`${API_BASE_URL}/orders`)
    const list = Array.isArray(data) ? data : data.orders || []
    return list
      .filter((order) => String(order.userId) === String(userId))
      .slice()
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err
    const ordersByUser = readLocalJson(LOCAL_ORDERS_KEY, {})
    return Array.isArray(ordersByUser[userId]) ? ordersByUser[userId] : []
  }
}

export async function fetchAllOrders() {
  try {
    const data = await requestJson(`${API_BASE_URL}/orders`)
    const list = Array.isArray(data) ? data : data.orders || []
    return list
      .slice()
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err
    const ordersByUser = readLocalJson(LOCAL_ORDERS_KEY, {})
    return Object.values(ordersByUser)
      .flat()
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
  }
}

function buildOrderStatusPatch(current, { status, paymentStatus, statusNote }) {
  const now = new Date().toISOString()
  const cleanNote = String(statusNote || '').trim()
  const prevHistory = Array.isArray(current.statusHistory) ? current.statusHistory : []
  const resolvedPaymentStatus =
    paymentStatus ||
    (status === 'Đã thanh toán'
      ? 'paid'
      : status === 'Chờ thanh toán QR'
        ? 'pending'
        : current.paymentStatus || 'unpaid')

  return {
    status,
    paymentStatus: resolvedPaymentStatus,
    statusNote: cleanNote,
    updatedAt: now,
    ...(resolvedPaymentStatus === 'paid' && !current.paidAt ? { paidAt: now } : {}),
    statusHistory: [{ status, note: cleanNote, changedAt: now }, ...prevHistory],
  }
}

export async function updateOrderStatus(orderId, { status, paymentStatus, statusNote = '' }) {
  const nextStatus = String(status || '').trim()
  if (!nextStatus) {
    throw new Error('Vui lòng chọn trạng thái đơn hàng hợp lệ.')
  }

  try {
    const current = await requestJson(`${API_BASE_URL}/orders/${encodeURIComponent(orderId)}`)
    const patchPayload = buildOrderStatusPatch(current, {
      status: nextStatus,
      paymentStatus,
      statusNote,
    })

    return await requestJson(`${API_BASE_URL}/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patchPayload),
    })
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err

    const ordersByUser = readLocalJson(LOCAL_ORDERS_KEY, {})
    let updatedOrder = null

    for (const [uid, list] of Object.entries(ordersByUser)) {
      if (!Array.isArray(list)) continue
      const idx = list.findIndex((o) => String(o.id) === String(orderId))
      if (idx === -1) continue

      const current = list[idx]
      updatedOrder = {
        ...current,
        ...buildOrderStatusPatch(current, {
          status: nextStatus,
          paymentStatus,
          statusNote,
        }),
      }
      ordersByUser[uid][idx] = updatedOrder
      break
    }

    if (!updatedOrder) {
      throw new Error('Không tìm thấy đơn hàng để cập nhật.')
    }

    writeLocalJson(LOCAL_ORDERS_KEY, ordersByUser)
    return updatedOrder
  }
}

/**
 * Gửi đơn hàng (gồm thông tin khách hàng + mảng sản phẩm) lên API và xóa giỏ hàng.
 */
export async function placeOrder({
  userId,
  customer = {},
  items,
  promoCode,
  note,
  paymentMethod = 'cod',
}) {
  const isQr = paymentMethod === 'sepay_qr'
  const tempSuffix = Date.now().toString(36).toUpperCase().slice(-6)
  const paymentCode = isQr ? `DH${tempSuffix}` : ''
  const cleanCustomer = {
    fullName: String(customer?.fullName || '').trim(),
    phone: String(customer?.phone || '').trim(),
    address: String(customer?.address || '').trim(),
    email: String(customer?.email || '').trim(),
  }

  try {
    const [products, coupons] = await Promise.all([fetchProducts(), fetchCoupons()])
    const summary = computeCartSummary(items, products, promoCode, coupons)
    const order = await requestJson(`${API_BASE_URL}/orders`, {
      method: 'POST',
      body: JSON.stringify({
        userId,
        customer: cleanCustomer,
        items: summary.detailedItems.map(({ id, name, price, quantity, lineTotal }) => ({
          productId: id,
          name,
          price,
          quantity,
          lineTotal,
        })),
        subtotal: summary.subtotal,
        discount: summary.discount,
        shippingFee: summary.shippingFee,
        total: summary.total,
        promoCode: summary.promoCode,
        note: String(note || '').trim(),
        paymentMethod,
        paymentCode,
        paymentStatus: isQr ? 'pending' : 'unpaid',
        status: isQr ? 'Chờ thanh toán QR' : 'Chờ xác nhận',
        createdAt: new Date().toISOString(),
      }),
    })
    await saveCart(userId, [])
    clearLocalCart(userId)
    return order
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err
    const products = readLocalProducts()
    const summary = computeCartSummary(items, products, promoCode, DEFAULT_COUPONS)
    const order = {
      id: `DH${Date.now().toString().slice(-6)}`,
      userId,
      customer: cleanCustomer,
      createdAt: new Date().toISOString(),
      paymentMethod,
      paymentCode,
      paymentStatus: isQr ? 'pending' : 'unpaid',
      status: isQr ? 'Chờ thanh toán QR' : 'Đã xác nhận',
      note: String(note || '').trim(),
      ...summary,
    }
    const ordersByUser = readLocalJson(LOCAL_ORDERS_KEY, {})
    const existing = Array.isArray(ordersByUser[userId]) ? ordersByUser[userId] : []
    ordersByUser[userId] = [order, ...existing]
    writeLocalJson(LOCAL_ORDERS_KEY, ordersByUser)
    await saveCart(userId, [])
    clearLocalCart(userId)
    return order
  }
}

export async function getOrderById(orderId) {
  return requestJson(`${API_BASE_URL}/orders/${encodeURIComponent(orderId)}`)
}

export async function markOrderPaid(orderId, paymentInfo = {}) {
  const paidAt = new Date().toISOString()
  const updatedOrder = await requestJson(`${API_BASE_URL}/orders/${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      status: 'Đã thanh toán',
      paymentStatus: 'paid',
      paidAt,
      ...paymentInfo,
    }),
  })

  try {
    const existingPayments = await requestJson(
      `${API_BASE_URL}/payments?orderId=${encodeURIComponent(orderId)}`,
    )
    if (!Array.isArray(existingPayments) || existingPayments.length === 0) {
      await requestJson(`${API_BASE_URL}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          orderId: updatedOrder.id,
          userId: updatedOrder.userId,
          paymentCode: updatedOrder.paymentCode || '',
          amount: updatedOrder.total,
          gateway: paymentInfo.gateway || 'SePay',
          method: paymentInfo.demoConfirmed ? 'demo_manual' : 'sepay_api',
          status: 'paid',
          transactionId: paymentInfo.sepayTransactionId || '',
          referenceNumber: paymentInfo.sepayReference || '',
          paidAt,
        }),
      })
    }
  } catch {
    // Do not block order update if payment log fails
  }

  return updatedOrder
}
