import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // One address for the page and the API, so the app also works through a preview or a tunnel.
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
  build: { target: 'es2022' },
});
