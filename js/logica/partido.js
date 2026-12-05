// Reglas de fin de partido y marcador. Módulo puro.

/**
 * ¿Terminó el partido? Devuelve 'A', 'B' o null.
 * Gana el primero que llega a `puntosGanar` con `diferencia`; si no, el primero que llega a `puntoMaximo`.
 */
export function finDePartido(a, b, cfg) {
  if (a === b) return null;
  const alto = Math.max(a, b);
  const bajo = Math.min(a, b);
  const gana = (alto >= cfg.puntosGanar && alto - bajo >= cfg.diferencia) || alto >= cfg.puntoMaximo;
  if (!gana) return null;
  return a > b ? 'A' : 'B';
}

/** Situación del marcador: ganador, punto de partido ('A' | 'B' | 'ambos' | null) y punto de oro. */
export function situacion(a, b, cfg) {
  const ganador = finDePartido(a, b, cfg);
  if (ganador) return { ganador, puntoDePartido: null, puntoDeOro: false };
  const pa = finDePartido(a + 1, b, cfg) === 'A';
  const pb = finDePartido(a, b + 1, cfg) === 'B';
  return {
    ganador: null,
    puntoDePartido: pa && pb ? 'ambos' : pa ? 'A' : pb ? 'B' : null,
    puntoDeOro: pa && pb, // el próximo punto gana, para cualquiera de los dos
  };
}

/** Marcador a partir de los puntos cargados (más la ventaja inicial, si hay). */
export function marcadorDe(match) {
  let a = match.inicioA || 0;
  let b = match.inicioB || 0;
  for (const p of match.points || []) {
    if (p.lado === 'A') a++;
    else b++;
  }
  return { a, b };
}

/** En vóley saca el que ganó el último punto. null antes del primer punto. */
export function quienSaca(match) {
  const pts = match.points || [];
  return pts.length ? pts[pts.length - 1].lado : null;
}

/** Devuelve un match nuevo con un punto más (sin autor todavía). */
export function sumarPunto(match, lado, t = null) {
  return { ...match, points: [...(match.points || []), { lado, autor: null, t }] };
}

/** Asigna autor al último punto. autor = id de jugador, o null (error del rival / sin autor). */
export function asignarAutor(match, autor, tipo = null) {
  const pts = [...(match.points || [])];
  if (!pts.length) return match;
  pts[pts.length - 1] = { ...pts[pts.length - 1], autor, ...(tipo ? { tipo } : {}) };
  return { ...match, points: pts };
}

/** Quita el último punto (y su autor). */
export function deshacerPunto(match) {
  const pts = match.points || [];
  if (!pts.length) return match;
  return { ...match, points: pts.slice(0, -1) };
}

/**
 * Valida un resultado final cargado a mano.
 * inicioA / inicioB: puntos con los que arrancó cada equipo (ventaja del retador).
 */
export function validarResultado(a, b, cfg, inicioA = 0, inicioB = 0) {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) {
    return { ok: false, error: 'Cargá dos números enteros.' };
  }
  if (a < inicioA || b < inicioB) {
    return { ok: false, error: `Con la ventaja, el retador arranca con ${Math.max(inicioA, inicioB)}: no puede tener menos.` };
  }
  const ganador = finDePartido(a, b, cfg);
  if (!ganador) return { ok: false, error: `${a} a ${b} no termina el partido.` };
  const antes = ganador === 'A' ? finDePartido(a - 1, b, cfg) : finDePartido(a, b - 1, cfg);
  if (antes) return { ok: false, error: `Con ${a} a ${b} el partido tendría que haber terminado un punto antes.` };
  return { ok: true, ganador };
}
