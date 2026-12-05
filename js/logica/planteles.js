// Titulares, suplentes y jugadores sueltos. Módulo puro.
// Un equipo: { id, captainId, titulares: [ids], suplentes: [ids], status: 'activo' | 'retirado' }
// El capitán es uno de los titulares.

export const jugadoresDe = (t) => [...(t.titulares || []), ...(t.suplentes || [])];

export const puedeSerSuplente = (nActivos, cfg) => nActivos <= cfg.suplentesHasta;

const activo = (t) => t.status === 'activo';

/** Equipo activo (distinto de `exceptoId`) donde el jugador es titular. */
export function titularEn(teams, playerId, exceptoId = null) {
  return teams.find((t) => t.id !== exceptoId && activo(t) && (t.titulares || []).includes(playerId)) || null;
}

/**
 * ¿Se puede sumar este jugador a este equipo?
 * Devuelve:
 *   { tipo: 'ok' }
 *   { tipo: 'yaEsta' }
 *   { tipo: 'lleno' }  (llegó al máximo de jugadores)
 *   { tipo: 'conflicto', otro, esCapitan, opciones: ['mover', 'dejar', 'suplente'?] }
 */
export function chequearAlta({ teams, teamId, playerId, nActivos, cfg }) {
  const team = teams.find((t) => t.id === teamId);
  if (team && jugadoresDe(team).includes(playerId)) return { tipo: 'yaEsta' };
  if (team && jugadoresDe(team).length >= cfg.maxJugadores) return { tipo: 'lleno' };
  const otro = titularEn(teams, playerId, teamId);
  if (!otro) return { tipo: 'ok' };
  const esCapitan = otro.captainId === playerId;
  const opciones = [];
  if (!esCapitan) opciones.push('mover');
  opciones.push('dejar');
  if (puedeSerSuplente(nActivos, cfg)) opciones.push('suplente');
  return { tipo: 'conflicto', otro, esCapitan, opciones };
}

/**
 * Aplica el alta y devuelve la lista de equipos modificados (copias).
 * opcion: 'titular' (sin conflicto) | 'mover' | 'suplente' | 'dejar'
 */
export function aplicarAlta(teams, teamId, playerId, opcion) {
  if (opcion === 'dejar') return [];
  const team = teams.find((t) => t.id === teamId);
  const cambios = [];
  if (opcion === 'mover') {
    const otro = titularEn(teams, playerId, teamId);
    if (otro) {
      cambios.push({ ...otro, titulares: otro.titulares.filter((p) => p !== playerId) });
    }
  }
  const nuevo = { ...team, titulares: [...team.titulares], suplentes: [...(team.suplentes || [])] };
  if (opcion === 'suplente') nuevo.suplentes.push(playerId);
  else nuevo.titulares.push(playerId);
  cambios.push(nuevo);
  return cambios;
}

/** Con más equipos activos que el permitido, lista los suplentes que juegan en otro equipo. */
export function suplentesCruzados(teams, nActivos, cfg) {
  if (puedeSerSuplente(nActivos, cfg)) return [];
  const casos = [];
  for (const t of teams.filter(activo)) {
    for (const p of t.suplentes || []) {
      const tit = titularEn(teams, p, t.id);
      casos.push({ playerId: p, suplenteEn: t.id, titularEn: tit ? tit.id : null });
    }
  }
  return casos;
}

/**
 * Planteles de un partido (foto que se guarda en el partido).
 * Si alguien es suplente de un equipo y titular del otro, juega con su equipo titular.
 */
export function rosterPartido(teamA, teamB) {
  const rA = jugadoresDe(teamA);
  const rB = jugadoresDe(teamB);
  const avisos = [];
  const sacarA = new Set();
  const sacarB = new Set();
  for (const p of teamA.suplentes || []) {
    if ((teamB.titulares || []).includes(p)) {
      sacarA.add(p);
      avisos.push({ playerId: p, juegaCon: teamB.id, titularDe: teamB.id });
    }
  }
  for (const p of teamB.suplentes || []) {
    if ((teamA.titulares || []).includes(p)) {
      sacarB.add(p);
      avisos.push({ playerId: p, juegaCon: teamA.id, titularDe: teamA.id });
    }
  }
  return {
    rosterA: [...new Set(rA.filter((p) => !sacarA.has(p)))],
    rosterB: [...new Set(rB.filter((p) => !sacarB.has(p)))],
    avisos,
  };
}

/** Equipos activos con menos jugadores que el mínimo. */
export function equiposCortos(teams, cfg) {
  return teams.filter((t) => activo(t) && jugadoresDe(t).length < cfg.minJugadores);
}
