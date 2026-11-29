import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const DEV_SERVER_PORT = 5173;
const API_TARGET = process.env.API_TARGET ?? 'http://localhost:3000';
const BUILD_TIME = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

export default defineConfig({
  plugins: [react()],
  define: { __BUILD_TIME__: JSON.stringify(BUILD_TIME) },
  cacheDir: '../node_modules/.vite',
  server: { port: DEV_SERVER_PORT, proxy: { '/api': API_TARGET } },
});
