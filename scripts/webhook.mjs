import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

function loadEnvFile() {
  const envPath = path.join(rootDir, '.env')
  if (!fs.existsSync(envPath)) return {}
  const env = {}
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const idx = trimmed.indexOf('=')
    if (idx === -1) continue
    const key = trimmed.slice(0, idx).trim()
    const val = trimmed.slice(idx + 1).trim()
    env[key] = val
  }
  return env
}

const envVars = { ...loadEnvFile(), ...process.env }
const WEBHOOK_PORT = Number(envVars.SEPAY_WEBHOOK_PORT) || 3002
const JSON_SERVER_URL = (envVars.JSON_SERVER_URL || 'http://localhost:3000').replace(/\/+$/, '')
const WEBHOOK_API_KEY = (envVars.SEPAY_WEBHOOK_API_KEY || envVars.VITE_SEPAY_WEBHOOK_API_KEY || '').trim()

const sseClients = new Set()

function broadcastOrderPaid(order) {
  const payload = `event: order-paid\ndata: ${JSON.stringify(order)}\n\n`
  for (const clientRes of sseClients) {
    try {
      clientRes.write(payload)
    } catch {
      sseClients.delete(clientRes)
    }
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  })
  res.end(JSON.stringify(payload))
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > 1e6) {
        reject(new Error('Payload too large'))
      }
    })
    req.on('end', () => resolve(raw))
    req.on('error', reject)
  })
}

async function handleSepayWebhook(req, res) {
  if (WEBHOOK_API_KEY) {
    const authHeader = String(req.headers.authorization || '').trim()
    const expected = `Apikey ${WEBHOOK_API_KEY}`
    if (authHeader !== expected && authHeader !== `Bearer ${WEBHOOK_API_KEY}`) {
      sendJson(res, 401, { success: false, message: 'Invalid webhook API key' })
      return
    }
  }

  let body
  try {
    const raw = await readBody(req)
    body = raw ? JSON.parse(raw) : {}
  } catch {
    sendJson(res, 400, { success: false, message: 'Invalid JSON body' })
    return
  }

  // SePay webhook payload fields:
  // id, gateway, transactionDate, accountNumber, code, content, transferType, transferAmount, referenceCode
  if (body.transferType && body.transferType !== 'in') {
    sendJson(res, 200, { success: true, ignored: true, reason: 'Not an incoming transfer' })
    return
  }

  const transferAmount = Math.round(Number(body.transferAmount ?? body.amount_in ?? 0))
  const textToMatch = `${body.code || ''} ${body.content || ''} ${body.description || ''}`.toUpperCase()

  if (!transferAmount || !textToMatch.trim()) {
    sendJson(res, 400, { success: false, message: 'Missing transferAmount or content/code' })
    return
  }

  const ordersRes = await fetch(`${JSON_SERVER_URL}/orders`)
  if (!ordersRes.ok) {
    sendJson(res, 502, { success: false, message: 'Cannot reach json-server orders' })
    return
  }

  const orders = await ordersRes.json()
  const matchedOrder = (Array.isArray(orders) ? orders : []).find((order) => {
    if (order.paymentMethod !== 'sepay_qr' || order.paymentStatus === 'paid') return false
    const code = String(order.paymentCode || '').trim().toUpperCase()
    const expectedAmount = Math.round(Number(order.total) || 0)
    return code && textToMatch.includes(code) && transferAmount >= expectedAmount
  })

  if (!matchedOrder) {
    sendJson(res, 200, {
      success: true,
      matched: false,
      message: 'No pending QR order matched this transaction',
    })
    return
  }

  const paidAt = new Date().toISOString()
  const patchRes = await fetch(`${JSON_SERVER_URL}/orders/${encodeURIComponent(matchedOrder.id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      status: 'Đã thanh toán',
      paymentStatus: 'paid',
      paidAt,
      sepayTransactionId: body.id ? String(body.id) : '',
      sepayReference: body.referenceCode || '',
    }),
  })

  if (!patchRes.ok) {
    sendJson(res, 502, { success: false, message: 'Failed to update order in db.json' })
    return
  }

  const updatedOrder = await patchRes.json()

  // Save payment history into db.json -> payments
  await fetch(`${JSON_SERVER_URL}/payments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderId: matchedOrder.id,
      userId: matchedOrder.userId,
      paymentCode: matchedOrder.paymentCode,
      amount: transferAmount,
      gateway: body.gateway || 'SePay',
      method: 'sepay_webhook',
      status: 'paid',
      transactionId: body.id ? String(body.id) : '',
      referenceNumber: body.referenceCode || '',
      content: body.content || '',
      paidAt,
    }),
  })

  console.log(`[SePay Webhook] Đã xác nhận đơn #${matchedOrder.id} (${matchedOrder.paymentCode}) - ${transferAmount}đ`)
  broadcastOrderPaid(updatedOrder)
  sendJson(res, 200, { success: true, matched: true, order: updatedOrder })
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {})
    return
  }

  const url = new URL(req.url || '/', `http://localhost:${WEBHOOK_PORT}`)

  if (req.method === 'GET' && url.pathname === '/health') {
    sendJson(res, 200, { ok: true, jsonServer: JSON_SERVER_URL })
    return
  }

  if (req.method === 'GET' && url.pathname === '/api/sepay-events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    })
    res.write(': connected\n\n')
    sseClients.add(res)
    req.on('close', () => {
      sseClients.delete(res)
    })
    return
  }

  if (req.method === 'POST' && url.pathname === '/api/sepay-webhook') {
    try {
      await handleSepayWebhook(req, res)
    } catch (err) {
      console.error('[SePay Webhook Error]', err)
      sendJson(res, 500, { success: false, message: err?.message || 'Internal server error' })
    }
    return
  }

  sendJson(res, 404, { success: false, message: 'Not found' })
})

server.listen(WEBHOOK_PORT, () => {
  console.log(`SePay Webhook server đang chạy tại http://localhost:${WEBHOOK_PORT}/api/sepay-webhook`)
  console.log(`Lưu dữ liệu vào json-server: ${JSON_SERVER_URL}`)
})
