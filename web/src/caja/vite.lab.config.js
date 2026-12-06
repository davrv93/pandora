// Build de prueba solo para medir tamaños (no es parte de la app): npx vite build --config src/caja/vite.lab.config.js
// Compila Mime y Caja como biblioteca con preact y gsap externos y deja ogl dentro del trozo perezoso.
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { resolve } from 'node:path';

export default defineConfig({
  root: resolve(import.meta.dirname, '../..'),
  plugins: [preact()],
  build: {
    outDir: process.env.SALIDA || '/private/tmp/pandora-medida',
    emptyOutDir: true,
    target: 'es2019',
    minify: true,
    lib: { entry: { Mime: 'src/mime/Mime.jsx', Caja: 'src/caja/Caja.jsx' }, formats: ['es'] },
    rollupOptions: { external: ['preact', 'preact/hooks', 'preact/jsx-runtime', 'gsap'] },
  },
});
