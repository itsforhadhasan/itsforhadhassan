import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.portfolio-data/**', '**/*.sqlite*'] } },
  build: {
    assetsInlineLimit: 32_768,
    rollupOptions: { input: ['index.html', 'admin/index.html', 'intro/index.html', 'victory-day/index.html'] },
  },
});
