// Funciones del celular (Android) que no existen en el navegador.
// Se empaqueta con esbuild (npm run build) y genera nativo.js.
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { SendIntent } from 'send-intent';

export const esNativo = () => Capacitor.isNativePlatform();

// Guarda el texto en un archivo y abre "Compartir" (Drive, WhatsApp, correo, Archivos…).
export async function compartirArchivo(nombre, texto) {
  const { uri } = await Filesystem.writeFile({ path: nombre, data: texto, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: nombre, files: [uri], dialogTitle: 'Guardar copia de seguridad' });
}

// Imagen compartida desde otra app (galería, app del banco) con "Compartir → Cuentas Claras".
// Devuelve un Blob o null. La copia temporal se borra para no procesarla dos veces.
let enCurso = null;
export function imagenCompartida() {
  if (!Capacitor.isNativePlatform()) return Promise.resolve(null);
  // Al volver a la app llegan varios avisos (visibilidad, foco, resume): se atiende uno solo
  if (!enCurso) enCurso = leerCompartida().finally(() => { enCurso = null; });
  return enCurso;
}
async function leerCompartida() {
  let r;
  try { r = await SendIntent.checkSendIntentReceived(); } catch { return null; }
  if (!r?.url || !String(r.type || '').startsWith('image/')) return null;
  const ruta = decodeURIComponent(r.url);
  try {
    try {
      const res = await fetch(Capacitor.convertFileSrc(ruta));
      if (res.ok) return await res.blob();
    } catch {}
    // Respaldo: leer el archivo con Filesystem
    const { data } = await Filesystem.readFile({ path: ruta });
    if (data instanceof Blob) return data;
    const bin = atob(data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: r.type });
  } catch { return null; }
  finally { await Filesystem.deleteFile({ path: ruta }).catch(() => {}); }
}
