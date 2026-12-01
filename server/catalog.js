export const PRODUCTS = [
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

export const PROMO_CODES = {
  GIAM10: { type: 'percent', value: 10, label: 'Giảm 10% giá trị đơn hàng' },
  GIAM50K: { type: 'fixed', value: 50000, label: 'Giảm trực tiếp 50.000₫' },
  FREESHIP: { type: 'freeship', value: 0, label: 'Miễn phí vận chuyển' },
}

export const SHIPPING_FEE = 30000
export const FREE_SHIPPING_THRESHOLD = 1000000

export function calculateOrderTotals(items, promoCode = '', productsList = PRODUCTS) {
  const catalogMap = new Map((productsList || PRODUCTS).map((p) => [p.id, p]))
  const normalizedItems = []
  let subtotal = 0

  for (const rawItem of items || []) {
    const product = catalogMap.get(rawItem?.productId)
    const qty = Math.max(0, Math.floor(Number(rawItem?.quantity) || 0))
    if (!product || qty <= 0) continue

    const clampedQty = Math.min(qty, product.stock)
    const lineTotal = product.price * clampedQty
    subtotal += lineTotal
    normalizedItems.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      quantity: clampedQty,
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

  return {
    items: normalizedItems,
    subtotal,
    discount,
    shippingFee,
    total,
    promoCode: promo ? normalizedCode : '',
    promoLabel: promo ? promo.label : '',
  }
}
