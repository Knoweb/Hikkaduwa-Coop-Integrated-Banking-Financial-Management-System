/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
  },
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    headers: {
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; connect-src 'self' ws: wss: http://143.198.211.244:8080 http://143.198.211.244; img-src 'self' data: blob:;",
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'X-XSS-Protection': '1; mode=block',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    },
    watch: {
      usePolling: true,
    },
    host: true,
    proxy: {
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://hmcs-api-gateway:8080',
        changeOrigin: true,
        secure: false,
      },
      '/v3/api-docs': {
        target: process.env.VITE_PROXY_TARGET || 'http://hmcs-api-gateway:8080',
        changeOrigin: true,
        secure: false,
      },
      '/swagger-ui': {
        target: process.env.VITE_PROXY_TARGET || 'http://hmcs-api-gateway:8080',
        changeOrigin: true,
        secure: false,
      },
      '/webjars': {
        target: process.env.VITE_PROXY_TARGET || 'http://hmcs-api-gateway:8080',
        changeOrigin: true,
        secure: false,
      }
    }
  },
  preview: {
    headers: {
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; connect-src 'self' ws: wss: http://143.198.211.244:8080 http://143.198.211.244; img-src 'self' data: blob:;",
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'X-XSS-Protection': '1; mode=block',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    },
    host: true,
    port: 5173
  }
})
