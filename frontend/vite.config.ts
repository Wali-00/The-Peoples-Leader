import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { keepProgress } from './tools/keepProgress.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), keepProgress()],
  // the browser keeps the progress of the player for this address only: another port would begin anew
  server: { port: 5173, strictPort: true },
})
