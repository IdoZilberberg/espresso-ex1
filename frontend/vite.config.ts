import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const DEV_SERVER_PORT = 5173;
const API_TARGET = process.env.API_TARGET ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  cacheDir: '../node_modules/.vite',
  server: { port: DEV_SERVER_PORT, proxy: { '/api': API_TARGET } },
});
