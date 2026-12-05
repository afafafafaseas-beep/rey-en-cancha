// Fechas locales (no UTC). Módulo puro.

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const dos = (n) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' según la hora local del celular. */
export function fechaLocal(ms = Date.now()) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

export function aDate(fecha) {
  const [y, m, d] = fecha.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const mesDe = (fecha) => fecha.slice(0, 7);

export function nombreDia(fecha) {
  return DIAS[aDate(fecha).getDay()];
}

/** '6/12' */
export function fechaCorta(fecha) {
  const d = aDate(fecha);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/** 'sábado 6/12' */
export function fechaLarga(fecha) {
  return `${nombreDia(fecha)} ${fechaCorta(fecha)}`;
}

/** 'diciembre 2026' */
export function nombreMes(mes) {
  const [y, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]} ${y}`;
}

/** '21:56' */
export function hora(ms) {
  const d = new Date(ms);
  return `${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** Momento de la hora de cierre ('22:30') del mismo día que `ahora`. */
export function cierreDelDia(ahora, horaCierre) {
  const [h, m] = horaCierre.split(':').map(Number);
  const d = new Date(ahora);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}
