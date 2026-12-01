import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

// 版本号唯一来源：version.json
const { version } = JSON.parse(
  readFileSync(new URL('./version.json', import.meta.url), 'utf-8')
) as { version: string };

export default defineConfig({
  base: './',
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(version)
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
