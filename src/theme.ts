import '@fontsource/gloria-hallelujah/latin-400.css'
import { createSystem, defaultConfig, defineConfig } from '@chakra-ui/react'

const config = defineConfig({
  globalCss: {
    html: { colorPalette: 'terracotta' },
  },
  theme: {
    tokens: {
      colors: {
        gray: {
          50: { value: '{colors.taupe.50}' },
          100: { value: '{colors.taupe.100}' },
          200: { value: '{colors.taupe.200}' },
          300: { value: '{colors.taupe.300}' },
          400: { value: '{colors.taupe.400}' },
          500: { value: '{colors.taupe.500}' },
          600: { value: '{colors.taupe.600}' },
          700: { value: '{colors.taupe.700}' },
          800: { value: '{colors.taupe.800}' },
          900: { value: '{colors.taupe.900}' },
          950: { value: '{colors.taupe.950}' },
        },
        taupe: {
          50: { value: 'oklch(98.6% 0.002 67.8)' },
          100: { value: 'oklch(96% 0.002 17.2)' },
          200: { value: 'oklch(92.2% 0.005 34.3)' },
          300: { value: 'oklch(86.8% 0.007 39.5)' },
          400: { value: 'oklch(71.4% 0.014 41.2)' },
          500: { value: 'oklch(54.7% 0.021 43.1)' },
          600: { value: 'oklch(43.8% 0.017 39.3)' },
          700: { value: 'oklch(36.7% 0.016 35.7)' },
          800: { value: 'oklch(26.8% 0.011 36.5)' },
          900: { value: 'oklch(21.4% 0.009 43.1)' },
          950: { value: 'oklch(14.7% 0.004 49.3)' },
        },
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
