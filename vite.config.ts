import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['pig-icon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: '이혀니 오락실',
        short_name: '이혀니 오락실',
        lang: 'ko',
        theme_color: '#F7A8C4',
        background_color: '#FFF6EC',
        display: 'standalone',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 번들에 들어간 Jua 글꼴(woff/woff2)과 돼지 소리(mp3), 체스 엔진(wasm), 라이선스 전문(txt)도 오프라인에서 쓸 수 있게 미리 저장한다
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff,woff2,mp3,wasm,txt}'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    globals: true,
    execArgv: ['--no-experimental-webstorage'],
    alias: {
      // 가상 모듈은 테스트에서 풀리지 않으므로 대역으로 바꾼다 (개별 테스트는 vi.mock으로 다시 덮어씀)
      'virtual:pwa-register/react': fileURLToPath(new URL('./src/test/pwaRegisterStub.ts', import.meta.url)),
    },
  },
})
