// Jugadores sueltos: lista de espera de personas que vinieron solas.

import { h, boton, ir, dialogo, aviso, intentar, repintar, encabezado, avisar } from '../ui.js';
import { S, jornadaAbierta, activosDe, nombre, capitanDe } from '../datos.js';
import { agregarSuelto, quitarSuelto } from '../acciones.js';
import { titularEn, jugadoresDe, equiposCortos } from '../logica/planteles.js';
import { campoJugador, sumarAEquipo } from './comunes.js';

export async function pantallaSueltos() {
  const j = jornadaAbierta();
  if (!j) {
    ir('#/inicio');
    return null;
  }
  const activos = activosDe(j.id);
  const cortos = equiposCortos(activos, S.cfg);

  const agregar = async (pid) => {
    const t = titularEn(activosDe(j.id), pid);
    if (t) {
      await avisar('Ya está en un equipo', `${nombre(pid)} ya es titular en el equipo de ${capitanDe(t.id)}.`);
      return;
    }
    await intentar(() => agregarSuelto(pid));
    repintar();
  };

  const asignar = async (pid, teamId) => {
    await sumarAEquipo(teamId, pid);
    repintar();
  };

  const elegirEquipo = async (pid) => {
    const v = await dialogo({
      titulo: `¿A qué equipo sumás a ${nombre(pid)}?`,
      contenido: (cerrar) =>
        h(
          'div',
          { class: 'opciones' },
          activos.map((t) => {
            const c = jugadoresDe(t).length;
            return boton(`Equipo de ${capitanDe(t.id)} · ${c} ${c === 1 ? 'jugador' : 'jugadores'}`, () => cerrar(t.id), c < S.cfg.minJugadores ? 'pri' : 'sec');
          }),
          boton('Cancelar', () => cerrar(null), 'sec'),
        ),
    });
    if (v) await asignar(pid, v);
  };

  const partes = [
    encabezado('Jugadores sueltos'),
    h('p', null, 'Gente que vino sola y espera un equipo.'),
    campoJugador({ etiqueta: 'Anotar a alguien suelto', onElegir: agregar, excluir: (pid) => j.sueltos.includes(pid) }),
  ];

  if (cortos.length && j.sueltos.length) {
    partes.push(
      h('h2', null, 'Equipos que necesitan gente'),
      cortos.map((t) =>
        h(
          'div',
          { class: 'tarjeta alerta' },
          h('h3', null, `Equipo de ${capitanDe(t.id)} · tiene ${jugadoresDe(t).length}`),
          h('p', { class: 'chico' }, 'Tocá a quién sumar:'),
          h('div', { class: 'sugerencias' }, j.sueltos.map((pid) => boton(`+ ${nombre(pid)}`, () => asignar(pid, t.id), 'sec chato'))),
        ),
      ),
    );
  }

  partes.push(h('h2', null, `Esperando (${j.sueltos.length})`));
  if (!j.sueltos.length) partes.push(h('p', { class: 'suave' }, 'No hay nadie esperando.'));
  partes.push(
    h(
      'ul',
      { class: 'lista' },
      j.sueltos.map((pid) =>
        h(
          'li',
          null,
          h('span', { class: 'nombre' }, nombre(pid)),
          activos.length > 0 && boton('Sumar a un equipo', () => elegirEquipo(pid), 'sec chato'),
          boton('Quitar', async () => {
            await intentar(() => quitarSuelto(pid));
            aviso(`${nombre(pid)} salió de la lista`);
            repintar();
          }, 'sec chato'),
        ),
      ),
    ),
  );
  return h('main', null, partes);
}
