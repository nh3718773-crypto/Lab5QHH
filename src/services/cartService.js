const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '')
const LOCAL_CART_PREFIX = 'lab5_cart_'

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

export const SHIPPING_FEE = 30000
export const FREE_SHIPPING_THRESHOLD = 1000000

export const PROMO_CODES = {
  GIAM10: { type: 'percent', value: 10, label: 'Giảm 10% giá trị đơn hàng' },
  GIAM50K: { type: 'fixed', value: 50000, label: 'Giảm trực tiếp 50.000₫' },
  FREESHIP: { type: 'freeship', value: 0, label: 'Miễn phí vận chuyển' },
}

async function requestJson(url, options = {}) {
  let response
  try {
    response = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    })
  } catch {
    throw new Error('Không thể kết nối tới server API.')
  }

  let data = {}
  try {
    data = await response.json()
  } catch {
    data = {}
  }

  if (!response.ok) {
    throw new Error(data.error || 'Yêu cầu thất bại. Vui lòng thử lại.')
  }

  return data
}

export function formatVnd(amount) {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount || 0))}₫`
}

export function computeCartSummary(cartEntries, products, promoCode = '') {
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
  const promo = PROMO_CODES[normalizedCode] || null

  let discount = 0
  if (promo && subtotal > 0) {
    if (promo.type === 'percent') {
      discount = Math.round((subtotal * promo.value) / 100)
    } else if (promo.type === 'fixed') {
      discount = Math.min(subtotal, promo.value)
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

export async function fetchProducts() {
  const data = await requestJson(`${API_BASE_URL}/products`)
  return Array.isArray(data) ? data : data.products || []
}

export async function fetchCart(userId) {
  const localItems = readLocalCart(userId)
  if (localItems !== null) {
    return localItems
  }

  const data = await requestJson(`${API_BASE_URL}/carts?userId=${encodeURIComponent(userId)}`)
  const dbItems = Array.isArray(data) ? data[0]?.items || [] : data.items || []
  writeLocalCart(userId, dbItems)
  return dbItems
}

export async function saveCart(userId, items) {
  const normalizedItems = Array.isArray(items) ? items : []
  writeLocalCart(userId, normalizedItems)

  try {
    const existingList = await requestJson(
      `${API_BASE_URL}/carts?userId=${encodeURIComponent(userId)}`,
    )
    const existing = Array.isArray(existingList) ? existingList[0] : null

    if (existing?.id) {
      const updated = await requestJson(`${API_BASE_URL}/carts/${encodeURIComponent(existing.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ items: normalizedItems }),
      })
      return updated.items || normalizedItems
    }

    const created = await requestJson(`${API_BASE_URL}/carts`, {
      method: 'POST',
      body: JSON.stringify({ userId, items: normalizedItems }),
    })
    return created.items || normalizedItems
  } catch {
    return normalizedItems
  }
}

export async function fetchOrders(userId) {
  const data = await requestJson(`${API_BASE_URL}/orders?userId=${encodeURIComponent(userId)}`)
  const list = Array.isArray(data) ? data : data.orders || []
  return list.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
}

export async function placeOrder({ userId, items, promoCode, note, paymentMethod = 'cod' }) {
  const products = await fetchProducts()
  const summary = computeCartSummary(items, products, promoCode)
  const isQr = paymentMethod === 'sepay_qr'
  const tempSuffix = Date.now().toString(36).toUpperCase().slice(-6)
  const paymentCode = isQr ? `DH${tempSuffix}` : ''

  const order = await requestJson(`${API_BASE_URL}/orders`, {
    method: 'POST',
    body: JSON.stringify({
      userId,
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
  return order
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
