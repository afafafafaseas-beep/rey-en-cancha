// Base de jugadores: buscar, renombrar, fusionar duplicados y ficha de cada jugador.

import { h, boton, ir, dialogo, confirmar, aviso, intentar, repintar, encabezado, pedirTexto } from '../ui.js';
import { S, jugadoresVigentes, todosLosPartidos, nombre, resolver, jornadaAbierta } from '../datos.js';
import { renombrar, fusionar, crearJugador } from '../acciones.js';
import { normalizar, posiblesDuplicados, mismoNombre, sugerir } from '../logica/nombres.js';
import { tablaJugadores, fichaJugador, fmtPuntaje } from '../logica/estadisticas.js';
import { nombreMes, fechaLarga, fechaLocal } from '../logica/fechas.js';

let filtro = '';

export async function pantallaJugadores() {
  const res = resolver();
  const filas = new Map(tablaJugadores(todosLosPartidos(), res).map((f) => [f.id, f]));
  const todos = jugadoresVigentes().sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const lista = h('ul', { class: 'lista' });
  const pintarLista = () => {
    const q = normalizar(filtro);
    const vis = q ? todos.filter((p) => normalizar(p.name).includes(q)) : todos;
    lista.replaceChildren(
      ...vis.map((p) =>
        h(
          'li',
          null,
          h('span', { class: 'nombre' }, p.name, h('div', { class: 'chico suave' }, `${filas.get(p.id)?.partidos || 0} partidos`)),
          boton('Ficha', () => ir(`#/jugador/${p.id}`), 'sec chato'),
          boton('Renombrar', () => renombrarUI(p.id), 'sec chato'),
        ),
      ),
    );
    if (!vis.length) lista.append(h('li', null, h('span', { class: 'suave' }, 'No hay jugadores con ese nombre.')));
  };
  const buscador = h('input', {
    class: 'campo',
    type: 'search',
    placeholder: 'Buscar jugador',
    value: filtro,
    'aria-label': 'Buscar jugador',
    oninput: (e) => {
      filtro = e.target.value;
      pintarLista();
    },
  });
  pintarLista();

  const dups = posiblesDuplicados(jugadoresVigentes()).slice(0, 20);
  const volver = jornadaAbierta() ? '#/cancha' : '#/inicio';
  return h(
    'main',
    null,
    encabezado(`Jugadores (${todos.length})`, { volver }),
    dups.length > 0 &&
      h(
        'section',
        { class: 'tarjeta alerta' },
        h('h2', null, 'Posibles repetidos'),
        h('p', { class: 'chico' }, 'Nombres muy parecidos. Si son la misma persona, fusionalos.'),
        h(
          'ul',
          { class: 'lista' },
          dups.map(([a, b]) => h('li', null, h('span', { class: 'nombre' }, `${a.name} / ${b.name}`), boton('Fusionar', () => fusionarUI(a.id, b.id), 'sec chato'))),
        ),
      ),
    boton('Fusionar dos jugadores', () => fusionarUI(null, null), 'sec ancho'),
    h('div', { style: { height: '10px' } }),
    buscador,
    lista,
    h('div', { style: { height: '10px' } }),
    boton('+ Agregar jugador', async () => {
      const t = await pedirTexto('Agregar jugador', { etiqueta: 'Nombre' });
      if (!t) return;
      const ex = mismoNombre(jugadoresVigentes(), t);
      if (ex) return aviso(`${ex.name} ya existe`);
      await intentar(() => crearJugador(t));
      repintar();
    }, 'sec ancho'),
  );
}

async function renombrarUI(pid) {
  const p = S.players.get(pid);
  const t = await pedirTexto(`Renombrar a ${p.name}`, { valor: p.name, etiqueta: 'Nombre nuevo' });
  if (!t || t === p.name) return;
  const ex = mismoNombre(jugadoresVigentes(), t);
  if (ex && ex.id !== pid) {
    const ok = await confirmar('Ese nombre ya existe', `Ya hay un jugador que se llama ${ex.name}. ¿Son la misma persona? Podés fusionarlos.`, { si: 'Fusionar', no: 'Cancelar' });
    if (ok) await fusionarUI(ex.id, pid);
    return;
  }
  await intentar(() => renombrar(pid, t));
  aviso('Nombre cambiado');
  repintar();
}

/** Elegir un jugador existente con buscador. */
function buscarJugador(titulo, excluir) {
  return dialogo({
    titulo,
    contenido: (cerrar) => {
      const res = h('div', { class: 'opciones' });
      const input = h('input', {
        class: 'campo',
        type: 'search',
        placeholder: 'Escribí el nombre',
        'aria-label': 'Nombre',
        oninput: () => {
          res.replaceChildren(...sugerir(jugadoresVigentes(), input.value, 8).filter((p) => p.id !== excluir).map((p) => boton(p.name, () => cerrar(p.id), 'sec')));
        },
      });
      setTimeout(() => input.focus(), 50);
      return h('div', null, input, res, h('div', { style: { height: '10px' } }), boton('Cancelar', () => cerrar(null), 'sec ancho'));
    },
  });
}

async function fusionarUI(idA, idB) {
  const a = idA || (await buscarJugador('Fusionar: primer jugador'));
  if (!a) return;
  const b = idB || (await buscarJugador(`¿Con quién fusionás a ${nombre(a)}?`, a));
  if (!b) return;
  const queda = await dialogo({
    titulo: `Fusionar ${nombre(a)} y ${nombre(b)}`,
    texto: 'Se suma todo el historial en un solo jugador. ¿Qué nombre queda?',
    botones: [
      { texto: `Queda "${nombre(a)}"`, valor: a, clase: 'pri' },
      { texto: `Queda "${nombre(b)}"`, valor: b, clase: 'pri' },
      { texto: 'Cancelar', valor: null, clase: 'sec' },
    ],
  });
  if (!queda) return;
  const seVa = queda === a ? b : a;
  const ok = await confirmar(`¿Seguro?`, `"${nombre(seVa)}" pasa a ser "${nombre(queda)}" en todos los partidos. No se puede deshacer.`, { si: 'Fusionar', peligro: true });
  if (!ok) return;
  await intentar(() => fusionar(queda, seVa));
  aviso('Jugadores fusionados');
  repintar();
}

export async function pantallaJugador(pid) {
  const res = resolver();
  const id = res(pid);
  const p = S.players.get(id);
  if (!p) {
    ir('#/jugadores');
    return null;
  }
  if (id !== pid) {
    ir(`#/jugador/${id}`);
    return null;
  }
  const ficha = fichaJugador(todosLosPartidos(), id, res);
  const tot = ficha.total;
  const titulos = [...S.hallOfFame.values()]
    .flatMap((x) => [
      x.jugador && res(x.jugador.id) === id ? `Jugador del mes · ${nombreMes(x.mes)}` : null,
      x.capitan && res(x.capitan.id) === id ? `Capitán del mes · ${nombreMes(x.mes)}` : null,
      x.anotador && res(x.anotador.id) === id ? `Máximo anotador · ${nombreMes(x.mes)}` : null,
    ])
    .filter(Boolean);
  const alias = [...S.players.values()].filter((x) => x.mergedInto && res(x.id) === id).map((x) => x.name);
  const signo = (n) => (n > 0 ? `+${n}` : String(n));
  const dato = (et, v) => h('div', { class: 'destacado' }, h('div', { class: 'etiqueta-chica' }, et), h('div', { class: 'quien' }, v));

  return h(
    'main',
    null,
    encabezado(p.name, { volver: '#/jugadores' }),
    h('p', { class: 'suave' }, `Alta: ${fechaLarga(fechaLocal(p.createdAt))}${alias.length ? ` · También cargado como: ${alias.join(', ')}` : ''}`),
    titulos.length > 0 && h('div', { class: 'tarjeta ok' }, titulos.map((t) => h('div', null, `🏆 ${t}`))),
    h('h2', null, 'Histórico'),
    h(
      'div',
      { class: 'grilla-botones' },
      dato('Partidos', tot.partidos),
      dato('Victorias', tot.victorias),
      dato('Diferencia', signo(tot.diferencia)),
      dato('Votos MVP', tot.votos),
      dato('Puntos hechos', tot.puntos),
      dato('Puntaje', fmtPuntaje(tot.puntaje)),
    ),
    h('h2', null, 'Por mes'),
    ficha.porMes.length
      ? h(
          'div',
          { class: 'tabla-caja' },
          h(
            'table',
            { class: 'tabla' },
            h('thead', null, h('tr', null, ['Mes', 'PJ', 'PG', 'Dif', 'MVP', 'Pts', 'Puntaje'].map((x) => h('th', null, x)))),
            h(
              'tbody',
              null,
              ficha.porMes.map((f) =>
                h(
                  'tr',
                  { class: 'toca', onclick: () => ir(`#/ranking/${f.mes}`) },
                  h('td', null, nombreMes(f.mes)),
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
        )
      : h('p', { class: 'suave' }, 'Todavía no jugó partidos.'),
    h('div', { class: 'fila-botones' }, boton('Renombrar', () => renombrarUI(id)), boton('Fusionar con otro', () => fusionarUI(id, null))),
  );
}
