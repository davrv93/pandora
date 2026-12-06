// E8-A1 · Publicar: Web Share Level 2 con archivo, y los respaldos (descargar, enlace de 24 h, QR, WhatsApp).
// La hoja de compartir exige un gesto reciente: el archivo se baja al abrir la pantalla y compartir() solo llama a share().

export async function bajarArchivo(url, nombre, mime) {
  const r = await fetch(url, { credentials: 'same-origin' });
  if (!r.ok) throw new Error('No se pudo preparar el archivo');
  const b = await r.blob();
  return new File([b], nombre, { type: mime || b.type });
}
export const extension = (mime) => (/mp4/.test(mime) ? 'mp4' : /webm/.test(mime) ? 'webm' : /png/.test(mime) ? 'png' : /jpe?g/.test(mime) ? 'jpg' : 'bin');

// 'archivo' si el sistema puede compartir ese archivo; 'enlace' si solo comparte texto/enlace; 'no' si no hay hoja del sistema.
export function capacidad(archivo) {
  try { if (archivo && navigator.canShare && navigator.canShare({ files: [archivo] })) return 'archivo'; } catch { /* sigue */ }
  return navigator.share ? 'enlace' : 'no';
}
export const dentroDeRed = () => /FBAN|FBAV|Instagram|Line\/|MicroMessenger|TikTok|musical_ly/i.test(navigator.userAgent);

// true si se compartió, false si la persona cerró la hoja.
export async function compartir(archivo, texto, titulo = 'Pandora') {
  try { await navigator.share({ files: [archivo], text: texto, title: titulo }); return true; }
  catch (e) { if (e && e.name === 'AbortError') return false; throw e; }
}
export function descargar(archivo, nombre) {
  const u = URL.createObjectURL(archivo), a = document.createElement('a');
  a.href = u; a.download = nombre || archivo.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
export async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch { /* sin permiso o sin HTTPS: respaldo */ }
  const t = document.createElement('textarea'); t.value = texto; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;top:0';
  document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* nada */ } t.remove(); return ok;
}
export const enlaceAbsoluto = (ruta) => new URL(ruta, location.href).href;
export const waMe = (texto, enlace) => 'https://wa.me/?text=' + encodeURIComponent(texto + (enlace ? ' ' + enlace : ''));
export const REDES = [
  { id: 'whatsapp', nombre: 'WhatsApp' },
  { id: 'instagram', nombre: 'Instagram', url: 'https://www.instagram.com/' },
  { id: 'facebook', nombre: 'Facebook', url: 'https://www.facebook.com/' },
  { id: 'tiktok', nombre: 'TikTok', url: 'https://www.tiktok.com/upload' },
];
