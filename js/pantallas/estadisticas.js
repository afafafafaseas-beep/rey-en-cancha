// Estadísticas del día.

import { h, boton, ir, encabezado } from '../ui.js';
import { S, jornadaAbierta, partidosDe, nombre, resolver } from '../datos.js';
import { tablaJugadores, elegibles, mvp, maximoAnotador, reyDelDia, partidosJugados, fmtPuntaje } from '../logica/estadisticas.js';
import { fechaLarga, hora } from '../logica/fechas.js';

const signo = (n) => (n > 0 ? `+${n}` : String(n));

/** Tabla de jugadores (se usa también en el ranking). */
export function tablaHtml(filas, minPartidos) {
  const okIds = new Set(elegibles(filas, minPartidos).map((f) => f.id));
  const orden = [...filas].sort((a, b) => (okIds.has(b.id) ? 1 : 0) - (okIds.has(a.id) ? 1 : 0) || b.puntaje - a.puntaje);
  return h(
    'div',
    { class: 'tabla-caja' },
    h(
      'table',
      { class: 'tabla' },
      h('thead', null, h('tr', null, ['Jugador', 'PJ', 'PG', 'Dif', 'MVP', 'Pts', 'Puntaje'].map((x) => h('th', null, x)))),
      h(
        'tbody',
        null,
        orden.map((f) =>
          h(
            'tr',
            { class: `toca ${okIds.has(f.id) ? '' : 'fuera'}`, onclick: () => ir(`#/jugador/${f.id}`) },
            h('td', null, nombre(f.id)),
            h('td', null, f.partidos),
            h('td', null, f.victorias),
            h('td', null, signo(f.diferencia)),
            h('td', null, f.votos),
            h('td', null, f.puntos),
            h('td', { class: 'puntaje' }, fmtPuntaje(f.puntaje)),
          ),
        ),
      ),
    ),
  );
}

export const leyenda = () =>
  h(
    'p',
    { class: 'suave chico' },
    'PJ partidos · PG ganados · Dif diferencia de puntos · MVP votos · Pts puntos hechos. Puntaje = PG + Dif ÷ 5 + MVP × 3 + Pts ÷ 3. En gris, los que no llegan al mínimo de partidos.',
  );

export function destacado(etiqueta, quien, detalle, oro = false) {
  return h('div', { class: `destacado ${oro ? 'oro' : ''}` }, h('div', { class: 'etiqueta-chica', style: oro ? { color: 'inherit' } : null }, etiqueta), h('div', { class: 'quien' }, quien), detalle && h('div', null, detalle));
}

export async function pantallaEstadisticas(jid) {
  const jornadas = [...S.jornadas.values()].sort((a, b) => b.startedAt - a.startedAt);
  const j = (jid && S.jornadas.get(jid)) || jornadaAbierta() || jornadas[0];
  const volver = jornadaAbierta() ? '#/cancha' : '#/inicio';
  if (!j) return h('main', null, encabezado('Estadísticas del día', { volver }), h('p', null, 'Todavía no hay jornadas.'));

  const res = resolver();
  const partidos = partidosDe(j.id);
  const filas = tablaJugadores(partidos, res);
  const elMvp = mvp(filas, S.cfg.minPartidosDia);
  const anot = maximoAnotador(filas);
  const rey = reyDelDia(partidos);
  const jugados = partidosJugados(partidos);

  const selector = h(
    'select',
    { class: 'campo', 'aria-label': 'Elegir jornada', onchange: (e) => ir(`#/estadisticas/${e.target.value}`) },
    jornadas.map((x) => h('option', { value: x.id, selected: x.id === j.id }, `${fechaLarga(x.date)}${x.closedAt ? '' : ' (abierta)'}${x.demo ? ' · prueba' : ''}`)),
  );

  const lista = partidos
    .filter((m) => m.estado === 'terminado')
    .sort((a, b) => b.endedAt - a.endedAt)
    .map((m) =>
      h(
        'li',
        null,
        h('span', { class: 'nombre' }, `${nombre(m.capitanA)} ${m.scoreA}–${m.scoreB} ${nombre(m.capitanB)}`),
        m.mode === 'resultado' && h('span', { class: 'chip suave' }, 'Solo resultado'),
        m.abandono && h('span', { class: 'chip alerta' }, 'Abandono'),
        m.tope && h('span', { class: 'chip rey' }, 'Tope'),
        h('span', { class: 'suave chico' }, hora(m.endedAt)),
      ),
    );

  return h(
    'main',
    null,
    encabezado('Estadísticas del día', { volver }),
    selector,
    h(
      'div',
      { class: 'destacados', style: { marginTop: '12px' } },
      destacado(
        'MVP del día',
        elMvp ? nombre(elMvp.id) : '—',
        elMvp ? `${fmtPuntaje(elMvp.puntaje)} pts · ${elMvp.votos} ${elMvp.votos === 1 ? 'voto' : 'votos'} MVP · ${elMvp.partidos} partidos` : `Nadie llegó a ${S.cfg.minPartidosDia} partidos todavía.`,
        true,
      ),
      destacado('Máximo anotador', anot ? nombre(anot.id) : '—', anot ? `${anot.puntos} ${anot.puntos === 1 ? 'punto' : 'puntos'}` : 'Todavía no hay puntos con autor.'),
      destacado(
        'Rey del día',
        rey ? `Equipo de ${nombre(rey.capitan)}` : '—',
        rey ? `${rey.racha} ${rey.racha === 1 ? 'seguida' : 'seguidas'} · ${rey.roster.map(nombre).join(', ')}` : 'Todavía no hay partidos.',
      ),
    ),
    h('p', null, h('strong', null, `Partidos jugados: ${jugados}`)),
    boton('Tarjeta del día', () => ir(`#/tarjeta/dia/${j.id}`), 'pri grande'),
    h('h2', null, 'Jugadores'),
    filas.length ? tablaHtml(filas, S.cfg.minPartidosDia) : h('p', { class: 'suave' }, 'Todavía no hay partidos terminados.'),
    leyenda(),
    lista.length > 0 && h('h2', null, 'Partidos'),
    h('ul', { class: 'lista' }, lista),
  );
}
