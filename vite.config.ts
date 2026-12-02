import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { port: 5200 },
  preview: { port: 5201 },
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
  },
});
