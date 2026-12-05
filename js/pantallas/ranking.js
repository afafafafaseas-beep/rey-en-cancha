// Ranking del mes y salón de la fama.

import { h, boton, ir, encabezado } from '../ui.js';
import { S, todosLosPartidos, nombre, resolver, jornadaAbierta } from '../datos.js';
import { tablaJugadores, partidosDelMes, resumenMes, fmtPuntaje } from '../logica/estadisticas.js';
import { mesDe, fechaLocal, nombreMes } from '../logica/fechas.js';
import { tablaHtml, leyenda, destacado } from './estadisticas.js';

export async function pantallaRanking(mesArg) {
  const mesActual = mesDe(fechaLocal());
  const mes = mesArg || mesActual;
  const res = resolver();
  const todos = todosLosPartidos();
  const meses = [...new Set([mesActual, ...todos.filter((m) => m.fecha).map((m) => mesDe(m.fecha))])].sort().reverse();
  const delMes = partidosDelMes(todos, mes);
  const filas = tablaJugadores(delMes, res);
  const r = resumenMes(todos, mes, S.cfg, res);
  const archivado = S.hallOfFame.get(mes);
  const hof = [...S.hallOfFame.values()].sort((a, b) => b.mes.localeCompare(a.mes));
  const volver = jornadaAbierta() ? '#/cancha' : '#/inicio';

  const selector = h(
    'select',
    { class: 'campo', 'aria-label': 'Elegir mes', onchange: (e) => ir(`#/ranking/${e.target.value}`) },
    meses.map((m) => h('option', { value: m, selected: m === mes }, `${nombreMes(m)}${m === mesActual ? ' (en curso)' : ''}`)),
  );

  const fuente = archivado || r;
  return h(
    'main',
    null,
    encabezado('Ranking del mes', { volver }),
    selector,
    h('p', { class: 'suave' }, `Suma todas las jornadas del mes. Entran los que jugaron ${S.cfg.minPartidosMes} partidos o más.`),
    h(
      'div',
      { class: 'destacados' },
      destacado(mes === mesActual ? 'Va primero' : 'Jugador del mes', fuente.jugador ? nombre(fuente.jugador.id) : '—', fuente.jugador ? `${fmtPuntaje(fuente.jugador.puntaje)} pts` : `Nadie llegó a ${S.cfg.minPartidosMes} partidos.`, true),
      destacado('Capitán del mes', fuente.capitan ? nombre(fuente.capitan.id) : '—', fuente.capitan ? `Sus equipos ganaron ${fuente.capitan.victorias} partidos` : null),
      destacado('Máximo anotador', fuente.anotador ? nombre(fuente.anotador.id) : '—', fuente.anotador ? `${fuente.anotador.puntos} puntos` : null),
    ),
    h('p', null, h('strong', null, `Partidos jugados: ${r.partidos}`)),
    boton('Tarjeta del mes', () => ir(`#/tarjeta/mes/${mes}`), 'pri grande'),
    h('h2', null, 'Ranking'),
    filas.length ? tablaHtml(filas, S.cfg.minPartidosMes) : h('p', { class: 'suave' }, 'No hay partidos este mes.'),
    leyenda(),
    h('h2', null, '🏆 Salón de la fama'),
    hof.length
      ? h(
          'ul',
          { class: 'lista' },
          hof.map((x) =>
            h(
              'li',
              { style: { display: 'block' } },
              h('div', { class: 'nombre' }, nombreMes(x.mes)),
              h('div', null, `Jugador del mes: ${x.jugador ? `${nombre(x.jugador.id)} (${fmtPuntaje(x.jugador.puntaje)})` : '—'}`),
              h('div', null, `Capitán del mes: ${x.capitan ? `${nombre(x.capitan.id)} (${x.capitan.victorias} victorias)` : '—'}`),
              h('div', null, `Máximo anotador: ${x.anotador ? `${nombre(x.anotador.id)} (${x.anotador.puntos})` : '—'}`),
            ),
          ),
        )
      : h('p', { class: 'suave' }, 'Cuando empiece un mes nuevo, el mes anterior se guarda acá.'),
  );
}
