// Bienvenida (elegir PIN) e inicio de jornada.

import { h, boton, ir, pedirPin, aviso, confirmar } from '../ui.js';
import { S, jornadaAbierta } from '../datos.js';
import { empezarJornada, guardarConfig } from '../acciones.js';
import { fechaLocal, fechaLarga } from '../logica/fechas.js';
import { cerrarJornadaConRespaldo } from './cancha.js';
import { cargarDemo, hayDemo } from '../demo.js';
import { PELOTA } from '../iconos.js';

const portada = (bajada) =>
  h(
    'header',
    { class: 'portada' },
    h('div', { class: 'pelota', html: PELOTA }),
    h('h1', null, 'Rey', h('span', null, 'en Cancha')),
    h('p', { class: 'bajada' }, bajada),
  );

export async function pantallaBienvenida() {
  if (S.cfg.pin) {
    ir('#/inicio');
    return null;
  }
  const elegir = async () => {
    const a = await pedirPin('Elegí un PIN de 4 dígitos', 'Sirve para salir del modo árbitro cuando le prestás el celular a otra persona.');
    if (!a) return;
    const b = await pedirPin('Repetí el PIN');
    if (!b) return;
    if (a !== b) {
      aviso('Los PIN no coinciden. Probá de nuevo.', 'error');
      return;
    }
    await guardarConfig({ ...S.cfg, pin: a });
    aviso('PIN guardado');
    ir('#/inicio');
  };
  return h(
    'main',
    null,
    portada('La cola, el marcador y las estadísticas del vóley, sin internet.'),
    h('p', null, 'Todo queda guardado en este celular. Acordate de descargar un respaldo de vez en cuando.'),
    h('div', { class: 'tarjeta' }, h('h2', null, 'Antes de empezar'), h('p', null, 'Elegí un PIN de 4 dígitos para el modo árbitro.'), boton('Elegir PIN', elegir, 'pri grande')),
  );
}

export async function pantallaInicio() {
  if (!S.cfg.pin) {
    ir('#/bienvenida');
    return null;
  }
  const j = jornadaAbierta();
  const hoy = fechaLocal();
  if (j && j.date === hoy) {
    ir('#/cancha');
    return null;
  }
  const empezar = async () => {
    await empezarJornada();
    aviso('Jornada empezada');
    ir('#/cancha');
  };
  const f = fechaLarga(hoy);
  const partes = [portada(`Hoy es ${f}. ¿Se juega?`)];

  if (j) {
    partes.push(
      h(
        'div',
        { class: 'tarjeta alerta' },
        h('h2', null, 'Quedó una jornada abierta'),
        h('p', null, `La jornada del ${fechaLarga(j.date)} no se cerró.`),
        boton(
          'Cerrarla y empezar la de hoy',
          async () => {
            if (await cerrarJornadaConRespaldo(j, { irAlFinal: false })) await empezar();
          },
          'pri grande',
        ),
        h('div', { style: { height: '10px' } }),
        boton('Seguir con esa jornada', () => ir('#/cancha'), 'sec ancho'),
      ),
    );
  } else {
    partes.push(boton('🏐 Empezar jornada', empezar, 'pri grande empezar'));
  }

  if (!j && !hayDemo()) {
    partes.push(
      h(
        'div',
        { class: 'tarjeta' },
        h('h2', null, 'Probar sin ir a la cancha'),
        h('p', null, 'Carga un día inventado con 8 equipos y algunos partidos ya jugados. Después se borra desde Configuración.'),
        boton(
          'Cargar día de prueba',
          async () => {
            if (!(await confirmar('¿Cargar día de prueba?', 'Se crea una jornada de hoy con 8 equipos inventados. La podés borrar cuando quieras.', { si: 'Cargar' }))) return;
            await cargarDemo();
            aviso('Día de prueba cargado');
            ir('#/cancha');
          },
          'sec ancho',
        ),
      ),
    );
  }
  return h('main', null, partes);
}
