// Cargar o editar un equipo.

import { h, boton, ir, dialogo, confirmar, aviso, intentar, repintar, encabezado } from '../ui.js';
import { S, jornadaAbierta, activosDe, nombre, capitanDe, partidoEnCurso } from '../datos.js';
import { crearEquipo, sacarDeEquipo, quitarJugador, hacerCapitan, pasarATitular, retirarEquipo, volverAAnotar } from '../acciones.js';
import { titularEn, jugadoresDe, puedeSerSuplente } from '../logica/planteles.js';
import { activos as cantActivos } from '../logica/cola.js';
import { marcadorDe } from '../logica/partido.js';
import { campoJugador, sumarAEquipo, textoResultado } from './comunes.js';

export async function pantallaEquipo(id) {
  const j = jornadaAbierta();
  if (!j) {
    ir('#/inicio');
    return null;
  }
  if (id === 'nuevo' || !id) return equipoNuevo(j);
  const t = S.teams.get(id);
  if (!t) {
    ir('#/cancha');
    return null;
  }
  return equipoEditar(j, t);
}

function equipoNuevo(j) {
  const elegirCapitan = async (pid) => {
    const otro = titularEn(activosDe(j.id), pid);
    if (otro) {
      if (otro.captainId === pid) {
        await dialogo({ titulo: 'Ya es capitán', texto: `${nombre(pid)} ya es el capitán de un equipo anotado hoy.`, botones: [{ texto: 'Entendido', valor: true, clase: 'pri' }] });
        return;
      }
      const v = await dialogo({
        titulo: 'Jugador repetido',
        texto: `${nombre(pid)} ya es titular en el equipo de ${capitanDe(otro.id)}.`,
        botones: [
          { texto: 'Moverlo y que sea capitán de este equipo nuevo', valor: 'mover', clase: 'pri' },
          { texto: 'Dejarlo donde estaba', valor: null, clase: 'sec' },
        ],
      });
      if (!v) return;
      await sacarDeEquipo(otro.id, pid);
    }
    const t = await intentar(() => crearEquipo(jornadaAbierta(), pid));
    if (!t) return;
    aviso(`Equipo de ${nombre(pid)} anotado al final de la cola`);
    ir(`#/equipo/${t.id}`);
  };
  return h(
    'main',
    null,
    encabezado('Nuevo equipo'),
    h('p', null, 'Escribí el nombre del capitán. El equipo se anota al final de la cola y después sumás a los jugadores.'),
    campoJugador({ etiqueta: 'Capitán', placeholder: 'Nombre del capitán', textoBoton: 'Anotar', onElegir: elegirCapitan }),
  );
}

function equipoEditar(j, t) {
  const e = j.estado;
  const n = cantActivos(e);
  const jug = jugadoresDe(t);
  const cant = jug.length;
  let estadoTxt;
  if (t.status === 'retirado') estadoTxt = h('span', { class: 'chip alerta' }, 'Retirado');
  else if (e.rey === t.id) estadoTxt = h('span', { class: 'chip rey' }, `👑 Rey · ${e.racha} seguidas`);
  else if (e.enCancha.includes(t.id)) estadoTxt = h('span', { class: 'chip' }, 'En cancha');
  else estadoTxt = h('span', { class: 'chip suave' }, `En la cola: ${e.cola.indexOf(t.id) + 1}.°`);

  const sumar = async (pid) => {
    await sumarAEquipo(t.id, pid);
    repintar();
  };

  const filaJugador = (pid) => {
    const esCap = t.captainId === pid;
    const esSup = t.suplentes.includes(pid);
    const otroTitular = esSup ? titularEn(activosDe(j.id), pid, t.id) : null;
    return h(
      'li',
      null,
      h('span', { class: 'nombre' }, nombre(pid), ' ', esCap && h('span', { class: 'chip rey' }, 'Capitán'), esSup && h('span', { class: 'chip suave' }, 'Suplente')),
      otroTitular && h('span', { class: 'chico suave', style: { flexBasis: '100%' } }, `Titular en el equipo de ${capitanDe(otroTitular.id)}`),
      t.status === 'activo' && !esCap && !esSup && boton('Capitán', () => intentar(async () => { await hacerCapitan(t.id, pid); repintar(); }), 'sec chato', { 'aria-label': `Hacer capitán a ${nombre(pid)}` }),
      t.status === 'activo' && esSup && !otroTitular && boton('Titular', () => intentar(async () => { await pasarATitular(t.id, pid); repintar(); }), 'sec chato'),
      t.status === 'activo' && !esCap && boton('Quitar', () => quitar(pid), 'sec chato'),
    );
  };

  const quitar = async (pid) => {
    if (!(await confirmar(`¿Quitar a ${nombre(pid)}?`, `Sale del equipo de ${capitanDe(t.id)}. Los partidos que ya jugó no cambian.`, { si: 'Quitar', peligro: true }))) return;
    await intentar(() => quitarJugador(t.id, pid));
    repintar();
  };

  const partes = [encabezado(`Equipo de ${capitanDe(t.id)}`), h('p', null, estadoTxt)];

  partes.push(
    h(
      'p',
      null,
      h('strong', null, `${cant} ${cant === 1 ? 'jugador' : 'jugadores'}`),
      h('span', { class: 'suave' }, ` (mínimo ${S.cfg.minJugadores}, máximo ${S.cfg.maxJugadores})`),
    ),
  );
  if (cant < S.cfg.minJugadores && t.status === 'activo') {
    partes.push(h('div', { class: 'tarjeta alerta' }, h('p', null, `Tiene menos de ${S.cfg.minJugadores}. Puede jugar igual, pero conviene sumar gente.`)));
  }
  partes.push(h('ul', { class: 'lista' }, jug.map(filaJugador)));

  if (t.status === 'activo') {
    if (cant < S.cfg.maxJugadores) {
      partes.push(
        campoJugador({
          etiqueta: 'Sumar jugador',
          placeholder: 'Nombre',
          onElegir: sumar,
          excluir: (pid) => jug.includes(pid),
        }),
      );
      if (!puedeSerSuplente(n, S.cfg)) partes.push(h('p', { class: 'suave chico' }, `Hay ${n} equipos activos: no se permiten suplentes que sean titulares en otro equipo.`));
      if (j.sueltos.length) {
        partes.push(
          h('h3', null, 'Jugadores sueltos'),
          h('p', { class: 'suave chico' }, 'Tocá un nombre para sumarlo a este equipo.'),
          h('div', { class: 'sugerencias' }, j.sueltos.map((pid) => boton(`+ ${nombre(pid)}`, () => sumar(pid), 'sec chato'))),
        );
      }
    } else {
      partes.push(h('p', { class: 'suave' }, 'El equipo está completo.'));
    }
    partes.push(
      h('div', { style: { height: '14px' } }),
      boton('Listo', () => ir('#/cancha'), 'pri grande'),
      h('div', { style: { height: '24px' } }),
      boton('Retirar equipo', () => retirar(j, t), 'peligro ancho'),
    );
  } else {
    partes.push(
      h('div', { style: { height: '14px' } }),
      boton('Volver a anotar (al final de la cola)', () => intentar(async () => {
        await volverAAnotar(t.id);
        aviso('Anotado al final de la cola');
        ir('#/cancha');
      }), 'pri grande'),
    );
  }
  return h('main', null, partes);
}

async function retirar(j, t) {
  const e = j.estado;
  const enCancha = e.enCancha.includes(t.id) && e.enCancha.length === 2;
  let motivo = 'error';
  if (enCancha) {
    const m = partidoEnCurso(j.id);
    const otro = e.enCancha.find((x) => x !== t.id);
    const marcador = m ? (() => { const { a, b } = marcadorDe(m); return ` Van ${a} a ${b}.`; })() : '';
    motivo = await dialogo({
      titulo: `¿Qué pasó con el equipo de ${capitanDe(t.id)}?`,
      texto: `Está en cancha contra el equipo de ${capitanDe(otro)}.${marcador}`,
      botones: [
        { texto: `Abandonó: gana el equipo de ${capitanDe(otro)}`, valor: 'abandono', clase: 'pri' },
        { texto: 'Fue un error de carga: el partido se cancela sin resultado', valor: 'error', clase: 'sec' },
        { texto: 'Volver', valor: null, clase: 'sec' },
      ],
    });
    if (!motivo) return;
  } else if (!(await confirmar(`¿Retirar el equipo de ${capitanDe(t.id)}?`, 'Sale de la cola. Se puede deshacer desde la pantalla principal.', { si: 'Retirar', peligro: true }))) {
    return;
  }
  const res = await intentar(() => retirarEquipo(t.id, motivo));
  if (res === undefined) return;
  if (res) {
    const j2 = jornadaAbierta();
    const txt = textoResultado({ match: { scoreA: 0, scoreB: 0 }, resultado: res, estado: j2.estado });
    aviso(`${txt.lineas.join(' ')}`);
  } else {
    aviso(`Equipo de ${capitanDe(t.id)} retirado`);
  }
  ir('#/cancha');
}
