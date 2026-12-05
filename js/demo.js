// "Cargar día de prueba": 8 equipos inventados con algunos partidos jugados. Todo queda marcado con demo: true.

import { S, guardar, nuevoId, jugadoresVigentes } from './datos.js';
import * as cola from './logica/cola.js';
import { rosterPartido } from './logica/planteles.js';
import { finDePartido } from './logica/partido.js';
import { registrar } from './logica/historial.js';
import { mismoNombre } from './logica/nombres.js';
import { fechaLocal } from './logica/fechas.js';

const NOMBRES = [
  'Pepito', 'Caro', 'Martín', 'Lucas', 'Juli', 'Sofi', 'Nico', 'Flor',
  'Tomás', 'Agus', 'Mati', 'Cami', 'Fede', 'Lu', 'Vicky', 'Facu',
  'Male', 'Joaco', 'Pili', 'Bruno', 'Rocío', 'Gonza', 'Meli', 'Lean',
  'Ayelén', 'Ramiro', 'Belu', 'Emi', 'Delfi', 'Franco', 'Iván', 'Jazmín',
  'Tobías', 'Abril', 'Lauti', 'Mica', 'Rodri', 'Guada', 'Pablo', 'Euge',
  'Thiago', 'Cande', 'Maxi', 'Lucía', 'Dani', 'Ailén', 'Leo', 'Paula',
  'Seba', 'Romi', 'Kevin', 'Naty', 'Gastón', 'Ana', 'Diego', 'Valen',
  'Brenda', 'Hernán', 'Zoe', 'Ulises',
];
const TAMANOS = [7, 6, 8, 6, 7, 5, 6, 7]; // uno con 5 para ver el aviso de equipo corto

export const hayDemo = () => [...S.jornadas.values()].some((j) => j.demo);

function azar(semilla) {
  let s = semilla;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

export async function cargarDemo() {
  if ([...S.jornadas.values()].some((j) => !j.closedAt)) throw new Error('Cerrá la jornada actual antes de cargar el día de prueba.');
  const rnd = azar(42);
  const ahora = Date.now();
  const players = [];
  const ids = [];
  // Si ya existe un jugador con ese nombre, se reusa (y no se borra después).
  for (const n of NOMBRES) {
    const ex = mismoNombre(jugadoresVigentes(), n);
    if (ex) ids.push(ex.id);
    else {
      const p = { id: nuevoId() + ids.length, name: n, createdAt: ahora, demo: true };
      players.push(p);
      ids.push(p.id);
    }
  }
  const PARTIDOS = 7;
  const duraciones = Array.from({ length: PARTIDOS }, () => (13 + Math.floor(rnd() * 6)) * 60000);
  let iDur = 0;
  const dur = () => duraciones[iDur++];
  // El último partido terminó hace 6 minutos: el actual ya está en juego.
  let t = ahora - duraciones.reduce((s, x) => s + x, 0) - 6 * 60000;
  const j = { id: nuevoId(), date: fechaLocal(ahora), startedAt: t - 10 * 60000, closedAt: null, backupDone: true, estado: cola.nuevoEstado(), deshacer: [], sueltos: [], demo: true };

  const teams = [];
  let k = 0;
  for (let i = 0; i < 8; i++) {
    const titulares = ids.slice(k, k + TAMANOS[i]);
    k += TAMANOS[i];
    const team = { id: nuevoId() + 't' + i, jornadaId: j.id, captainId: titulares[0], titulares, suplentes: [], status: 'activo', joinedAt: t - (8 - i) * 60000, demo: true };
    teams.push(team);
    j.estado = cola.agregarEquipo(j.estado, team.id, t);
  }
  j.sueltos = ids.slice(k, k + 2);
  const porId = new Map(teams.map((x) => [x.id, x]));
  const fuerza = new Map(teams.map((x, i) => [x.id, i === 1 ? 0.62 : 0.5])); // el segundo equipo es fuerte, para que haya racha

  const matches = [];
  for (let n = 0; n < PARTIDOS; n++) {
    const e = j.estado;
    const [aId, bId] = e.enCancha;
    const A = porId.get(aId);
    const B = porId.get(bId);
    const r = rosterPartido(A, B);
    const inicio = t;
    const fin = t + dur();
    const pA = fuerza.get(aId) / (fuerza.get(aId) + fuerza.get(bId));
    let a = 0;
    let b = 0;
    const points = [];
    while (!finDePartido(a, b, S.cfg)) {
      const lado = rnd() < pA ? 'A' : 'B';
      if (lado === 'A') a++;
      else b++;
      const roster = lado === 'A' ? r.rosterA : r.rosterB;
      const autor = rnd() < 0.7 ? roster[Math.floor(rnd() * roster.length)] : null;
      points.push({ lado, autor, t: inicio + points.length * 25000 });
    }
    const winner = finDePartido(a, b, S.cfg);
    const ganadorId = winner === 'A' ? aId : bId;
    const res = cola.resolverPartido(e, ganadorId, S.cfg, { ahora: fin });
    const m = {
      id: nuevoId() + 'm' + n,
      jornadaId: j.id,
      fecha: j.date,
      teamAId: aId,
      teamBId: bId,
      capitanA: A.captainId,
      capitanB: B.captainId,
      rosterA: r.rosterA,
      rosterB: r.rosterB,
      inicioA: 0,
      inicioB: 0,
      ventajaRetador: false,
      points,
      scoreA: a,
      scoreB: b,
      winner,
      mvpForA: rnd() < 0.85 ? r.rosterA[Math.floor(rnd() * r.rosterA.length)] : null,
      mvpForB: rnd() < 0.85 ? r.rosterB[Math.floor(rnd() * r.rosterB.length)] : null,
      mode: 'marcador',
      estado: 'terminado',
      anulado: false,
      abandono: false,
      startedAt: inicio,
      endedAt: fin,
      rachaGanador: res.resultado.rachaGanador,
      tope: res.resultado.tope,
      reyAntes: e.rey,
      rachaAntes: e.racha,
      demo: true,
    };
    j.deshacer = registrar(j.deshacer, { tipo: 'partido', etiqueta: `${nombreDe(A.captainId, players)} ${a}–${b} ${nombreDe(B.captainId, players)}`, estado: e, matches: [{ id: m.id, _borrar: true }], teams: [], en: fin });
    j.estado = res.estado;
    matches.push(m);
    t = fin;
  }
  await guardar({ players, teams, matches, jornadas: [j] });
}

function nombreDe(id, nuevos) {
  return nuevos.find((p) => p.id === id)?.name || S.players.get(id)?.name || '¿?';
}

export async function borrarDemo() {
  const jornadas = [...S.jornadas.values()].filter((j) => j.demo).map((j) => j.id);
  const teams = [...S.teams.values()].filter((t) => t.demo || jornadas.includes(t.jornadaId)).map((t) => t.id);
  const matches = [...S.matches.values()].filter((m) => m.demo || jornadas.includes(m.jornadaId)).map((m) => m.id);
  // Jugadores inventados que no se usaron en nada real.
  const usados = new Set();
  for (const t of S.teams.values()) if (!teams.includes(t.id)) [t.captainId, ...t.titulares, ...t.suplentes].forEach((x) => usados.add(x));
  for (const m of S.matches.values()) if (!matches.includes(m.id)) [...m.rosterA, ...m.rosterB].forEach((x) => usados.add(x));
  for (const j of S.jornadas.values()) if (!jornadas.includes(j.id)) j.sueltos.forEach((x) => usados.add(x));
  for (const p of S.players.values()) if (p.mergedInto) usados.add(p.mergedInto);
  const players = [...S.players.values()].filter((p) => p.demo && !usados.has(p.id)).map((p) => p.id);
  await guardar({ borrar: { jornadas, teams, matches, players } });
}
