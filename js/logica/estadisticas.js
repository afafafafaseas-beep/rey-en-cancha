// Estadísticas, MVP, rankings y salón de la fama. Módulo puro.
//
// Un partido guarda la foto de los planteles (rosterA / rosterB), así editar un equipo
// después no cambia el pasado. Campos que se usan acá:
//   estado ('en_curso' | 'terminado' | 'cancelado'), anulado, abandono, fecha ('YYYY-MM-DD'),
//   scoreA, scoreB, winner ('A' | 'B'), rosterA, rosterB, capitanA, capitanB,
//   points [{ lado, autor }], mvpForA (jugador de A votado por el capitán de B), mvpForB,
//   rachaGanador, endedAt

import { mesDe, fechaLarga, nombreMes } from './fechas.js';

const identidad = (id) => id;

/** Partidos que cuentan para las estadísticas de jugadores. */
export const cuentaParaJugadores = (m) => m.estado === 'terminado' && !m.anulado && !m.abandono;
/** Partidos que cuentan para equipos y rachas (incluye abandonos). */
export const cuentaParaEquipos = (m) => m.estado === 'terminado' && !m.anulado;

export function puntaje(f) {
  return f.victorias * 1 + f.diferencia / 5 + f.votos * 3 + f.puntos / 3;
}

/** '17,0' */
export function fmtPuntaje(x) {
  return (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
}

/** '17' o '16,6' (sin ',0'), para las tarjetas. */
export function fmtPuntajeCorto(x) {
  return fmtPuntaje(x).replace(/,0$/, '');
}

const filaVacia = (id) => ({ id, partidos: 0, victorias: 0, diferencia: 0, votos: 0, puntos: 0, puntaje: 0 });

/** Tabla por jugador. resolver: sigue las fusiones de jugadores. */
export function tablaJugadores(matches, resolver = identidad) {
  const filas = new Map();
  const fila = (id) => {
    const r = resolver(id);
    if (!filas.has(r)) filas.set(r, filaVacia(r));
    return filas.get(r);
  };
  for (const m of matches) {
    if (!cuentaParaJugadores(m)) continue;
    for (const lado of ['A', 'B']) {
      const roster = new Set((lado === 'A' ? m.rosterA : m.rosterB).map(resolver));
      const gano = m.winner === lado;
      const dif = lado === 'A' ? m.scoreA - m.scoreB : m.scoreB - m.scoreA;
      for (const p of roster) {
        const f = fila(p);
        f.partidos += 1;
        if (gano) f.victorias += 1;
        f.diferencia += dif;
      }
    }
    if (m.mvpForA) fila(m.mvpForA).votos += 1;
    if (m.mvpForB) fila(m.mvpForB).votos += 1;
    for (const pt of m.points || []) if (pt.autor) fila(pt.autor).puntos += 1;
  }
  for (const f of filas.values()) f.puntaje = puntaje(f);
  return ordenar([...filas.values()]);
}

/** Orden: puntaje, después victorias, después puntos hechos. */
export function ordenar(filas) {
  return [...filas].sort(
    (a, b) => b.puntaje - a.puntaje || b.victorias - a.victorias || b.puntos - a.puntos || String(a.id).localeCompare(String(b.id)),
  );
}

export const elegibles = (filas, minPartidos) => ordenar(filas.filter((f) => f.partidos >= minPartidos));

export function mvp(filas, minPartidos) {
  return elegibles(filas, minPartidos)[0] || null;
}

export function maximoAnotador(filas) {
  const con = filas.filter((f) => f.puntos > 0);
  if (!con.length) return null;
  return [...con].sort((a, b) => b.puntos - a.puntos || b.puntaje - a.puntaje)[0];
}

/** Equipo con la racha más larga (empate: el que llegó primero). */
export function reyDelDia(matches) {
  let mejor = null;
  const orden = matches.filter(cuentaParaEquipos).sort((a, b) => (a.endedAt || 0) - (b.endedAt || 0));
  for (const m of orden) {
    if (!m.rachaGanador) continue;
    if (!mejor || m.rachaGanador > mejor.racha) {
      const lado = m.winner;
      mejor = {
        racha: m.rachaGanador,
        teamId: lado === 'A' ? m.teamAId : m.teamBId,
        capitan: lado === 'A' ? m.capitanA : m.capitanB,
        roster: lado === 'A' ? m.rosterA : m.rosterB,
        matchId: m.id,
      };
    }
  }
  return mejor;
}

/** Capitán cuyos equipos ganaron más partidos. */
export function capitanDelPeriodo(matches, resolver = identidad) {
  const cuenta = new Map();
  for (const m of matches) {
    if (!cuentaParaEquipos(m)) continue;
    const cap = resolver(m.winner === 'A' ? m.capitanA : m.capitanB);
    if (!cap) continue;
    cuenta.set(cap, (cuenta.get(cap) || 0) + 1);
  }
  let mejor = null;
  for (const [id, victorias] of cuenta) if (!mejor || victorias > mejor.victorias) mejor = { id, victorias };
  return mejor;
}

export const partidosJugados = (matches) => matches.filter(cuentaParaEquipos).length;

export const partidosDelMes = (matches, mes) => matches.filter((m) => m.fecha && mesDe(m.fecha) === mes);

/** Resumen de un mes para el salón de la fama. */
export function resumenMes(matches, mes, cfg, resolver = identidad) {
  const delMes = partidosDelMes(matches, mes);
  const filas = tablaJugadores(delMes, resolver);
  const jugador = mvp(filas, cfg.minPartidosMes);
  const anotador = maximoAnotador(filas);
  const capitan = capitanDelPeriodo(delMes, resolver);
  return {
    mes,
    jugador: jugador ? { id: jugador.id, puntaje: jugador.puntaje, partidos: jugador.partidos } : null,
    capitan: capitan ? { id: capitan.id, victorias: capitan.victorias } : null,
    anotador: anotador ? { id: anotador.id, puntos: anotador.puntos } : null,
    partidos: partidosJugados(delMes),
  };
}

/** Meses anteriores a `mesActual` con partidos y sin archivar. */
export function mesesParaArchivar(matches, mesActual, mesesArchivados) {
  const meses = new Set();
  for (const m of matches) {
    if (!cuentaParaEquipos(m) || !m.fecha) continue;
    const mes = mesDe(m.fecha);
    if (mes < mesActual && !mesesArchivados.includes(mes)) meses.add(mes);
  }
  return [...meses].sort();
}

/** Ficha histórica de un jugador: total y por mes. */
export function fichaJugador(matches, playerId, resolver = identidad) {
  const id = resolver(playerId);
  const total = tablaJugadores(matches, resolver).find((f) => f.id === id) || { ...filaVacia(id) };
  const meses = [...new Set(matches.filter((m) => m.fecha).map((m) => mesDe(m.fecha)))].sort().reverse();
  const porMes = [];
  for (const mes of meses) {
    const f = tablaJugadores(partidosDelMes(matches, mes), resolver).find((x) => x.id === id);
    if (f) porMes.push({ mes, ...f });
  }
  return { total, porMes };
}

// ---------- Textos para compartir ----------

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Texto de la tarjeta del día. nombre: id -> nombre del jugador. */
export function textoTarjetaDia({ fecha, matches, cfg, nombre, resolver = identidad }) {
  const filas = tablaJugadores(matches, resolver);
  const elMvp = mvp(filas, cfg.minPartidosDia);
  const anot = maximoAnotador(filas);
  const rey = reyDelDia(matches);
  const lineas = [`🏐 Vóley ${fechaLarga(fecha)}`];
  lineas.push(
    elMvp
      ? `MVP del día: ${nombre(elMvp.id)} (${fmtPuntajeCorto(elMvp.puntaje)} pts · ${plural(elMvp.votos, 'voto MVP', 'votos MVP')})`
      : `MVP del día: nadie llegó a ${cfg.minPartidosDia} partidos`,
  );
  if (anot) lineas.push(`Máximo anotador: ${nombre(anot.id)} (${plural(anot.puntos, 'punto', 'puntos')})`);
  if (rey) lineas.push(`Rey del día: equipo de ${nombre(rey.capitan)} (${rey.racha} ${rey.racha === 1 ? 'seguida' : 'seguidas'})`);
  lineas.push(`Partidos jugados: ${partidosJugados(matches)}`);
  return lineas.join('\n');
}

/** Texto de la tarjeta del mes con el top 5. */
export function textoTarjetaMes({ mes, matches, cfg, nombre, resolver = identidad }) {
  const delMes = partidosDelMes(matches, mes);
  const filas = tablaJugadores(delMes, resolver);
  const top = elegibles(filas, cfg.minPartidosMes).slice(0, 5);
  const r = resumenMes(matches, mes, cfg, resolver);
  const lineas = [`🏆 Vóley · ranking de ${nombreMes(mes)}`];
  if (!top.length) lineas.push(`Nadie llegó todavía a ${cfg.minPartidosMes} partidos.`);
  top.forEach((f, i) => lineas.push(`${i + 1}. ${nombre(f.id)} · ${fmtPuntaje(f.puntaje)} pts`));
  lineas.push('');
  if (r.jugador) lineas.push(`Jugador del mes: ${nombre(r.jugador.id)}`);
  if (r.capitan) lineas.push(`Capitán del mes: ${nombre(r.capitan.id)} (${plural(r.capitan.victorias, 'victoria', 'victorias')})`);
  if (r.anotador) lineas.push(`Máximo anotador: ${nombre(r.anotador.id)} (${plural(r.anotador.puntos, 'punto', 'puntos')})`);
  lineas.push(`Partidos jugados: ${r.partidos}`);
  return lineas.join('\n');
}
