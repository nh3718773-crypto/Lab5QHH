import { spawn } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

const children = []
let shuttingDown = false

function isPortOpen(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host: '127.0.0.1' })
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => {
      resolve(false)
    })
  })
}

function startProcess(label, command, args, options = {}) {
  const proc = spawn(command, args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: options.shell || false,
  })
  children.push(proc)

  proc.on('error', (err) => {
    console.error(`[${label}] Không thể khởi chạy:`, err.message)
  })

  proc.on('exit', (code) => {
    if (!shuttingDown && code && code !== 0) {
      console.error(`[${label}] Đã dừng với mã lỗi ${code}`)
    }
  })

  return proc
}

function shutdown(code = 0) {
  if (shuttingDown) return
  shuttingDown = true
  console.log('\nĐang dừng toàn bộ server...')
  for (const child of children) {
    if (!child.killed) {
      child.kill()
    }
  }
  process.exit(code)
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

const [dbRunning, webhookRunning, viteRunning] = await Promise.all([
  isPortOpen(3000),
  isPortOpen(3002),
  isPortOpen(5173),
])

if (dbRunning) {
  console.log('[JSON Server] Đang chạy sẵn tại http://localhost:3000')
} else {
  console.log('[JSON Server] Đang khởi động tại http://localhost:3000 ...')
  startProcess('JSON Server', process.execPath, [
    path.join(rootDir, 'node_modules', 'json-server', 'lib', 'bin.js'),
    'db.json',
    '--port',
    '3000',
  ])
}

if (webhookRunning) {
  console.log('[SePay Webhook] Đang chạy sẵn tại http://localhost:3002/api/sepay-webhook')
} else {
  console.log('[SePay Webhook] Đang khởi động tại http://localhost:3002/api/sepay-webhook ...')
  startProcess('SePay Webhook', process.execPath, [
    path.join(rootDir, 'scripts', 'webhook.mjs'),
  ])
}

if (viteRunning) {
  console.log('[Vite] Đang chạy sẵn tại http://localhost:5173')
} else {
  console.log('[Vite] Đang khởi động tại http://localhost:5173 ...')
  startProcess('Vite', process.execPath, [
    path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js'),
  ])
}

console.log('[Cloudflared] Đang mở tunnel tới http://localhost:3002 ...')
const cfProc = startProcess(
  'Cloudflared',
  'cloudflared',
  ['tunnel', '--url', 'http://localhost:3002'],
  { shell: true },
)
cfProc.on('error', () => {
  console.log('[Cloudflared] Chưa cài cloudflared. Cài bằng: winget install Cloudflare.cloudflared')
})
