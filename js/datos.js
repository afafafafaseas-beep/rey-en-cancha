// Estado de la app en memoria + guardado en IndexedDB después de cada acción.

import * as db from './db.js';
import { completarConfig } from './logica/config.js';
import { crearResolver } from './logica/nombres.js';

const COLS = ['players', 'jornadas', 'teams', 'matches', 'hallOfFame'];

export const S = {
  players: new Map(),
  jornadas: new Map(),
  teams: new Map(),
  matches: new Map(),
  hallOfFame: new Map(),
  cfg: completarConfig(),
  meta: { arbitro: false, ultimoRespaldo: null },
};

export async function cargarTodo() {
  for (const s of COLS) {
    const k = db.STORES[s];
    S[s] = new Map((await db.todos(s)).map((x) => [x[k], x]));
  }
  const kv = await db.todos('kv');
  S.cfg = completarConfig(kv.find((x) => x.k === 'config')?.v);
  S.meta = { arbitro: false, ultimoRespaldo: null, ...(kv.find((x) => x.k === 'meta')?.v || {}) };
}

/**
 * Guarda en memoria y en la base, todo en una sola transacción.
 * c = { players: [obj], teams: [obj], ..., borrar: { matches: [ids] }, cfg, meta }
 */
export async function guardar(c) {
  const ops = [];
  for (const s of COLS) {
    for (const o of c[s] || []) ops.push({ store: s, put: o });
    for (const k of c.borrar?.[s] || []) ops.push({ store: s, del: k });
  }
  if (c.cfg) ops.push({ store: 'kv', put: { k: 'config', v: c.cfg } });
  if (c.meta) ops.push({ store: 'kv', put: { k: 'meta', v: c.meta } });
  await db.escribir(ops);
  for (const s of COLS) {
    for (const o of c[s] || []) S[s].set(o[db.STORES[s]], o);
    for (const k of c.borrar?.[s] || []) S[s].delete(k);
  }
  if (c.cfg) S.cfg = c.cfg;
  if (c.meta) S.meta = c.meta;
}

export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---------- Consultas ----------

export const resolver = () => crearResolver(S.players);
export const jugador = (pid) => S.players.get(resolver()(pid)) || null;
export const nombre = (pid) => jugador(pid)?.name ?? '¿?';
export const listaJugadores = () => [...S.players.values()];
export const jugadoresVigentes = () => listaJugadores().filter((p) => !p.mergedInto);

export function jornadaAbierta() {
  return [...S.jornadas.values()].filter((j) => !j.closedAt).sort((a, b) => b.startedAt - a.startedAt)[0] || null;
}

export const equiposDe = (jid) => [...S.teams.values()].filter((t) => t.jornadaId === jid);
export const activosDe = (jid) => equiposDe(jid).filter((t) => t.status === 'activo');
export const partidosDe = (jid) => [...S.matches.values()].filter((m) => m.jornadaId === jid);
export const partidoEnCurso = (jid) => partidosDe(jid).find((m) => m.estado === 'en_curso') || null;
export const todosLosPartidos = () => [...S.matches.values()];

export const capitanDe = (teamId) => nombre(S.teams.get(teamId)?.captainId);
export const equipoTexto = (teamId) => `equipo de ${capitanDe(teamId)}`;
