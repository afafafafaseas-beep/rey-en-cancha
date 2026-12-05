// Duración promedio, espera estimada y cálculo de cierre. Módulo puro. Todo en minutos.

/** Promedio de los partidos terminados (entre empieza y termina). Con menos de 2, el valor de la config. */
export function duracionPromedio(matches, cfg) {
  const d = matches
    .filter((m) => m.estado === 'terminado' && !m.anulado && !m.abandono && m.startedAt && m.endedAt)
    .map((m) => (m.endedAt - m.startedAt) / 60000)
    .filter((x) => x > 0 && x <= cfg.duracionDefecto * 4); // descarta valores absurdos (p. ej. un partido olvidado)
  if (d.length < 2) return cfg.duracionDefecto;
  return d.reduce((s, x) => s + x, 0) / d.length;
}

/** Lo que le falta al partido actual: promedio menos lo que lleva, con mínimo 0. */
export function restante(promedio, inicioActual, ahora) {
  if (!inicioActual) return promedio;
  return Math.max(0, promedio - (ahora - inicioActual) / 60000);
}

/** Espera del equipo en la posición p de la cola (p = 1 es el próximo). */
export function espera(p, resta, promedio) {
  return resta + (p - 1) * promedio;
}

/** Para mostrar: redondeado a 5 minutos (o 'ya'). */
export function esperaTexto(min) {
  if (min < 3) return 'ya';
  const r = Math.max(5, Math.round(min / 5) * 5);
  if (r < 60) return `~${r} min`;
  const h = Math.floor(r / 60);
  const m = r % 60;
  return m ? `~${h} h ${m} min` : `~${h} h`;
}

/**
 * Cuántos partidos completos entran antes del cierre.
 * El partido de la posición p (el que juega el p-ésimo de la cola) termina en: resta + p × promedio.
 * Devuelve:
 *   partidosQueEntran: cuántos partidos más (después del actual) entran
 *   ultimaPosicion:    la posición de la cola que juega el último partido (0 = ninguno de la cola)
 *   actualTermina:     si el partido en cancha termina antes del cierre
 */
export function calcularCierre({ ahora, cierre, resta, promedio }) {
  const disponible = (cierre - ahora) / 60000;
  let entran = 0;
  if (promedio > 0) {
    while (resta + (entran + 1) * promedio <= disponible + 1e-9 && entran < 500) entran++;
  }
  return { partidosQueEntran: entran, ultimaPosicion: entran, actualTermina: resta <= disponible, minutosHastaCierre: disponible };
}

/** ¿El equipo en la posición p llega a jugar antes del cierre? */
export const llegaAJugar = (p, cierreInfo) => p <= cierreInfo.ultimaPosicion;
