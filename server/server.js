import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import nodemailer from 'nodemailer'
import { calculateOrderTotals, PRODUCTS, PROMO_CODES } from './catalog.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ENV_PATH = path.join(__dirname, '.env')
const DATA_DIR = path.join(__dirname, 'data')
const USERS_FILE = path.join(DATA_DIR, 'users.json')
const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json')
const CARTS_FILE = path.join(DATA_DIR, 'carts.json')
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json')

function refreshEnv() {
  if (fs.existsSync(ENV_PATH)) {
    dotenv.config({ path: ENV_PATH, override: true })
  }
}

refreshEnv()

const PORT = Number(process.env.AUTH_PORT || process.env.PORT) || 3001
const OTP_TTL_MS = 5 * 60 * 1000
const RESEND_COOLDOWN_MS = 25 * 1000
const MAX_OTP_ATTEMPTS = 5
const AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || 'technologia-lab5-secret-key'

const otpStore = new Map()

/**
 * Tạo token xác thực dạng HMAC-SHA256 cho người dùng sau khi đăng nhập/đăng ký.
 */
function createAuthToken(user) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      name: user.fullName,
      iat: Date.now(),
    }),
  ).toString('base64url')
  const signature = crypto
    .createHmac('sha256', AUTH_TOKEN_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url')
  return `${header}.${payload}.${signature}`
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function readJsonFile(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback
    const raw = fs.readFileSync(filePath, 'utf8')
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeJsonFile(filePath, data) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8')
}

function readUsers() {
  return readJsonFile(USERS_FILE, [])
}

function writeUsers(users) {
  writeJsonFile(USERS_FILE, users)
}

function readProducts() {
  const saved = readJsonFile(PRODUCTS_FILE, null)
  if (Array.isArray(saved)) return saved
  writeJsonFile(PRODUCTS_FILE, PRODUCTS)
  return PRODUCTS
}

function writeProducts(products) {
  writeJsonFile(PRODUCTS_FILE, products)
}

function sanitizeProductPayload(body, existing = null) {
  const name = String(body?.name ?? existing?.name ?? '').trim()
  const category = String(body?.category ?? existing?.category ?? '').trim()
  const description = String(body?.description ?? existing?.description ?? '').trim()
  const badge = String(body?.badge ?? existing?.badge ?? '').trim()
  const imageUrl = String(body?.imageUrl ?? existing?.imageUrl ?? '/images/products/prod-1.jpg').trim()
  const price = Math.round(Number(body?.price ?? existing?.price ?? 0))
  const originalPriceRaw = body?.originalPrice ?? existing?.originalPrice ?? 0
  const originalPrice = originalPriceRaw ? Math.round(Number(originalPriceRaw)) : 0
  const stock = Math.max(0, Math.floor(Number(body?.stock ?? existing?.stock ?? 0)))

  if (!name) return { error: 'Vui lòng nhập tên sản phẩm.' }
  if (!category) return { error: 'Vui lòng nhập danh mục sản phẩm.' }
  if (!Number.isFinite(price) || price <= 0) return { error: 'Giá bán phải lớn hơn 0.' }
  if (!Number.isFinite(stock) || stock < 0) return { error: 'Số lượng kho không hợp lệ.' }

  return {
    product: {
      id: existing?.id || `prod-${Date.now()}`,
      name,
      category,
      price,
      originalPrice: originalPrice > price ? originalPrice : 0,
      stock,
      badge,
      accent: existing?.accent || 'indigo',
      imageUrl: imageUrl || '/images/products/prod-1.jpg',
      description: description || 'Sản phẩm công nghệ chính hãng tại Technologia.',
    },
  }
}

function toPublicUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || '',
    address: user.address || '',
    provider: user.provider || 'local',
    avatarUrl: user.avatarUrl || '',
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

function verifyPassword(password, storedHash) {
  const [salt, originalHex] = String(storedHash || '').split(':')
  if (!salt || !originalHex) return false
  const derived = crypto.scryptSync(password, salt, 64)
  const original = Buffer.from(originalHex, 'hex')
  if (derived.length !== original.length) return false
  return crypto.timingSafeEqual(derived, original)
}

function isGmailConfigured() {
  refreshEnv()
  const user = (process.env.GMAIL_USER || '').trim()
  const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '')
  if (!user || !pass) return false
  if (user === 'your-email@gmail.com' || pass === 'your-16-char-app-password') return false
  return true
}

function createMailTransporter() {
  const user = process.env.GMAIL_USER.trim()
  const pass = process.env.GMAIL_APP_PASSWORD.replace(/\s+/g, '')
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  })
}

async function sendOtpEmail({ to, fullName, otp }) {
  const transporter = createMailTransporter()
  const sender = process.env.GMAIL_USER.trim()

  await transporter.sendMail({
    from: `"Technologia" <${sender}>`,
    to,
    subject: `[Technologia] Mã OTP đặt lại mật khẩu: ${otp}`,
    text: [
      `Xin chào ${fullName || to},`,
      '',
      `Mã OTP đặt lại mật khẩu của bạn là: ${otp}`,
      'Mã này có hiệu lực trong 5 phút. Tuyệt đối không chia sẻ mã cho bất kỳ ai.',
      '',
      'Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này.',
    ].join('\n'),
    html: `
      <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 14px; background: #ffffff; color: #0f172a;">
        <h2 style="margin: 0 0 12px; color: #4f46e5;">Đặt lại mật khẩu</h2>
        <p style="margin: 0 0 16px; line-height: 1.5;">Xin chào <strong>${fullName || to}</strong>,</p>
        <p style="margin: 0 0 16px; line-height: 1.5;">Bạn vừa yêu cầu đặt lại mật khẩu. Vui lòng nhập mã OTP 6 chữ số bên dưới:</p>
        <div style="margin: 20px 0; padding: 16px; text-align: center; background: #eef2ff; border: 1px dashed #818cf8; border-radius: 12px;">
          <span style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #4338ca;">${otp}</span>
        </div>
        <p style="margin: 0 0 8px; font-size: 13.5px; color: #475569;">Mã OTP có hiệu lực trong <strong>5 phút</strong>.</p>
        <p style="margin: 0; font-size: 13px; color: #64748b;">Nếu bạn không yêu cầu thao tác này, hãy bỏ qua email này.</p>
      </div>
    `,
  })
}

function getValidOtpRecord(email) {
  const record = otpStore.get(email)
  if (!record) {
    return { error: 'Phiên OTP không tồn tại. Vui lòng gửi lại mã.' }
  }
  if (Date.now() > record.expiresAt) {
    otpStore.delete(email)
    return { error: 'Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới.' }
  }
  return { record }
}

export function createApp() {
  const app = express()
  app.use(cors())
  app.use(express.json())

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      gmailConfigured: isGmailConfigured(),
    })
  })

  app.post('/api/auth/register', (req, res) => {
    const fullName = String(req.body?.fullName || '').trim()
    const email = normalizeEmail(req.body?.email)
    const password = String(req.body?.password || '')

    if (!fullName || !email || !password) {
      return res.status(400).json({ error: 'Vui lòng điền đầy đủ thông tin.' })
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Email không hợp lệ.' })
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Mật khẩu phải có ít nhất 6 ký tự.' })
    }

    const users = readUsers()
    if (users.some((u) => u.email === email)) {
      return res.status(409).json({ error: 'Email này đã được đăng ký.' })
    }

    const newUser = {
      id: Date.now().toString(),
      fullName,
      email,
      passwordHash: hashPassword(password),
      provider: 'local',
      avatarUrl: '',
    }

    users.push(newUser)
    writeUsers(users)

    return res.status(201).json({
      user: toPublicUser(newUser),
      token: createAuthToken(newUser),
    })
  })

  app.post('/api/auth/login', (req, res) => {
    const email = normalizeEmail(req.body?.email)
    const password = String(req.body?.password || '')

    if (!email || !password) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ email và mật khẩu.' })
    }

    const users = readUsers()
    const user = users.find((u) => u.email === email)
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng.' })
    }

    return res.json({
      user: toPublicUser(user),
      token: createAuthToken(user),
    })
  })

  app.patch('/api/auth/profile', (req, res) => {
    const userId = String(req.body?.userId || '').trim()
    const email = normalizeEmail(req.body?.email)
    const fullName = String(req.body?.fullName || '').trim()
    const phone = String(req.body?.phone || '').trim()
    const address = String(req.body?.address || '').trim()
    const avatarUrl = String(req.body?.avatarUrl || '').trim()

    if (!fullName) {
      return res.status(400).json({ error: 'Họ và tên không được để trống.' })
    }

    const users = readUsers()
    const index = users.findIndex(
      (u) => (userId && String(u.id) === userId) || (email && u.email === email),
    )

    if (index === -1) {
      return res.status(404).json({ error: 'Không tìm thấy thông tin tài khoản.' })
    }

    users[index] = {
      ...users[index],
      fullName,
      phone,
      address,
      avatarUrl: avatarUrl || users[index].avatarUrl || '',
    }
    writeUsers(users)

    return res.json({
      user: toPublicUser(users[index]),
    })
  })

  app.post('/api/auth/social', (req, res) => {
    const provider = req.body?.provider === 'facebook' ? 'facebook' : 'google'
    const fullName = String(req.body?.fullName || '').trim()
    const email = normalizeEmail(req.body?.email)
    const avatarUrl = String(req.body?.avatarUrl || '').trim()

    if (!fullName || !email || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Thông tin tài khoản mạng xã hội không hợp lệ.' })
    }

    const users = readUsers()
    let user = users.find((u) => u.email === email)

    if (!user) {
      user = {
        id: Date.now().toString(),
        fullName,
        email,
        passwordHash: null,
        provider,
        avatarUrl,
      }
      users.push(user)
      writeUsers(users)
    } else {
      let changed = false
      if (!user.provider) {
        user.provider = provider
        changed = true
      }
      if (avatarUrl && user.avatarUrl !== avatarUrl) {
        user.avatarUrl = avatarUrl
        changed = true
      }
      if (changed) {
        writeUsers(users)
      }
    }

    return res.json({
      user: toPublicUser(user),
      token: createAuthToken(user),
    })
  })

  app.patch('/api/auth/profile', (req, res) => {
    const userId = String(req.body?.userId || '').trim()
    const email = normalizeEmail(req.body?.email)
    const fullName = String(req.body?.fullName || '').trim()
    const phone = String(req.body?.phone || '').trim()
    const address = String(req.body?.address || '').trim()
    const avatarUrl = String(req.body?.avatarUrl || '').trim()

    if (!fullName) {
      return res.status(400).json({ error: 'Họ và tên không được để trống.' })
    }

    const users = readUsers()
    const index = users.findIndex(
      (u) => (userId && String(u.id) === userId) || (email && u.email === email),
    )

    if (index === -1) {
      return res.status(404).json({ error: 'Không tìm thấy thông tin tài khoản.' })
    }

    users[index] = {
      ...users[index],
      fullName,
      phone,
      address,
      avatarUrl: avatarUrl || users[index].avatarUrl || '',
    }
    writeUsers(users)

    return res.json({
      user: toPublicUser(users[index]),
    })
  })

  app.post('/api/auth/forgot-password', async (req, res) => {
    const email = normalizeEmail(req.body?.email)
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Vui lòng nhập email hợp lệ.' })
    }

    const users = readUsers()
    const user = users.find((u) => u.email === email)
    if (!user) {
      return res.status(404).json({ error: 'Email này chưa được đăng ký tài khoản.' })
    }

    if (!isGmailConfigured()) {
      return res.status(503).json({
        error:
          'Chưa cấu hình GMAIL_USER và GMAIL_APP_PASSWORD trong server/.env để gửi email thật.',
      })
    }

    const existing = otpStore.get(email)
    if (existing && Date.now() - existing.lastSentAt < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt)) / 1000)
      return res.status(429).json({ error: `Vui lòng đợi ${waitSec}s trước khi gửi lại OTP.` })
    }

    const otp = String(crypto.randomInt(100000, 1000000))
    otpStore.set(email, {
      otp,
      expiresAt: Date.now() + OTP_TTL_MS,
      verified: false,
      attempts: 0,
      lastSentAt: Date.now(),
    })

    try {
      await sendOtpEmail({ to: email, fullName: user.fullName, otp })
      return res.json({
        ok: true,
        message: `Đã gửi mã OTP tới ${email}. Vui lòng kiểm tra hộp thư.`,
      })
    } catch (err) {
      otpStore.delete(email)
      console.error('Send mail error:', err.message)
      return res.status(500).json({
        error:
          'Gửi email thất bại. Kiểm tra lại GMAIL_USER và GMAIL_APP_PASSWORD trong server/.env.',
      })
    }
  })

  app.post('/api/auth/verify-otp', (req, res) => {
    const email = normalizeEmail(req.body?.email)
    const otp = String(req.body?.otp || '').trim()

    if (!email || otp.length !== 6) {
      return res.status(400).json({ error: 'Vui lòng nhập đủ 6 chữ số OTP.' })
    }

    const { record, error } = getValidOtpRecord(email)
    if (error) {
      return res.status(400).json({ error })
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      otpStore.delete(email)
      return res.status(429).json({ error: 'Nhập sai OTP quá nhiều lần. Vui lòng gửi lại mã mới.' })
    }

    if (otp !== record.otp) {
      record.attempts += 1
      return res.status(400).json({ error: 'Mã OTP không chính xác.' })
    }

    record.verified = true
    return res.json({ ok: true })
  })

  app.post('/api/auth/reset-password', (req, res) => {
    const email = normalizeEmail(req.body?.email)
    const otp = String(req.body?.otp || '').trim()
    const newPassword = String(req.body?.newPassword || '')

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' })
    }

    const { record, error } = getValidOtpRecord(email)
    if (error) {
      return res.status(400).json({ error })
    }

    if (!record.verified || otp !== record.otp) {
      return res.status(400).json({ error: 'Vui lòng xác thực mã OTP hợp lệ trước khi đặt lại mật khẩu.' })
    }

    const users = readUsers()
    const index = users.findIndex((u) => u.email === email)
    if (index === -1) {
      return res.status(404).json({ error: 'Không tìm thấy tài khoản tương ứng.' })
    }

    users[index] = {
      ...users[index],
      passwordHash: hashPassword(newPassword),
    }
    writeUsers(users)
    otpStore.delete(email)

    return res.json({ ok: true, email })
  })

  app.get('/api/products', (_req, res) => {
    res.json({ products: readProducts(), promoCodes: Object.keys(PROMO_CODES) })
  })

  app.post('/api/products', (req, res) => {
    const { product, error } = sanitizeProductPayload(req.body)
    if (error) {
      return res.status(400).json({ error })
    }
    const products = readProducts()
    products.unshift(product)
    writeProducts(products)
    return res.status(201).json({ product })
  })

  const handleUpdateProduct = (req, res) => {
    const id = String(req.params?.id || '').trim()
    const products = readProducts()
    const index = products.findIndex((p) => p.id === id)
    if (index === -1) {
      return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' })
    }
    const { product, error } = sanitizeProductPayload(req.body, products[index])
    if (error) {
      return res.status(400).json({ error })
    }
    products[index] = product
    writeProducts(products)
    return res.json({ product })
  }

  app.put('/api/products/:id', handleUpdateProduct)
  app.patch('/api/products/:id', handleUpdateProduct)

  app.delete('/api/products/:id', (req, res) => {
    const id = String(req.params?.id || '').trim()
    const products = readProducts()
    const next = products.filter((p) => p.id !== id)
    if (next.length === products.length) {
      return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' })
    }
    writeProducts(next)
    return res.json({ ok: true, id })
  })

  app.get('/api/cart', (req, res) => {
    const userId = String(req.query?.userId || '').trim()
    if (!userId) {
      return res.status(400).json({ error: 'Thiếu userId.' })
    }
    const carts = readJsonFile(CARTS_FILE, {})
    return res.json({ items: Array.isArray(carts[userId]) ? carts[userId] : [] })
  })

  app.put('/api/cart', (req, res) => {
    const userId = String(req.body?.userId || '').trim()
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : []
    if (!userId) {
      return res.status(400).json({ error: 'Thiếu userId.' })
    }

    const { items } = calculateOrderTotals(rawItems, '', readProducts())
    const sanitized = items.map(({ productId, quantity }) => ({ productId, quantity }))

    const carts = readJsonFile(CARTS_FILE, {})
    carts[userId] = sanitized
    writeJsonFile(CARTS_FILE, carts)

    return res.json({ items: sanitized })
  })

  app.get('/api/orders', (req, res) => {
    const userId = String(req.query?.userId || '').trim()
    if (!userId) {
      return res.status(400).json({ error: 'Thiếu userId.' })
    }
    const ordersByUser = readJsonFile(ORDERS_FILE, {})
    return res.json({ orders: Array.isArray(ordersByUser[userId]) ? ordersByUser[userId] : [] })
  })

  app.post('/api/orders', (req, res) => {
    const userId = String(req.body?.userId || '').trim()
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : []
    const promoCode = String(req.body?.promoCode || '').trim().toUpperCase()
    const note = String(req.body?.note || '').trim()

    if (!userId) {
      return res.status(400).json({ error: 'Thiếu userId.' })
    }

    if (promoCode && !PROMO_CODES[promoCode]) {
      return res.status(400).json({ error: 'Mã giảm giá không hợp lệ.' })
    }

    const summary = calculateOrderTotals(rawItems, promoCode, readProducts())
    if (summary.items.length === 0) {
      return res.status(400).json({ error: 'Giỏ hàng đang trống.' })
    }

    const order = {
      id: `DH${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toISOString(),
      status: 'Đã xác nhận',
      note,
      ...summary,
    }

    const ordersByUser = readJsonFile(ORDERS_FILE, {})
    const existingOrders = Array.isArray(ordersByUser[userId]) ? ordersByUser[userId] : []
    ordersByUser[userId] = [order, ...existingOrders]
    writeJsonFile(ORDERS_FILE, ordersByUser)

    const carts = readJsonFile(CARTS_FILE, {})
    carts[userId] = []
    writeJsonFile(CARTS_FILE, carts)

    return res.status(201).json({ order })
  })

  return app
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename
if (isDirectRun) {
  const app = createApp()
  app.listen(PORT, () => {
    console.log(`Lab5QHH Auth API listening on http://localhost:${PORT}`)
    console.log(`Gmail SMTP configured: ${isGmailConfigured()}`)
  })
}
