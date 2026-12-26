import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The emulator launcher announces its ports, so tests can run beside `npm run dev`.
const emulators = {
  'import.meta.env.VITE_AUTH': JSON.stringify(process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9199'),
  'import.meta.env.VITE_FIRESTORE': JSON.stringify(process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8180'),
}

export default defineConfig({
  define: emulators,
  plugins: [react(), tailwindcss()],
  resolve: { alias: { re2js: fileURLToPath(new URL('./src/lib/no-re2js.ts', import.meta.url)) } },
  server: { port: 5180, strictPort: true },
  test: { testTimeout: 30_000 },
})
