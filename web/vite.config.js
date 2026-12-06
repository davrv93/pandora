import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// Se sirve en https://jmd-learn.online/pandora/ ; la API vive en /pandora/api/ (ver ../docs/CONTRATO_API.md).
export default defineConfig({
  base: '/pandora/',
  plugins: [preact()],
  server: { port: 5191, fs: { allow: ['..'] }, proxy: { '/pandora/api': 'http://127.0.0.1:18810' } },
  build: { target: 'es2019', cssCodeSplit: true, sourcemap: false },
});
