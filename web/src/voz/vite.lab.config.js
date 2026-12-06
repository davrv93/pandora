// Build de laboratorio de Voz (no es el del shell). Dos modos:
//   node_modules/.bin/vite build -c src/voz/vite.lab.config.js                -> pagina laboratorio/voz.html en /private/tmp/pandora-voz-lab
//   VOZ_LIB=1 node_modules/.bin/vite build -c src/voz/vite.lab.config.js      -> solo el componente (preact externo) en /private/tmp/pandora-voz-lib, para medir el peso gz
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('../..', import.meta.url));
const lib = !!process.env.VOZ_LIB;

export default defineConfig({
  root: web,
  base: './',
  plugins: [preact()],
  server: { port: 5194, fs: { allow: [fileURLToPath(new URL('../../..', import.meta.url))] } },
  build: lib
    ? {
        target: 'es2019', outDir: '/private/tmp/pandora-voz-lib', emptyOutDir: true, sourcemap: false, cssCodeSplit: false,
        lib: { entry: fileURLToPath(new URL('./Voz.jsx', import.meta.url)), formats: ['es'], fileName: () => 'voz.js' },
        rollupOptions: { external: ['preact', 'preact/hooks', 'preact/jsx-runtime', 'preact/compat'] },
      }
    : {
        target: 'es2019', outDir: '/private/tmp/pandora-voz-lab', emptyOutDir: false, sourcemap: false,
        rollupOptions: { input: { voz: fileURLToPath(new URL('../../laboratorio/voz.html', import.meta.url)) } },
      },
});
