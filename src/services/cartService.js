const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '')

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
  const data = await requestJson(`${API_BASE_URL}/carts?userId=${encodeURIComponent(userId)}`)
  return Array.isArray(data) ? data[0]?.items || [] : data.items || []
}

export async function saveCart(userId, items) {
  const existingList = await requestJson(
    `${API_BASE_URL}/carts?userId=${encodeURIComponent(userId)}`,
  )
  const existing = Array.isArray(existingList) ? existingList[0] : null

  if (existing?.id) {
    const updated = await requestJson(`${API_BASE_URL}/carts/${encodeURIComponent(existing.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ items }),
    })
    return updated.items || []
  }

  const created = await requestJson(`${API_BASE_URL}/carts`, {
    method: 'POST',
    body: JSON.stringify({ userId, items }),
  })
  return created.items || []
}

export async function fetchOrders(userId) {
  const data = await requestJson(`${API_BASE_URL}/orders?userId=${encodeURIComponent(userId)}`)
  const list = Array.isArray(data) ? data : data.orders || []
  return list.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
}

export async function placeOrder({ userId, items, promoCode, note }) {
  const products = await fetchProducts()
  const summary = computeCartSummary(items, products, promoCode)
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
      createdAt: new Date().toISOString(),
    }),
  })
  await saveCart(userId, [])
  return order
}
