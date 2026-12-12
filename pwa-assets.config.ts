import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    transparent: { ...minimal2023Preset.transparent, resizeOptions: { background: 'transparent' } },
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#FFF6EC' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#FFF6EC' } },
  },
  images: ['public/pig-icon.svg'],
})
