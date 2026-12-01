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
  const data = await requestJson('/api/products')
  return data.products || []
}

export async function fetchCart(userId) {
  const data = await requestJson(`/api/cart?userId=${encodeURIComponent(userId)}`)
  return data.items || []
}

export async function saveCart(userId, items) {
  const data = await requestJson('/api/cart', {
    method: 'PUT',
    body: JSON.stringify({ userId, items }),
  })
  return data.items || []
}

export async function fetchOrders(userId) {
  const data = await requestJson(`/api/orders?userId=${encodeURIComponent(userId)}`)
  return data.orders || []
}

export async function placeOrder({ userId, items, promoCode, note }) {
  const data = await requestJson('/api/orders', {
    method: 'POST',
    body: JSON.stringify({ userId, items, promoCode, note }),
  })
  return data.order
}
