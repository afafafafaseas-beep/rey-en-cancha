// Pantalla principal: cancha, próximo equipo y cola.

import { h, boton, ir, confirmar, dialogo, aviso, intentar, repintar } from '../ui.js';
import { S, jornadaAbierta, equiposDe, activosDe, partidosDe, partidoEnCurso, nombre, capitanDe } from '../datos.js';
import { marcarNoEstaba, deshacerUltimo, cerrarJornada, quitarJugador, guardarMeta } from '../acciones.js';
import { topePara, activos as cantActivos } from '../logica/cola.js';
import { jugadoresDe, suplentesCruzados, equiposCortos, rosterPartido } from '../logica/planteles.js';
import { duracionPromedio, restante, espera, esperaTexto, calcularCierre } from '../logica/tiempos.js';
import { cierreDelDia, hora, fechaLarga, fechaLocal } from '../logica/fechas.js';
import { marcadorDe } from '../logica/partido.js';
import { bandaArbitro, permitido } from './comunes.js';
import { descargarRespaldo } from './respaldo.js';
import { icono } from '../iconos.js';

const MIN = 60000;
const seguidas = (n) => `${n} ${n === 1 ? 'seguida' : 'seguidas'}`;

export async function pantallaCancha() {
  const j = jornadaAbierta();
  if (!j) {
    ir('#/inicio');
    return null;
  }
  const arb = S.meta.arbitro;
  const ahora = Date.now();
  const e = j.estado;
  const equipos = equiposDe(j.id);
  const activos = activosDe(j.id);
  const enCurso = partidoEnCurso(j.id);
  const partidos = partidosDe(j.id);
  const n = cantActivos(e);
  const tope = topePara(n, S.cfg);
  const prom = duracionPromedio(partidos, S.cfg);
  const hayPartido = e.enCancha.length === 2;
  const resta = hayPartido ? restante(prom, e.desde || ahora, ahora) : 0;
  const cierreMs = cierreDelDia(ahora, S.cfg.horaCierre);
  const cierre = calcularCierre({ ahora, cierre: cierreMs, resta, promedio: prom });
  const t = (id) => S.teams.get(id);
  const cant = (id) => jugadoresDe(t(id)).length;

  const partes = [bandaArbitro()];

  // ----- Encabezado -----
  partes.push(
    h(
      'header',
      { class: 'cabecera' },
      h('div', { class: 'marca' }, h('div', { class: 'etiqueta-chica' }, j.demo ? '🏐 Día de prueba' : '🏐 Rey en Cancha'), h('h1', null, fechaLarga(j.date))),
      h('span', { class: 'reloj' }, hora(ahora)),
    ),
  );
  if (j.date !== fechaLocal()) {
    partes.push(h('div', { class: 'tarjeta alerta' }, h('p', null, `Esta jornada es del ${fechaLarga(j.date)} y sigue abierta.`), !arb && boton('Cerrarla', () => cerrarJornadaConRespaldo(j), 'sec ancho')));
  }

  // ----- Avisos -----
  if (n === 0) {
    partes.push(h('div', { class: 'tarjeta alerta' }, h('h2', null, 'Todavía no hay equipos'), h('p', null, 'Tocá "Agregar equipo" para anotar el primero.')));
  } else if (n === 1) {
    partes.push(h('div', { class: 'tarjeta alerta' }, h('h2', null, 'Hay un solo equipo'), h('p', null, `Está anotado el equipo de ${capitanDe(e.enCancha[0])}. Hace falta otro equipo para jugar.`)));
  }

  const cruzados = suplentesCruzados(activos, n, S.cfg);
  if (cruzados.length) {
    partes.push(
      h(
        'div',
        { class: 'tarjeta alerta' },
        h('h2', null, 'Suplentes en otro equipo'),
        h('p', null, `Hay ${n} equipos activos: con más de ${S.cfg.suplentesHasta} no se permiten suplentes en otro equipo. Decidí qué hacer:`),
        h(
          'ul',
          { class: 'lista' },
          cruzados.map((c) =>
            h(
              'li',
              null,
              h('span', { class: 'nombre' }, `${nombre(c.playerId)}: suplente en el equipo de ${capitanDe(c.suplenteEn)}${c.titularEn ? ` (titular en el de ${capitanDe(c.titularEn)})` : ''}`),
              !arb &&
                boton('Sacarlo de suplente', () => intentar(async () => {
                  await quitarJugador(c.suplenteEn, c.playerId);
                  repintar();
                }), 'sec chato'),
            ),
          ),
        ),
      ),
    );
  }

  const cortos = equiposCortos(activos, S.cfg);
  if (cortos.length && j.sueltos.length && !arb) {
    partes.push(
      h(
        'div',
        { class: 'tarjeta alerta' },
        h('p', null, `${cortos.map((x) => `El equipo de ${capitanDe(x.id)} tiene ${jugadoresDe(x).length}`).join('. ')}. Hay ${j.sueltos.length} ${j.sueltos.length === 1 ? 'jugador suelto' : 'jugadores sueltos'} esperando.`),
        boton('Ver jugadores sueltos', () => ir('#/sueltos'), 'sec ancho'),
      ),
    );
  }

  // ----- Cancha -----
  if (hayPartido) {
    const [aId, bId] = e.enCancha;
    const ventaja = S.cfg.ventajaRetador && e.rey;
    const r = rosterPartido(t(aId), t(bId));
    const score = enCurso ? marcadorDe(enCurso) : null;
    const lado = (id, pos, pts) => {
      const esRey = e.rey === id;
      return h(
        'div',
        { class: `lado ${pos} ${esRey ? 'es-rey' : ''}` },
        h(
          'div',
          { class: 'quien' },
          h('div', { class: 'de' }, esRey ? 'Rey · equipo de' : e.rey ? 'Retador · equipo de' : 'Equipo de'),
          h('div', { class: 'nombre' }, capitanDe(id)),
          h(
            'div',
            { class: 'meta' },
            h('span', { class: 'chip' }, `${cant(id)} jugadores`),
            esRey && h('span', { class: 'chip rey' }, `${seguidas(e.racha)} · ${tope ? `tope ${tope}` : 'sin tope'}`),
            !esRey && ventaja && h('span', { class: 'chip rey' }, `+${S.cfg.puntosVentaja} ventaja`),
          ),
        ),
        score && h('div', { class: 'tanteador', 'aria-label': `${pts} puntos` }, String(pts)),
      );
    };
    const tarjeta = h(
      'section',
      { class: 'tarjeta cancha', 'aria-label': 'En cancha' },
      h(
        'div',
        { class: 'cab' },
        h('div', { class: 'etiqueta-chica' }, e.rey ? 'En cancha' : 'Partido de inicio'),
        enCurso ? h('span', { class: 'vivo' }, 'En juego') : h('span', { class: 'chip suave' }, 'Por empezar'),
      ),
      h('div', { class: 'campo-juego' }, lado(aId, 'arriba', score?.a), h('div', { class: 'red', 'aria-hidden': 'true' }), lado(bId, 'abajo', score?.b)),
      !e.rey && h('p', { class: 'suave' }, 'El que gane queda como rey.'),
      e.rey && tope && e.racha + 1 >= tope && h('p', { class: 'aviso-tope' }, `Si el rey gana llega al tope (${tope}): salen los dos y entran los dos próximos.`),
      r.avisos.map((a) => h('p', null, h('strong', null, `${nombre(a.playerId)} juega con el equipo de ${capitanDe(a.juegaCon)} (su equipo titular).`))),
    );
    const sumar = (...xs) => tarjeta.append(...xs.filter((x) => x != null && x !== false));
    if (enCurso) {
      sumar(h('div', { style: { height: '12px' } }), boton([icono('silbato'), 'Seguir arbitrando'], () => ir('#/marcador'), 'pri grande'));
    } else {
      sumar(
        h('div', { style: { height: '12px' } }),
        boton([icono('silbato'), 'Arbitrar partido'], () => ir('#/marcador'), 'pri grande'),
        !arb && h('div', { style: { height: '10px' } }),
        !arb && boton('Cargar solo resultado', () => ir('#/resultado'), 'sec ancho'),
      );
    }
    const lleva = e.desde ? Math.max(0, Math.round((ahora - e.desde) / MIN)) : 0;
    sumar(h('div', { class: 'info-tiempo' }, h('span', null, `⏱ Llevan ${lleva} min`), h('span', null, `Termina ~${hora(ahora + resta * MIN)} · prom. ${Math.round(prom)} min`)));
    if (!arb && e.cola.length && !(enCurso && enCurso.points.length)) {
      const quienes = e.rey ? [bId] : [aId, bId];
      sumar(
        h(
          'div',
          { class: 'fila-botones' },
          quienes.map((id) => boton(`No vino ${capitanDe(id)} → al final`, () => noEstaba(id), 'sec chato')),
        ),
      );
    }
    partes.push(tarjeta);
  }

  // ----- Próximo -----
  if (e.cola.length && hayPartido) {
    const p1 = e.cola[0];
    const min1 = espera(1, resta, prom);
    partes.push(
      h(
        'section',
        { class: 'proximo', 'aria-label': 'Próximo equipo' },
        h('div', { class: 'etiqueta-chica' }, 'Próximo en entrar'),
        h('div', { class: 'nombre' }, `Equipo de ${capitanDe(p1)}`),
        h('div', { class: 'espera' }, min1 < 3 ? 'Entra ya' : `Entra en ${esperaTexto(min1)} aprox. (${hora(ahora + min1 * MIN)})`),
        !arb && e.cola.length > 1 && boton(`No está ${capitanDe(p1)} → al final`, () => noEstaba(p1), 'btn ancho'),
      ),
    );
  }

  // ----- Cola -----
  if (e.cola.length) {
    const resumenCierre = hayPartido
      ? cierre.minutosHastaCierre <= 0
        ? `Ya pasó la hora de cierre (${S.cfg.horaCierre}).`
        : `Hasta las ${S.cfg.horaCierre} entran aprox. ${cierre.partidosQueEntran} ${cierre.partidosQueEntran === 1 ? 'partido' : 'partidos'} más.`
      : null;
    partes.push(
      h(
        'section',
        null,
        h('h2', null, `Cola (${e.cola.length})`),
        resumenCierre && h('div', { class: 'cierre-resumen' }, icono('reloj'), h('span', null, resumenCierre)),
        h(
          'ol',
          { class: 'cola' },
          e.cola.map((id, i) => {
            const p = i + 1;
            const min = espera(p, resta, prom);
            const noLlega = hayPartido && p > cierre.ultimaPosicion;
            const ultimo = hayPartido && p === cierre.ultimaPosicion;
            const c = cant(id);
            return h(
              'li',
              { class: `${noLlega ? 'no-llega' : ''} ${ultimo ? 'ultimo' : ''} ${arb ? '' : 'toca'}`, onclick: arb ? null : () => ir(`#/equipo/${id}`) },
              h('span', { class: 'pos' }, p),
              h(
                'div',
                { class: 'info' },
                h('div', { class: 'nombre' }, `Equipo de ${capitanDe(id)}`),
                h(
                  'div',
                  { class: 'detalle' },
                  `${c} ${c === 1 ? 'jugador' : 'jugadores'}`,
                  c < S.cfg.minJugadores ? ` · faltan ${S.cfg.minJugadores - c}` : '',
                  ultimo ? ' · último partido antes del cierre' : '',
                  noLlega ? ' · probablemente no juega' : '',
                ),
              ),
              hayPartido && h('div', { class: 'espera' }, esperaTexto(min), h('div', { class: 'chico suave' }, hora(ahora + min * MIN))),
            );
          }),
        ),
        hayPartido && h('p', { class: 'suave chico' }, 'Las esperas son aproximadas: si un rey llega al tope, entran dos equipos juntos.'),
      ),
    );
  }

  // ----- Deshacer -----
  const ult = j.deshacer[j.deshacer.length - 1];
  if (ult && !arb) {
    partes.push(
      h(
        'div',
        { class: 'tarjeta' },
        h('div', { class: 'etiqueta-chica' }, 'Última acción'),
        h('p', null, ult.etiqueta, h('span', { class: 'suave' }, ` · ${hora(ult.en)}`)),
        boton('Deshacer', () => deshacer(ult), 'sec ancho'),
      ),
    );
  }

  // ----- Accesos -----
  if (!arb) {
    const retirados = equipos.filter((x) => x.status === 'retirado');
    partes.push(
      h(
        'nav',
        { class: 'grilla-botones', 'aria-label': 'Accesos' },
        boton([icono('mas'), 'Agregar equipo'], () => ir('#/equipo/nuevo'), 'pri agregar'),
        boton([icono('sueltos'), `Sueltos (${j.sueltos.length})`], () => ir('#/sueltos'), 'sec apilado'),
        boton([icono('candado'), 'Modo árbitro'], activarArbitro, 'sec apilado'),
      ),
    );
    if (retirados.length) {
      partes.push(
        h(
          'section',
          null,
          h('h2', null, `Retirados (${retirados.length})`),
          h('ul', { class: 'lista' }, retirados.map((x) => h('li', null, h('span', { class: 'nombre' }, `Equipo de ${capitanDe(x.id)}`), boton('Ver', () => ir(`#/equipo/${x.id}`), 'sec chato')))),
        ),
      );
    }
    partes.push(h('div', { style: { height: '10px' } }), boton([icono('cerrar'), 'Cerrar jornada'], () => cerrarJornadaConRespaldo(j), 'sec ancho'));
  } else {
    partes.push(h('p', { class: 'suave centro' }, 'En modo árbitro solo se puede arbitrar, cargar votos MVP y ver la cola.'));
  }

  return h('main', null, partes);
}

async function noEstaba(id) {
  if (!(await permitido())) return;
  const ok = await confirmar(`¿No vino el equipo de ${capitanDe(id)}?`, 'Va al final de la cola y entra el siguiente.', { si: 'Sí, al final' });
  if (!ok) return;
  await intentar(async () => {
    await marcarNoEstaba(id);
    aviso(`Equipo de ${capitanDe(id)} al final de la cola`);
  });
  repintar();
}

async function deshacer(ult) {
  if (!(await permitido())) return;
  const texto = ult.tipo === 'partido' ? 'La cola, las rachas y las estadísticas vuelven a como estaban antes de ese partido.' : 'La cola vuelve a como estaba antes.';
  if (!(await confirmar(`¿Deshacer "${ult.etiqueta}"?`, texto, { si: 'Deshacer' }))) return;
  const item = await intentar(deshacerUltimo);
  if (!item) return repintar();
  const j = jornadaAbierta();
  const m = partidoEnCurso(j.id);
  if (item.tipo === 'partido' && m) {
    aviso('Partido deshecho: volvió al marcador');
    ir('#/marcador');
  } else {
    aviso('Listo, deshecho');
    repintar();
  }
}

async function activarArbitro() {
  const ok = await confirmar(
    '¿Activar el modo árbitro?',
    [
      'Sirve para prestarle el celular a otra persona.',
      'Va a poder arbitrar, deshacer puntos, cargar los votos MVP y ver la cola. Para todo lo demás hace falta el PIN.',
    ],
    { si: 'Activar' },
  );
  if (!ok) return;
  await guardarMeta({ arbitro: true });
  aviso('Modo árbitro activado');
  repintar();
}

/** Cierra la jornada; si hoy no se hizo respaldo, lo recuerda. Devuelve true si se cerró. */
export async function cerrarJornadaConRespaldo(jornada, { irAlFinal = true } = {}) {
  if (!(await permitido())) return false;
  const j = S.jornadas.get(jornada.id);
  const enCurso = partidoEnCurso(j.id);
  const ok = await confirmar(
    '¿Cerrar la jornada?',
    ['Se termina el día. Las estadísticas quedan guardadas.', enCurso ? 'El partido que está en el marcador se descarta.' : null].filter(Boolean),
    { si: 'Cerrar jornada', peligro: true },
  );
  if (!ok) return false;
  if (!j.backupDone && S.meta.ultimoRespaldo !== fechaLocal()) {
    const v = await dialogo({
      titulo: 'Hoy no hiciste respaldo',
      texto: 'Los datos están solo en este celular. Conviene descargar un respaldo y guardarlo en otro lado (Drive, WhatsApp, mail).',
      botones: [
        { texto: 'Descargar respaldo ahora', valor: 'si', clase: 'pri' },
        { texto: 'Cerrar sin respaldo', valor: 'no', clase: 'sec' },
        { texto: 'Cancelar', valor: null, clase: 'sec' },
      ],
    });
    if (!v) return false;
    if (v === 'si') await descargarRespaldo();
  }
  await cerrarJornada(S.jornadas.get(j.id));
  aviso('Jornada cerrada');
  if (irAlFinal) ir(`#/estadisticas/${j.id}`);
  return true;
}
