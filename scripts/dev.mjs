import { spawn } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const API_PORT = Number(process.env.PORT) || 3001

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

const children = []

function shutdown(code = 0) {
  for (const child of children) {
    if (!child.killed) {
      child.kill()
    }
  }
  process.exit(code)
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

const backendAlreadyRunning = await isPortOpen(API_PORT)
if (!backendAlreadyRunning) {
  const serverProc = spawn(process.execPath, [path.join(rootDir, 'server', 'server.js')], {
    cwd: rootDir,
    stdio: 'inherit',
  })
  children.push(serverProc)
  serverProc.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`Backend server exited with code ${code}`)
    }
  })
} else {
  console.log(`Backend API already running on http://localhost:${API_PORT}`)
}

const viteProc = spawn(
  process.execPath,
  [path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js'), ...process.argv.slice(2)],
  {
    cwd: rootDir,
    stdio: 'inherit',
  },
)
children.push(viteProc)
viteProc.on('exit', (code) => shutdown(code ?? 0))

