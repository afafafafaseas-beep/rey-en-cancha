// Pila de deshacer de la jornada. Módulo puro.
// Cada entrada guarda cómo estaban las cosas ANTES de la acción:
//   { etiqueta, tipo, estado, matches: [copia | { id, _borrar: true }], teams: [copia], en }

import { reconciliar } from './cola.js';

export const MAX_DESHACER = 30;

export function registrar(pila, item, max = MAX_DESHACER) {
  return [...(pila || []), structuredClone(item)].slice(-max);
}

export function ultimo(pila) {
  return pila && pila.length ? pila[pila.length - 1] : null;
}

/**
 * Deshace la última acción.
 * matches / teams: Map id -> objeto. jornadaId: para saber qué equipos están activos.
 * Devuelve { pila, item, estado, matches, teams, cambiados: { matches: [ids], teams: [ids] } } o null.
 */
export function deshacer(pila, { matches, teams, jornadaId, ahora = null }) {
  const item = ultimo(pila);
  if (!item) return null;
  const m2 = new Map(matches);
  const t2 = new Map(teams);
  const cambiados = { matches: [], teams: [] };
  for (const m of item.matches || []) {
    if (m._borrar) m2.delete(m.id);
    else m2.set(m.id, structuredClone(m));
    cambiados.matches.push(m.id);
  }
  for (const t of item.teams || []) {
    t2.set(t.id, structuredClone(t));
    cambiados.teams.push(t.id);
  }
  // Equipos que llegaron o se fueron después de esa acción (y que no se deshacen) se respetan.
  const activos = [...t2.values()]
    .filter((t) => t.jornadaId === jornadaId && t.status === 'activo')
    .sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0))
    .map((t) => t.id);
  const estado = reconciliar(structuredClone(item.estado), activos, ahora);
  return { pila: pila.slice(0, -1), item, estado, matches: m2, teams: t2, cambiados };
}
