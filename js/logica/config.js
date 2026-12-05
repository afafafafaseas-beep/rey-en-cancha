// Configuración por defecto y validación. Módulo puro: no toca el DOM ni la base.

export const CONFIG_DEFECTO = Object.freeze({
  puntosGanar: 18,        // puntos para ganar
  diferencia: 2,          // diferencia mínima
  puntoMaximo: 20,        // quien llega gana aunque sea por 1
  topeHasta4: 0,          // tope de reinado con 4 equipos o menos (0 = sin tope)
  tope5a6: 5,             // con 5 o 6 equipos
  tope7mas: 4,            // con 7 o más
  ventajaRetador: false,  // el retador arranca con puntos a favor
  puntosVentaja: 2,
  suplentesHasta: 5,      // suplentes en otro equipo solo con hasta N equipos activos
  minJugadores: 6,        // con menos avisa, pero deja
  maxJugadores: 8,        // no deja pasar de acá
  horaCierre: '22:30',
  duracionDefecto: 15,    // minutos, hasta tener 2 partidos terminados
  minPartidosDia: 3,      // para el MVP del día
  minPartidosMes: 8,      // para el ranking del mes
  pin: null,              // 4 dígitos, se elige la primera vez
  tema: 'oscuro',         // 'oscuro' o 'claro' (para pleno sol)
});

export function completarConfig(c) {
  return { ...CONFIG_DEFECTO, ...(c || {}) };
}

/** Devuelve una lista de problemas (vacía si está todo bien). */
export function validarConfig(c) {
  const e = [];
  const entero = (k, min, max) => {
    if (!Number.isInteger(c[k]) || c[k] < min || c[k] > max) e.push(`${k} tiene que ser un número entre ${min} y ${max}`);
  };
  entero('puntosGanar', 1, 99);
  entero('diferencia', 1, 10);
  entero('puntoMaximo', 1, 99);
  if (c.puntoMaximo < c.puntosGanar) e.push('El punto máximo no puede ser menor que los puntos para ganar');
  for (const k of ['topeHasta4', 'tope5a6', 'tope7mas']) {
    if (!Number.isInteger(c[k]) || c[k] < 0 || c[k] === 1 || c[k] > 99) e.push('Los topes van de 2 en adelante (0 = sin tope)');
  }
  entero('puntosVentaja', 0, 10);
  entero('suplentesHasta', 0, 99);
  entero('minJugadores', 1, 20);
  entero('maxJugadores', 1, 20);
  if (c.maxJugadores < c.minJugadores) e.push('El máximo de jugadores no puede ser menor que el mínimo');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.horaCierre || '')) e.push('La hora de cierre tiene que ser HH:MM');
  entero('duracionDefecto', 1, 120);
  entero('minPartidosDia', 0, 99);
  entero('minPartidosMes', 0, 999);
  return [...new Set(e)];
}
