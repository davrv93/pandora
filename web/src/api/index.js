// Elige el cliente: real, o el simulado con ?simulado=1 (o si /pandora/api/salud no responde en local).
import { clienteReal } from './cliente.js';

export let api = clienteReal;
export { ApiError } from './cliente.js';

const local = () => ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.hostname.endsWith('.local');

export async function iniciarApi() {
  const q = new URLSearchParams(location.search);
  if (q.get('simulado') === '1') sessionStorage.setItem('pandora.simulado', '1');
  if (q.get('simulado') === '0') sessionStorage.removeItem('pandora.simulado');
  let sim = sessionStorage.getItem('pandora.simulado') === '1';
  if (!sim && local()) {
    try {
      const c = new AbortController(); const t = setTimeout(() => c.abort(), 1500);
      const r = await fetch(import.meta.env.BASE_URL + 'api/salud', { signal: c.signal }); clearTimeout(t);
      const tipo = r.headers.get('content-type') || '';
      if (!r.ok || !tipo.includes('json')) sim = true;
    } catch { sim = true; }
  }
  if (sim) api = (await import('./simulado.js')).clienteSimulado;
  return api;
}
