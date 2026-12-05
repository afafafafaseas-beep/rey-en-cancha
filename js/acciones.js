// Acciones: usan la lógica pura y guardan después de cada cambio.

import { S, guardar, nuevoId, jornadaAbierta, equiposDe, partidoEnCurso, resolver, capitanDe, equipoTexto, cargarTodo } from './datos.js';
import * as db from './db.js';
import * as cola from './logica/cola.js';
import { registrar, deshacer as deshacerPila } from './logica/historial.js';
import { rosterPartido, aplicarAlta } from './logica/planteles.js';
import { finDePartido, marcadorDe } from './logica/partido.js';
import { fechaLocal, mesDe } from './logica/fechas.js';
import { mesesParaArchivar, resumenMes } from './logica/estadisticas.js';
import { prolijo } from './logica/nombres.js';
import { completarConfig } from './logica/config.js';
import { COLECCIONES } from './logica/respaldo.js';

const ahoraMs = () => Date.now();

// ---------- Jugadores ----------

export async function crearJugador(texto, extra = {}) {
  // Los jugadores creados durante el día de prueba se borran junto con él.
  const demo = jornadaAbierta()?.demo ? { demo: true } : {};
  const p = { id: nuevoId(), name: prolijo(texto), createdAt: ahoraMs(), ...demo, ...extra };
  await guardar({ players: [p] });
  return p;
}

export async function renombrar(pid, texto) {
  await guardar({ players: [{ ...S.players.get(pid), name: prolijo(texto) }] });
}

/** Fusiona `seVaId` en `quedaId`: el historial se suma (los partidos viejos se leen a través de mergedInto). */
export async function fusionar(quedaId, seVaId) {
  if (quedaId === seVaId) throw new Error('Elegí dos jugadores distintos');
  const cambios = { players: [{ ...S.players.get(seVaId), mergedInto: quedaId }], teams: [], jornadas: [] };
  const j = jornadaAbierta();
  if (j) {
    const rep = (arr) => [...new Set(arr.map((x) => (x === seVaId ? quedaId : x)))];
    for (const t of equiposDe(j.id)) {
      if (t.captainId === seVaId || t.titulares.includes(seVaId) || t.suplentes.includes(seVaId)) {
        const titulares = rep(t.titulares);
        cambios.teams.push({
          ...t,
          captainId: t.captainId === seVaId ? quedaId : t.captainId,
          titulares,
          suplentes: rep(t.suplentes).filter((x) => !titulares.includes(x)),
        });
      }
    }
    if (j.sueltos.includes(seVaId)) cambios.jornadas.push({ ...j, sueltos: rep(j.sueltos) });
  }
  await guardar(cambios);
}

// ---------- Jornada ----------

export async function empezarJornada(extra = {}) {
  const ahora = ahoraMs();
  const j = {
    id: nuevoId(),
    date: fechaLocal(ahora),
    startedAt: ahora,
    closedAt: null,
    backupDone: false,
    estado: cola.nuevoEstado(),
    deshacer: [],
    sueltos: [],
    ...extra,
  };
  await guardar({ jornadas: [j] });
  await archivarMeses();
  return j;
}

/** Al empezar un mes nuevo, los meses anteriores pasan al salón de la fama. */
export async function archivarMeses() {
  const reales = [...S.matches.values()].filter((m) => !m.demo);
  const meses = mesesParaArchivar(reales, mesDe(fechaLocal()), [...S.hallOfFame.keys()]);
  if (!meses.length) return [];
  const res = resolver();
  const hof = meses.map((mes) => ({ ...resumenMes(reales, mes, S.cfg, res), archivadoEn: ahoraMs() }));
  await guardar({ hallOfFame: hof });
  return hof;
}

export async function cerrarJornada(j) {
  const enCurso = partidoEnCurso(j.id);
  const c = { jornadas: [{ ...j, closedAt: ahoraMs() }] };
  if (enCurso) c.borrar = { matches: [enCurso.id] };
  await guardar(c);
}

// ---------- Equipos ----------

export async function crearEquipo(j, captainId) {
  const ahora = ahoraMs();
  const t = {
    id: nuevoId(),
    jornadaId: j.id,
    captainId,
    titulares: [captainId],
    suplentes: [],
    status: 'activo',
    joinedAt: ahora,
    ...(j.demo ? { demo: true } : {}),
  };
  const estado = cola.agregarEquipo(j.estado, t.id, ahora);
  await guardar({ teams: [t], jornadas: [{ ...j, estado, sueltos: j.sueltos.filter((x) => x !== captainId) }] });
  return t;
}

/** Saca a un capitán de su equipo para ponerlo en otro (el otro equipo pasa a tener otro capitán). */
export async function sacarDeEquipo(teamId, playerId) {
  const t = S.teams.get(teamId);
  const titulares = t.titulares.filter((x) => x !== playerId);
  const captainId = t.captainId === playerId ? titulares[0] || null : t.captainId;
  await guardar({ teams: [{ ...t, titulares, suplentes: t.suplentes.filter((x) => x !== playerId), captainId }] });
  await refrescarPartidoEnCurso();
}

/** opcion: 'titular' | 'mover' | 'suplente' */
export async function altaJugador(teamId, playerId, opcion) {
  const j = jornadaAbierta();
  const cambios = aplicarAlta(equiposDe(j.id), teamId, playerId, opcion);
  const c = { teams: cambios };
  if (j.sueltos.includes(playerId)) c.jornadas = [{ ...j, sueltos: j.sueltos.filter((x) => x !== playerId) }];
  await guardar(c);
  await refrescarPartidoEnCurso();
}

export async function quitarJugador(teamId, playerId) {
  const t = S.teams.get(teamId);
  if (t.captainId === playerId) throw new Error('Primero elegí otro capitán');
  await guardar({ teams: [{ ...t, titulares: t.titulares.filter((x) => x !== playerId), suplentes: t.suplentes.filter((x) => x !== playerId) }] });
  await refrescarPartidoEnCurso();
}

export async function hacerCapitan(teamId, playerId) {
  const t = S.teams.get(teamId);
  const titulares = t.titulares.includes(playerId) ? t.titulares : [...t.titulares, playerId];
  await guardar({ teams: [{ ...t, captainId: playerId, titulares, suplentes: t.suplentes.filter((x) => x !== playerId) }] });
  await refrescarPartidoEnCurso();
}

export async function pasarATitular(teamId, playerId) {
  const t = S.teams.get(teamId);
  await guardar({ teams: [{ ...t, titulares: [...t.titulares, playerId], suplentes: t.suplentes.filter((x) => x !== playerId) }] });
  await refrescarPartidoEnCurso();
}

/** Si se edita un equipo que está jugando, se actualiza la foto del plantel del partido en curso. */
async function refrescarPartidoEnCurso() {
  const j = jornadaAbierta();
  const m = j && partidoEnCurso(j.id);
  if (!m) return;
  const A = S.teams.get(m.teamAId);
  const B = S.teams.get(m.teamBId);
  const r = rosterPartido(A, B);
  await guardar({ matches: [{ ...m, rosterA: r.rosterA, rosterB: r.rosterB, capitanA: A.captainId, capitanB: B.captainId }] });
}

/** Si hay un marcador abierto sin puntos, se descarta (para poder cambiar quién juega). */
async function descartarMarcadorVacio(j) {
  const m = partidoEnCurso(j.id);
  if (!m) return true;
  if ((m.points || []).length === 0) {
    await guardar({ borrar: { matches: [m.id] } });
    return true;
  }
  return false;
}

export async function marcarNoEstaba(teamId) {
  let j = jornadaAbierta();
  if (j.estado.enCancha.includes(teamId) && !(await descartarMarcadorVacio(j))) {
    throw new Error('Ese equipo ya está jugando: hay puntos en el marcador.');
  }
  j = jornadaAbierta();
  const ahora = ahoraMs();
  const estado = cola.noEstaba(j.estado, teamId, ahora);
  const item = { tipo: 'noEstaba', etiqueta: `"No estaba": ${equipoTexto(teamId)}`, estado: j.estado, matches: [], teams: [], en: ahora };
  await guardar({ jornadas: [{ ...j, estado, deshacer: registrar(j.deshacer, item) }] });
}

/** motivo: 'abandono' | 'error'. Si estaba en cola, el motivo no importa. */
export async function retirarEquipo(teamId, motivo = 'error') {
  const j = jornadaAbierta();
  const ahora = ahoraMs();
  const t = S.teams.get(teamId);
  const enCancha = j.estado.enCancha.includes(teamId);
  const enCurso = enCancha ? partidoEnCurso(j.id) : null;
  const item = { tipo: 'retiro', etiqueta: `Retiro: ${equipoTexto(teamId)}`, estado: j.estado, teams: [t], matches: enCurso ? [enCurso] : [], en: ahora };
  const c = { teams: [{ ...t, status: 'retirado', retiradoEn: ahora }], matches: [], borrar: { matches: [] } };
  let resultado = null;
  let estado;
  if (enCancha && motivo === 'abandono' && j.estado.enCancha.length === 2) {
    const base = enCurso || armarPartido(j, 'abandono', ahora);
    const r = cola.retirar(j.estado, teamId, { motivo, cfg: S.cfg, ahora });
    estado = r.estado;
    resultado = r.resultado;
    const { a, b } = enCurso ? marcadorDe(enCurso) : { a: 0, b: 0 };
    const winner = resultado.ganador === base.teamAId ? 'A' : 'B';
    c.matches.push({ ...base, estado: 'terminado', abandono: true, endedAt: ahora, scoreA: a, scoreB: b, winner, rachaGanador: resultado.rachaGanador, tope: resultado.tope });
    if (!enCurso) item.matches.push({ id: base.id, _borrar: true });
  } else {
    estado = cola.retirar(j.estado, teamId, { motivo: 'error', cfg: S.cfg, ahora }).estado;
    if (enCurso) c.borrar.matches.push(enCurso.id);
  }
  c.jornadas = [{ ...j, estado, deshacer: registrar(j.deshacer, item) }];
  await guardar(c);
  return resultado;
}

export async function volverAAnotar(teamId) {
  const j = jornadaAbierta();
  const ahora = ahoraMs();
  const t = S.teams.get(teamId);
  const estado = cola.agregarEquipo(j.estado, teamId, ahora);
  await guardar({ teams: [{ ...t, status: 'activo', joinedAt: ahora, retiradoEn: null }], jornadas: [{ ...j, estado }] });
}

// ---------- Sueltos ----------

export async function agregarSuelto(pid) {
  const j = jornadaAbierta();
  if (j.sueltos.includes(pid)) return;
  await guardar({ jornadas: [{ ...j, sueltos: [...j.sueltos, pid] }] });
}

export async function quitarSuelto(pid) {
  const j = jornadaAbierta();
  await guardar({ jornadas: [{ ...j, sueltos: j.sueltos.filter((x) => x !== pid) }] });
}

// ---------- Partidos ----------

function armarPartido(j, mode, ahora) {
  const [aId, bId] = j.estado.enCancha;
  const A = S.teams.get(aId);
  const B = S.teams.get(bId);
  const r = rosterPartido(A, B);
  const ventaja = !!(S.cfg.ventajaRetador && j.estado.rey);
  return {
    id: nuevoId(),
    jornadaId: j.id,
    fecha: j.date,
    teamAId: aId,
    teamBId: bId,
    capitanA: A.captainId,
    capitanB: B.captainId,
    rosterA: r.rosterA,
    rosterB: r.rosterB,
    inicioA: 0,
    inicioB: ventaja ? S.cfg.puntosVentaja : 0,
    ventajaRetador: ventaja,
    points: [],
    scoreA: 0,
    scoreB: 0,
    winner: null,
    mvpForA: null,
    mvpForB: null,
    mode,
    estado: 'en_curso',
    anulado: false,
    abandono: false,
    startedAt: j.estado.desde || ahora,
    endedAt: null,
    rachaGanador: null,
    reyAntes: j.estado.rey,
    rachaAntes: j.estado.racha,
    ...(j.demo ? { demo: true } : {}),
  };
}

export async function empezarMarcador() {
  const j = jornadaAbierta();
  const enCurso = partidoEnCurso(j.id);
  if (enCurso) return enCurso;
  if (j.estado.enCancha.length < 2) throw new Error('Falta un equipo para jugar');
  const m = armarPartido(j, 'marcador', ahoraMs());
  await guardar({ matches: [m] });
  return m;
}

export async function guardarPartido(m) {
  await guardar({ matches: [m] });
}

export async function cancelarPartido(m) {
  await guardar({ borrar: { matches: [m.id] } });
}

/** Cierra el partido, aplica las reglas de la cola y guarda para poder deshacer. */
export async function terminarPartido(m, { mvpForA = null, mvpForB = null } = {}) {
  const j = jornadaAbierta();
  const ahora = ahoraMs();
  const { a, b } = m.mode === 'marcador' ? marcadorDe(m) : { a: m.scoreA, b: m.scoreB };
  const lado = finDePartido(a, b, S.cfg);
  if (!lado) throw new Error('El partido todavía no terminó');
  if (!j.estado.enCancha.includes(m.teamAId) || !j.estado.enCancha.includes(m.teamBId)) {
    throw new Error('Los equipos de este partido ya no están en cancha');
  }
  const ganadorId = lado === 'A' ? m.teamAId : m.teamBId;
  const { estado, resultado } = cola.resolverPartido(j.estado, ganadorId, S.cfg, { ahora });
  const previo = S.matches.get(m.id);
  const item = {
    tipo: 'partido',
    etiqueta: `${capitanDe(m.teamAId)} ${a}–${b} ${capitanDe(m.teamBId)}`,
    estado: j.estado,
    matches: [previo ? previo : { id: m.id, _borrar: true }],
    teams: [],
    en: ahora,
  };
  const fin = { ...m, scoreA: a, scoreB: b, winner: lado, mvpForA, mvpForB, estado: 'terminado', endedAt: ahora, rachaGanador: resultado.rachaGanador, tope: resultado.tope };
  await guardar({ matches: [fin], jornadas: [{ ...j, estado, deshacer: registrar(j.deshacer, item) }] });
  return { match: fin, resultado, estado };
}

/** Partido sin marcador: solo el resultado final y los votos. */
export function borradorSoloResultado() {
  const j = jornadaAbierta();
  return armarPartido(j, 'resultado', ahoraMs());
}

/** Deshace la última acción que cambió la cola. Devuelve la entrada deshecha. */
export async function deshacerUltimo() {
  const j0 = jornadaAbierta();
  const enCurso = partidoEnCurso(j0.id);
  if (enCurso && (enCurso.points || []).length) throw new Error('Hay un partido en juego. Terminalo o cancelalo antes de deshacer.');
  if (enCurso) await guardar({ borrar: { matches: [enCurso.id] } });
  const j = jornadaAbierta();
  const d = deshacerPila(j.deshacer, { matches: S.matches, teams: S.teams, jornadaId: j.id, ahora: ahoraMs() });
  if (!d) return null;
  const c = { jornadas: [{ ...j, estado: d.estado, deshacer: d.pila }], matches: [], teams: [], borrar: { matches: [] } };
  for (const id of d.cambiados.matches) {
    if (d.matches.has(id)) c.matches.push(d.matches.get(id));
    else c.borrar.matches.push(id);
  }
  for (const id of d.cambiados.teams) c.teams.push(d.teams.get(id));
  await guardar(c);
  return d.item;
}

// ---------- Configuración, modo árbitro y respaldo ----------

export async function guardarConfig(cfg) {
  await guardar({ cfg: completarConfig(cfg) });
}

export async function guardarMeta(cambios) {
  await guardar({ meta: { ...S.meta, ...cambios } });
}

export function datosParaRespaldo() {
  const d = {};
  for (const c of COLECCIONES) d[c] = [...S[c].values()];
  d.settings = S.cfg;
  return d;
}

export async function marcarRespaldoHecho() {
  const hoy = fechaLocal();
  const jornadas = [...S.jornadas.values()].filter((j) => j.date === hoy && !j.backupDone).map((j) => ({ ...j, backupDone: true }));
  await guardar({ jornadas, meta: { ...S.meta, ultimoRespaldo: hoy } });
}

export async function importarRespaldo(respaldo) {
  const d = respaldo.datos;
  const cfg = completarConfig({ ...d.settings, pin: d.settings?.pin || S.cfg.pin });
  const colecciones = {};
  for (const c of COLECCIONES) colecciones[c] = d[c];
  await db.reemplazarTodo(colecciones, [
    { k: 'config', v: cfg },
    { k: 'meta', v: { arbitro: false, ultimoRespaldo: S.meta.ultimoRespaldo } },
  ]);
  await cargarTodo();
}
