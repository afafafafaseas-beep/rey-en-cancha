// Exportar e importar respaldos.

import { h, aviso, confirmar, avisar } from '../ui.js';
import { datosParaRespaldo, marcarRespaldoHecho, importarRespaldo } from '../acciones.js';
import { armarRespaldo, leerRespaldo } from '../logica/respaldo.js';
import { fechaLocal } from '../logica/fechas.js';
import { copiarTexto } from './tarjeta.js';

export function textoRespaldo() {
  return JSON.stringify(armarRespaldo(datosParaRespaldo()));
}

const nombreArchivo = () => `rey-en-cancha-respaldo-${fechaLocal()}.json`;

export async function descargarRespaldo() {
  const blob = new Blob([textoRespaldo()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: nombreArchivo() });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  await marcarRespaldoHecho();
  aviso('Respaldo descargado');
}

export function puedeCompartirRespaldo() {
  try {
    const f = new File(['{}'], 'x.json', { type: 'application/json' });
    return !!(navigator.canShare && navigator.canShare({ files: [f] }));
  } catch {
    return false;
  }
}

export async function compartirRespaldo() {
  const file = new File([textoRespaldo()], nombreArchivo(), { type: 'application/json' });
  try {
    await navigator.share({ files: [file], title: 'Respaldo Rey en Cancha' });
    await marcarRespaldoHecho();
    aviso('Respaldo compartido');
  } catch (e) {
    if (e.name !== 'AbortError') aviso('No se pudo compartir: probá con Descargar', 'error');
  }
}

export async function copiarRespaldo() {
  if (await copiarTexto(textoRespaldo())) {
    await marcarRespaldoHecho();
    aviso('Respaldo copiado: pegalo en un chat o una nota');
  } else aviso('No se pudo copiar', 'error');
}

/** Valida, muestra el resumen y pide confirmación antes de reemplazar todo. */
export async function importarDesdeTexto(texto) {
  const r = leerRespaldo(texto);
  if (!r.ok) {
    await avisar('No se pudo importar', r.error);
    return false;
  }
  const ok = await confirmar(
    '¿Reemplazar todos los datos?',
    [`El respaldo tiene ${r.resumen}.`, 'Todo lo que hay ahora en este celular se reemplaza por el respaldo. Esto no se puede deshacer.'],
    { si: 'Reemplazar', peligro: true },
  );
  if (!ok) return false;
  await importarRespaldo(r.respaldo);
  aviso('Respaldo importado');
  return true;
}
