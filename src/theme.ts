import { createSystem, defaultConfig, defineConfig } from '@chakra-ui/react'

const config = defineConfig({
  globalCss: {
    html: { colorPalette: 'terracotta' },
  },
  theme: {
    tokens: {
      colors: {
        terracotta: {
          50: { value: '#fdf5f1' },
          100: { value: '#fae5dc' },
          200: { value: '#f4cbb9' },
          300: { value: '#eda689' },
          400: { value: '#df8060' },
          500: { value: '#ca6041' },
          600: { value: '#b04d32' },
          700: { value: '#933f2c' },
          800: { value: '#723326' },
          900: { value: '#50261e' },
          950: { value: '#2e1510' },
        },
      },
    },
    semanticTokens: {
      colors: {
        terracotta: {
          contrast: { value: { _light: 'white', _dark: '#20100c' } },
          fg: {
            value: {
              _light: '{colors.terracotta.700}',
              _dark: '{colors.terracotta.300}',
            },
          },
          subtle: {
            value: {
              _light: '{colors.terracotta.100}',
              _dark: '{colors.terracotta.900}',
            },
          },
          muted: {
            value: {
              _light: '{colors.terracotta.200}',
              _dark: '{colors.terracotta.800}',
            },
          },
          emphasized: {
            value: {
              _light: '{colors.terracotta.300}',
              _dark: '{colors.terracotta.700}',
            },
          },
          solid: {
            value: {
              _light: '{colors.terracotta.700}',
              _dark: '{colors.terracotta.300}',
            },
          },
          focusRing: {
            value: {
              _light: '{colors.terracotta.700}',
              _dark: '{colors.terracotta.300}',
            },
          },
          border: {
            value: {
              _light: '{colors.terracotta.700}',
              _dark: '{colors.terracotta.300}',
            },
          },
        },
      },
    },
  },
})

export const system = createSystem(defaultConfig, config)
