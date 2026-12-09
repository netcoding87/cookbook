import {
  defineConfig,
  minimal2023Preset,
} from '@vite-pwa/assets-generator/config'

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    // Match the opaque brand background of public/cookbook.svg so the
    // padded maskable and apple icons blend seamlessly with the mark.
    maskable: {
      sizes: [512],
      padding: 0.3,
      resizeOptions: { background: '#a6472c' },
    },
    apple: {
      sizes: [180],
      padding: 0.3,
      resizeOptions: { background: '#a6472c' },
    },
  },
  images: ['public/cookbook.svg'],
})
