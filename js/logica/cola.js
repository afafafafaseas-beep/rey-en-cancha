// Rey en cancha: cola, rachas y tope de reinado. Módulo puro.
//
// Estado de la cancha de una jornada:
//   enCancha: [idA, idB]  -> si hay rey, siempre está en la posición 0
//   rey: id | null        -> null = partido de inicio (el que gana queda como rey)
//   racha: número         -> victorias seguidas del rey
//   cola: [ids]           -> cola[0] es el próximo
//   desde: ms | null      -> cuándo quedaron los dos equipos en cancha

export function nuevoEstado() {
  return { enCancha: [], rey: null, racha: 0, cola: [], desde: null };
}

function copia(e) {
  return { enCancha: [...e.enCancha], rey: e.rey ?? null, racha: e.racha || 0, cola: [...e.cola], desde: e.desde ?? null };
}

/** Equipos activos: los dos en cancha más los de la cola. */
export function activos(e) {
  return e.enCancha.length + e.cola.length;
}

export function estaEnJuego(e, id) {
  return e.enCancha.includes(id) || e.cola.includes(id);
}

/** Tope de reinado para una cantidad de equipos activos. null = sin tope. */
export function topePara(n, cfg) {
  const t = n <= 4 ? cfg.topeHasta4 : n <= 6 ? cfg.tope5a6 : cfg.tope7mas;
  return t > 0 ? t : null;
}

function completarCancha(s, ahora) {
  let cambio = false;
  while (s.enCancha.length < 2 && s.cola.length) {
    s.enCancha.push(s.cola.shift());
    cambio = true;
  }
  if (s.enCancha.length < 2) s.desde = null;
  else if (cambio) s.desde = ahora;
  return s;
}

/** Llega un equipo: va al final de la cola (o directo a la cancha si falta uno). */
export function agregarEquipo(e, id, ahora = null) {
  if (estaEnJuego(e, id)) throw new Error('Ese equipo ya está anotado');
  const s = copia(e);
  s.cola.push(id);
  return completarCancha(s, ahora);
}

/**
 * Termina el partido en cancha.
 * nActivos: cantidad de equipos activos para calcular el tope (por defecto, los del estado).
 */
export function resolverPartido(e, ganador, cfg, { ahora = null, nActivos } = {}) {
  if (e.enCancha.length !== 2 || !e.enCancha.includes(ganador)) throw new Error('El ganador no está en cancha');
  const s = copia(e);
  const perdedor = s.enCancha.find((id) => id !== ganador);
  const n = nActivos ?? activos(s);
  let tope = false;
  let rachaGanador;
  const eraRey = s.rey === ganador;

  if (eraRey) {
    s.racha += 1;
    rachaGanador = s.racha;
    const t = topePara(n, cfg);
    if (t && s.racha >= t) {
      // Salen los dos: el que perdió anteúltimo y el rey último.
      tope = true;
      s.cola.push(perdedor, ganador);
      s.enCancha = [];
      s.rey = null;
      s.racha = 0;
    } else {
      s.cola.push(perdedor);
      s.enCancha = [ganador];
    }
  } else {
    // Retador gana, o se terminó un partido de inicio.
    s.rey = ganador;
    s.racha = 1;
    rachaGanador = 1;
    s.cola.push(perdedor);
    s.enCancha = [ganador];
  }
  completarCancha(s, ahora);
  return { estado: s, resultado: { ganador, perdedor, rachaGanador, tope, eraRey, topeUsado: topePara(n, cfg) } };
}

/** Saca un equipo de la cola o de la cancha (sin resultado). Entra el que corresponde. */
export function quitar(e, id, ahora = null) {
  const s = copia(e);
  const iCola = s.cola.indexOf(id);
  if (iCola >= 0) {
    s.cola.splice(iCola, 1);
    return s;
  }
  const iCancha = s.enCancha.indexOf(id);
  if (iCancha < 0) return s;
  s.enCancha.splice(iCancha, 1);
  if (s.rey === id) {
    s.rey = null;
    s.racha = 0;
  }
  return completarCancha(s, ahora);
}

/**
 * "No estaba": el equipo que tenía que entrar va al final y entra el siguiente.
 * Sirve para el retador en cancha (antes de empezar) o para un equipo de la cola.
 */
export function noEstaba(e, id, ahora = null) {
  const s = copia(e);
  const iCancha = s.enCancha.indexOf(id);
  if (iCancha >= 0) {
    if (s.rey === id) throw new Error('El rey no puede ir al final con "No estaba"');
    if (!s.cola.length) throw new Error('No hay otro equipo para que entre');
    s.enCancha[iCancha] = s.cola.shift();
    s.cola.push(id);
    s.desde = ahora;
    return s;
  }
  const iCola = s.cola.indexOf(id);
  if (iCola < 0) throw new Error('Ese equipo no está en la cola');
  s.cola.splice(iCola, 1);
  s.cola.push(id);
  return s;
}

/**
 * Retirar un equipo.
 * motivo: 'abandono' (si estaba jugando, gana el otro) o 'error' (el partido se cancela sin resultado).
 * Devuelve { estado, resultado } — resultado solo si hubo abandono en cancha.
 */
export function retirar(e, id, { motivo = 'error', cfg, ahora = null } = {}) {
  if (e.cola.includes(id)) return { estado: quitar(e, id, ahora), resultado: null };
  if (!e.enCancha.includes(id)) return { estado: copia(e), resultado: null };
  if (motivo === 'abandono' && e.enCancha.length === 2) {
    const otro = e.enCancha.find((x) => x !== id);
    // El tope se calcula con los equipos que quedan (el que abandonó ya no cuenta).
    const r = resolverPartido(e, otro, cfg, { ahora, nActivos: activos(e) - 1 });
    return { estado: quitar(r.estado, id, ahora), resultado: r.resultado };
  }
  return { estado: quitar(e, id, ahora), resultado: null };
}

/**
 * Deja el estado de acuerdo con los equipos activos de verdad.
 * Se usa al deshacer: los que ya no están activos salen, los que llegaron después van al final.
 */
export function reconciliar(e, idsActivos, ahora = null) {
  let s = copia(e);
  for (const id of [...s.enCancha, ...s.cola]) if (!idsActivos.includes(id)) s = quitar(s, id, ahora);
  for (const id of idsActivos) if (!estaEnJuego(s, id)) s = agregarEquipo(s, id, ahora);
  return s;
}
