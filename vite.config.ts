import 'dotenv/config'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [nitro(), tanstackStart(), react()],
  resolve: { tsconfigPaths: true },
  server: { port: 5371 },
})
