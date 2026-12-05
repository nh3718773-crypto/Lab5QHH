import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      '/api/sepay-webhook': {
        target: 'http://localhost:3002',
        changeOrigin: true,
      },
      '/api/sepay-events': {
        target: 'http://localhost:3002',
        changeOrigin: true,
      },
      '/api': {
        target: process.env.AUTH_API_TARGET || 'http://localhost:3001',
        changeOrigin: true,
      },
      '/sepay-api': {
        target: 'https://userapi.sepay.vn',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/sepay-api/, '/v2'),
      },
    },
  },
})
