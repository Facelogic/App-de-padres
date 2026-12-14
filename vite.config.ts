import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// "/api" is the backend: through this proxy (and vercel.json in production) the browser sees a
// single origin, so the session cookie is first-party (iPhone blocks third-party cookies).
const proxy = {
  '/api': { target: 'https://backend-silk-nine-54.vercel.app', changeOrigin: true },
};

// The version Cuenta shows, from package.json.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};
process.env.VITE_APP_VERSION = pkg.version;

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { port: 5200, proxy },
  preview: { port: 5201, proxy },
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
  },
});
