import react from '@vitejs/plugin-react';
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [swc.vite({ module: { type: 'es6' } })],
        test: {
          name: 'node',
          include: ['server/**/*.{spec,e2e-spec}.ts', 'shared/**/*.test.ts'],
          testTimeout: 20000,
          hookTimeout: 60000,
        },
      },
      {
        plugins: [react()],
        define: { __BUILD_TIME__: JSON.stringify('2026-01-01T00:00:00Z') },
        test: {
          name: 'frontend',
          include: ['frontend/src/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          globals: true,
          setupFiles: ['./frontend/src/setupTests.ts'],
          css: false,
        },
      },
    ],
  },
});
