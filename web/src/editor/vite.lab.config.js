// Servidor y build de laboratorio del editor (no toca vite.config.js de la app).
//   dev:   node_modules/.bin/vite --config src/editor/vite.lab.config.js          → http://localhost:5193/laboratorio/editor.html
//   build: node_modules/.bin/vite build --config src/editor/vite.lab.config.js    → /private/tmp/pandora-editor-lab
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const web = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export default defineConfig({
  root: web,
  base: './',
  plugins: [preact()],
  server: { port: 5193, strictPort: true, host: '127.0.0.1', fs: { allow: [web, '/private/tmp'] } },
  resolve: { alias: process.env.MUXER_LAB ? { 'mp4-muxer': process.env.MUXER_LAB } : {} },
  build: { outDir: '/private/tmp/pandora-editor-lab', emptyOutDir: true, target: 'es2019', sourcemap: false, cssCodeSplit: true, rollupOptions: { input: resolve(web, 'laboratorio/editor.html') } },
});
