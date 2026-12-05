// Formato del respaldo: armar, validar y migrar. Módulo puro.

export const APP_ID = 'rey-en-cancha';
export const VERSION_DATOS = 1;

export const COLECCIONES = ['players', 'jornadas', 'teams', 'matches', 'hallOfFame'];

/** datos: { players, jornadas, teams, matches, hallOfFame, settings } */
export function armarRespaldo(datos, ahora = Date.now()) {
  const d = {};
  for (const c of COLECCIONES) d[c] = datos[c] || [];
  d.settings = datos.settings || {};
  return { app: APP_ID, version: VERSION_DATOS, exportadoEn: ahora, datos: d };
}

// Migraciones: MIGRACIONES[n] pasa un respaldo de la versión n a la n + 1.
const MIGRACIONES = {
  // 1: (r) => { ...; r.version = 2; return r; },
};

export function migrar(r) {
  let actual = r;
  while (actual.version < VERSION_DATOS) {
    const m = MIGRACIONES[actual.version];
    if (!m) throw new Error(`No sé migrar datos de la versión ${actual.version}`);
    actual = m(actual);
  }
  return actual;
}

const miles = (n) => n.toLocaleString('es-AR');

export function resumen(r) {
  const d = r.datos;
  const p = d.players.filter((x) => !x.mergedInto).length;
  return `${miles(p)} ${p === 1 ? 'jugador' : 'jugadores'}, ${miles(d.jornadas.length)} ${d.jornadas.length === 1 ? 'jornada' : 'jornadas'}, ${miles(d.matches.length)} ${d.matches.length === 1 ? 'partido' : 'partidos'}`;
}

/**
 * Lee un respaldo (texto u objeto), lo valida y lo migra.
 * Devuelve { ok: true, respaldo, resumen } o { ok: false, error }.
 */
export function leerRespaldo(entrada) {
  let r;
  try {
    r = typeof entrada === 'string' ? JSON.parse(entrada.trim()) : entrada;
  } catch {
    return { ok: false, error: 'El texto no es un respaldo válido (no se pudo leer el JSON).' };
  }
  if (!r || typeof r !== 'object' || r.app !== APP_ID) return { ok: false, error: 'Esto no es un respaldo de Rey en Cancha.' };
  if (!Number.isInteger(r.version) || r.version < 1) return { ok: false, error: 'El respaldo no tiene versión.' };
  if (r.version > VERSION_DATOS) return { ok: false, error: 'El respaldo es de una versión más nueva de la app. Actualizá la app primero.' };
  if (!r.datos || typeof r.datos !== 'object') return { ok: false, error: 'El respaldo no tiene datos.' };
  for (const c of COLECCIONES) {
    if (!Array.isArray(r.datos[c])) return { ok: false, error: `Falta la lista "${c}" en el respaldo.` };
  }
  const conId = (lista, campo) => lista.every((x) => x && typeof x === 'object' && x[campo] != null);
  if (!conId(r.datos.players, 'id') || !r.datos.players.every((p) => typeof p.name === 'string')) {
    return { ok: false, error: 'Hay jugadores sin id o sin nombre.' };
  }
  for (const c of ['jornadas', 'teams', 'matches']) if (!conId(r.datos[c], 'id')) return { ok: false, error: `Hay elementos de "${c}" sin id.` };
  if (!conId(r.datos.hallOfFame, 'mes')) return { ok: false, error: 'Hay meses del salón de la fama sin fecha.' };
  if (r.datos.settings != null && typeof r.datos.settings !== 'object') return { ok: false, error: 'La configuración está dañada.' };
  let migrado;
  try {
    migrado = migrar(structuredClone(r));
  } catch (e) {
    return { ok: false, error: e.message };
  }
  return { ok: true, respaldo: migrado, resumen: resumen(migrado) };
}
