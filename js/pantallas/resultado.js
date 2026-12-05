// Cargar solo el resultado final (sin marcador punto a punto).

import { h, boton, ir, dialogo, avisar, intentar, encabezado } from '../ui.js';
import { S, jornadaAbierta, partidoEnCurso, nombre } from '../datos.js';
import { borradorSoloResultado, terminarPartido } from '../acciones.js';
import { validarResultado } from '../logica/partido.js';
import { pedirVotos, textoResultado } from './comunes.js';

export async function pantallaResultado() {
  const j = jornadaAbierta();
  if (!j) {
    ir('#/inicio');
    return null;
  }
  if (partidoEnCurso(j.id)) {
    await avisar('Hay un partido en el marcador', 'Terminalo o cancelalo antes de cargar un resultado a mano.');
    ir('#/marcador');
    return null;
  }
  if (j.estado.enCancha.length < 2) {
    ir('#/cancha');
    return null;
  }
  const m0 = borradorSoloResultado();
  const v = { A: m0.inicioA, B: m0.inicioB };
  const minimo = { A: m0.inicioA, B: m0.inicioB };
  const campos = {};
  const msg = h('div', { class: 'tarjeta', 'aria-live': 'polite' });
  const siguiente = boton('Siguiente: votos MVP', () => continuar(), 'pri grande');

  const actualizar = () => {
    for (const l of ['A', 'B']) if (Number(campos[l].value) !== v[l]) campos[l].value = v[l];
    const r = validarResultado(v.A, v.B, S.cfg, m0.inicioA, m0.inicioB);
    if (r.ok) {
      const cap = nombre(r.ganador === 'A' ? m0.capitanA : m0.capitanB);
      msg.className = 'tarjeta ok';
      msg.replaceChildren(h('strong', null, `Ganó el equipo de ${cap} ${Math.max(v.A, v.B)} a ${Math.min(v.A, v.B)}.`));
    } else {
      msg.className = 'tarjeta alerta';
      msg.replaceChildren(r.error);
    }
    siguiente.disabled = !r.ok;
  };

  const stepper = (lado) => {
    const cap = nombre(lado === 'A' ? m0.capitanA : m0.capitanB);
    const esRey = j.estado.rey && lado === 'A';
    campos[lado] = h('input', {
      class: 'campo',
      type: 'number',
      inputmode: 'numeric',
      min: minimo[lado],
      max: 99,
      value: v[lado],
      style: { textAlign: 'center', fontSize: '2rem', fontWeight: '900', width: '5em' },
      'aria-label': `Puntos del equipo de ${cap}`,
      oninput: (e) => {
        const n = parseInt(e.target.value, 10);
        v[lado] = Number.isNaN(n) ? 0 : n;
        actualizar();
      },
    });
    const cambiar = (d) => {
      v[lado] = Math.max(minimo[lado], v[lado] + d);
      actualizar();
    };
    return h(
      'div',
      { class: 'tarjeta' },
      h('h2', null, esRey ? '👑 ' : '', `Equipo de ${cap}`),
      h(
        'div',
        { class: 'fila-botones', style: { alignItems: 'center' } },
        boton('−', () => cambiar(-1), 'sec', { style: { fontSize: '2rem', flex: '0 0 72px', minHeight: '72px' }, 'aria-label': 'Restar un punto' }),
        campos[lado],
        boton('+', () => cambiar(1), 'sec', { style: { fontSize: '2rem', flex: '0 0 72px', minHeight: '72px' }, 'aria-label': 'Sumar un punto' }),
      ),
    );
  };

  const continuar = async () => {
    const r = validarResultado(v.A, v.B, S.cfg, m0.inicioA, m0.inicioB);
    if (!r.ok) return;
    const votos = await pedirVotos(m0);
    const res = await intentar(() => terminarPartido({ ...m0, scoreA: v.A, scoreB: v.B }, votos));
    if (!res) return;
    const txt = textoResultado(res);
    await dialogo({ titulo: txt.titulo, texto: txt.lineas, botones: [{ texto: 'Ir a la cancha', valor: true, clase: 'pri' }] });
    ir('#/cancha');
  };

  const raiz = h(
    'main',
    null,
    encabezado('Cargar solo resultado'),
    h('p', null, 'Para cuando nadie llevó el marcador. Este partido no suma puntos por jugador.'),
    m0.ventajaRetador && h('p', null, h('span', { class: 'chip rey' }, 'Ventaja retador'), ` El retador arrancó con ${m0.inicioB}.`),
    stepper('A'),
    stepper('B'),
    msg,
    siguiente,
  );
  actualizar();
  return raiz;
}
