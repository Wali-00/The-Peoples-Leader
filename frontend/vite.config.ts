import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // the browser keeps the progress of the player for this address only: another port would begin anew
  server: { port: 5173, strictPort: true },
})
