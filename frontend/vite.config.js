import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Proxy all /chat, /schedule_appointments, etc. to the FastAPI backend
      '/chat': {
        target: 'http://127.0.0.1:4444',
        changeOrigin: true,
      },
      '/voice-chat': {
        target: 'http://127.0.0.1:4444',
        changeOrigin: true,
      },
      '/schedule_appointments': {
        target: 'http://127.0.0.1:4444',
        changeOrigin: true,
      },
      '/cancel_appointment': {
        target: 'http://127.0.0.1:4444',
        changeOrigin: true,
      },
      '/list_appointments': {
        target: 'http://127.0.0.1:4444',
        changeOrigin: true,
      },
      '/whatsapp': {
        target: 'http://127.0.0.1:4444',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    minify: 'esbuild',
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
        },
      },
    },
  },
})
