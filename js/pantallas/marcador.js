// Marcador (modo arbitraje): dos mitades grandes, autor del punto, saque, deshacer, punto de partido y de oro.

import { h, boton, ir, dialogo, confirmar, aviso, intentar, repintar } from '../ui.js';
import { S, jornadaAbierta, partidoEnCurso, nombre } from '../datos.js';
import { empezarMarcador, guardarPartido, cancelarPartido, terminarPartido } from '../acciones.js';
import { marcadorDe, situacion, quienSaca, sumarPunto, asignarAutor, deshacerPunto, finDePartido } from '../logica/partido.js';
import { rosterPartido } from '../logica/planteles.js';
import { pedirVotos, textoResultado, permitido } from './comunes.js';

const ESPERA_AUTOR = 3000;
let ui = { lado: null, timer: null, confirmando: false };

export async function pantallaMarcador() {
  const j = jornadaAbierta();
  if (!j) {
    ir('#/inicio');
    return null;
  }
  let m = partidoEnCurso(j.id);
  if (!m) {
    if (j.estado.enCancha.length < 2) {
      aviso('Falta un equipo para jugar');
      ir('#/cancha');
      return null;
    }
    m = await empezarMarcador();
  }
  clearTimeout(ui.timer);
  ui = { lado: null, timer: null, confirmando: false };

  let actual = m;
  const raiz = h('div', { class: 'marcador' });
  const vivo = () => raiz.isConnected;

  const guardarYa = async (nuevo) => {
    actual = nuevo;
    pintar();
    try {
      await guardarPartido(nuevo);
    } catch (e) {
      console.error(e);
      aviso('No se pudo guardar el punto', 'error');
    }
  };

  const ocultarAutores = () => {
    clearTimeout(ui.timer);
    if (!vivo()) return;
    ui.lado = null;
    pintar();
    revisarFin();
  };

  const punto = (lado) => {
    if (ui.confirmando) return;
    const { a, b } = marcadorDe(actual);
    if (finDePartido(a, b, S.cfg)) {
      revisarFin();
      return;
    }
    clearTimeout(ui.timer);
    ui.lado = lado;
    ui.timer = setTimeout(ocultarAutores, ESPERA_AUTOR);
    if (navigator.vibrate) navigator.vibrate(25);
    guardarYa(sumarPunto(actual, lado, Date.now()));
  };

  const autor = async (pid, tipo = null) => {
    clearTimeout(ui.timer);
    ui.lado = null;
    await guardarYa(asignarAutor(actual, pid, tipo));
    revisarFin();
  };

  const deshacer = () => {
    if (!actual.points.length) return;
    clearTimeout(ui.timer);
    ui.lado = null;
    guardarYa(deshacerPunto(actual));
  };

  const cancelar = async () => {
    if (!(await permitido())) return pintar();
    const ok = await confirmar('¿Cancelar este partido?', 'Se borran los puntos y el partido no cuenta. Los dos equipos siguen en cancha.', {
      si: 'Cancelar partido',
      no: 'Volver al marcador',
      peligro: true,
    });
    if (!ok) return;
    await intentar(() => cancelarPartido(actual));
    aviso('Partido cancelado');
    ir('#/cancha');
  };

  const revisarFin = async () => {
    if (!vivo() || ui.lado || ui.confirmando) return;
    const { a, b } = marcadorDe(actual);
    const g = finDePartido(a, b, S.cfg);
    if (!g) return;
    ui.confirmando = true;
    const cap = nombre(g === 'A' ? actual.capitanA : actual.capitanB);
    const [x, y] = g === 'A' ? [a, b] : [b, a];
    const v = await dialogo({
      titulo: `¿Ganó el equipo de ${cap} ${x} a ${y}?`,
      botones: [
        { texto: 'Sí, terminó', valor: 'si', clase: 'pri' },
        { texto: 'No, deshacer el último punto', valor: 'deshacer', clase: 'sec' },
      ],
    });
    if (v === 'deshacer') {
      ui.confirmando = false;
      deshacer();
      return;
    }
    const votos = await pedirVotos(actual);
    const res = await intentar(() => terminarPartido(actual, votos));
    ui.confirmando = false;
    if (!res) {
      pintar();
      return;
    }
    const txt = textoResultado(res);
    const sigue = res.estado.enCancha.length === 2;
    const v2 = await dialogo({
      titulo: txt.titulo,
      texto: txt.lineas,
      botones: [
        sigue && { texto: 'Arbitrar el próximo partido', valor: 'marcador', clase: 'pri' },
        { texto: 'Ir a la cancha', valor: 'cancha', clase: sigue ? 'sec' : 'pri' },
      ].filter(Boolean),
    });
    if (v2 === 'marcador') repintar();
    else ir('#/cancha');
  };

  const pintar = () => {
    if (!vivo() && raiz.childNodes.length) return;
    const { a, b } = marcadorDe(actual);
    const s = situacion(a, b, S.cfg);
    const saca = quienSaca(actual);
    const rey = jornadaAbierta()?.estado.rey;

    const mitad = (lado) => {
      const teamId = lado === 'A' ? actual.teamAId : actual.teamBId;
      const cap = nombre(lado === 'A' ? actual.capitanA : actual.capitanB);
      const roster = [...(lado === 'A' ? actual.rosterA : actual.rosterB)].sort((x, y) => nombre(x).localeCompare(nombre(y), 'es'));
      const pts = lado === 'A' ? a : b;
      const conAutores = ui.lado === lado;
      const pp = !s.puntoDeOro && s.puntoDePartido === lado;
      return h(
        'section',
        { class: `mitad ${lado} ${conAutores ? 'con-autores' : ''}` },
        h(
          'button',
          { type: 'button', class: 'toque', onclick: () => punto(lado), 'aria-label': `Punto para el equipo de ${cap}` },
          (saca === lado || pp) &&
            h('span', { class: 'etiquetas' }, saca === lado && h('span', { class: 'saque' }, '🏐 Saca'), pp && h('span', { class: 'alerta-punto' }, 'Punto de partido')),
          h(
            'span',
            { class: 'equipo' },
            rey === teamId ? '👑 ' : '',
            `Equipo de ${cap}`,
            actual.ventajaRetador && lado === 'B' && h('span', { class: 'chip rey' }, 'Ventaja retador'),
          ),
          h('span', { class: 'puntos' }, String(pts)),
        ),
        conAutores &&
          h(
            'div',
            { class: 'autores', 'aria-label': '¿Quién hizo el punto?' },
            h('div', { class: 'tiempo' }, h('i')),
            roster.map((pid) => boton(nombre(pid), () => autor(pid), '')),
            boton('Error del rival', () => autor(null, 'error'), 'error-rival'),
          ),
      );
    };

    let franja = null;
    if (s.ganador) franja = h('div', { class: 'franja' }, 'Fin del partido');
    else if (s.puntoDeOro) franja = h('div', { class: 'franja' }, '⚡ PUNTO DE ORO: el próximo punto gana');
    else if (actual.ventajaRetador && !actual.points.length) franja = h('div', { class: 'franja' }, `Ventaja retador: arranca ${actual.inicioA} a ${actual.inicioB}`);

    let cruces = null;
    if (!actual.points.length) {
      const tA = S.teams.get(actual.teamAId);
      const tB = S.teams.get(actual.teamBId);
      const av = tA && tB ? rosterPartido(tA, tB).avisos : [];
      if (av.length) {
        cruces = h('div', { class: 'avisos-cruce' }, av.map((x) => h('div', null, `${nombre(x.playerId)} juega con el equipo de ${nombre(S.teams.get(x.juegaCon).captainId)} (su equipo titular).`)));
      }
    }

    const partes = [
      h(
        'div',
        { class: 'arriba' },
        boton('←', () => ir('#/cancha'), '', { 'aria-label': 'Volver a la cancha' }),
        boton('↶ Deshacer punto', deshacer, 'deshacer', { disabled: !actual.points.length }),
      ),
      cruces,
      franja,
      h('div', { class: 'mitades' }, mitad('A'), h('div', { class: 'red-marcador', 'aria-hidden': 'true' }), mitad('B')),
      h(
        'div',
        { class: 'abajo' },
        boton('Cancelar partido', cancelar, 'chato'),
        h('span', { class: 'chico', style: { flex: '1', textAlign: 'right', color: '#a3afc0', fontWeight: '700' } }, `A ${S.cfg.puntosGanar} por ${S.cfg.diferencia} · máx. ${S.cfg.puntoMaximo}`),
      ),
    ];
    raiz.replaceChildren(...partes.filter(Boolean));
  };

  pintar();
  // Si se recargó la página con el partido ya terminado, pide la confirmación de nuevo.
  setTimeout(revisarFin, 300);
  return raiz;
}
