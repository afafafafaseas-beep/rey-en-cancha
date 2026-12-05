// Configuración, PIN, respaldo y día de prueba.

import { h, boton, ir, aviso, avisar, confirmar, pedirPin, intentar, repintar, encabezado } from '../ui.js';
import { S, jornadaAbierta } from '../datos.js';
import { guardarConfig } from '../acciones.js';
import { validarConfig, CONFIG_DEFECTO } from '../logica/config.js';
import { VERSION_DATOS } from '../logica/respaldo.js';
import { descargarRespaldo, copiarRespaldo, compartirRespaldo, puedeCompartirRespaldo, importarDesdeTexto } from './respaldo.js';
import { cargarDemo, borrarDemo, hayDemo } from '../demo.js';
import { fechaLarga } from '../logica/fechas.js';
import { VERSION_APP } from '../version.js';

const NUMEROS = [
  ['Partido', [
    ['puntosGanar', 'Puntos para ganar'],
    ['diferencia', 'Diferencia mínima'],
    ['puntoMaximo', 'Punto máximo (gana aunque sea por 1)'],
    ['puntosVentaja', 'Puntos de ventaja del retador'],
  ]],
  ['Tope de reinado (0 = sin tope)', [
    ['topeHasta4', 'Con 4 equipos o menos'],
    ['tope5a6', 'Con 5 o 6 equipos'],
    ['tope7mas', 'Con 7 equipos o más'],
  ]],
  ['Equipos', [
    ['suplentesHasta', 'Suplentes en otro equipo hasta (equipos activos)'],
    ['minJugadores', 'Mínimo de jugadores (avisa)'],
    ['maxJugadores', 'Máximo de jugadores'],
  ]],
  ['Tiempos', [['duracionDefecto', 'Duración estimada de un partido (min)']]],
  ['Estadísticas', [
    ['minPartidosDia', 'Partidos mínimos para el MVP del día'],
    ['minPartidosMes', 'Partidos mínimos para el ranking del mes'],
  ]],
];

export async function pantallaConfig() {
  const borrador = { ...S.cfg };
  const volver = jornadaAbierta() ? '#/cancha' : '#/inicio';

  const campoNum = (k, etiqueta) =>
    h(
      'div',
      { class: 'ajuste' },
      h('label', { for: `cfg-${k}` }, etiqueta, h('div', { class: 'chico suave' }, `Por defecto: ${CONFIG_DEFECTO[k]}`)),
      h('input', {
        id: `cfg-${k}`,
        class: 'campo',
        type: 'number',
        inputmode: 'numeric',
        value: borrador[k],
        oninput: (e) => (borrador[k] = parseInt(e.target.value, 10)),
      }),
    );

  const interruptor = (k, etiqueta, transformar = (v) => v) =>
    h(
      'label',
      { class: 'interruptor' },
      h('input', { type: 'checkbox', checked: !!transformar(borrador[k], 'leer'), onchange: (e) => (borrador[k] = transformar(e.target.checked, 'escribir')) }),
      etiqueta,
    );

  const guardar = async () => {
    const errores = validarConfig(borrador);
    if (errores.length) return avisar('Revisá estos valores', errores);
    await intentar(() => guardarConfig(borrador));
    document.documentElement.dataset.tema = borrador.tema;
    aviso('Configuración guardada');
    repintar();
  };

  const cambiarPin = async () => {
    const actual = await pedirPin('PIN actual');
    if (actual == null) return;
    if (actual !== S.cfg.pin) return aviso('PIN incorrecto', 'error');
    const a = await pedirPin('PIN nuevo');
    if (!a) return;
    const b = await pedirPin('Repetí el PIN nuevo');
    if (a !== b) return aviso('Los PIN no coinciden', 'error');
    await guardarConfig({ ...S.cfg, pin: a });
    aviso('PIN cambiado');
  };

  const archivo = h('input', {
    type: 'file',
    accept: '.json,application/json,text/plain',
    class: 'oculto',
    onchange: async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      if (await importarDesdeTexto(await f.text())) {
        document.documentElement.dataset.tema = S.cfg.tema;
        ir(jornadaAbierta() ? '#/cancha' : '#/inicio');
      }
    },
  });
  const pegado = h('textarea', { class: 'campo', placeholder: 'Pegá acá el texto del respaldo', 'aria-label': 'Texto del respaldo' });

  const ultimo = S.meta.ultimoRespaldo ? `Último respaldo: ${fechaLarga(S.meta.ultimoRespaldo)}.` : 'Todavía no hiciste ningún respaldo.';

  return h(
    'main',
    null,
    encabezado('Configuración', { volver }),
    NUMEROS.map(([titulo, campos]) => h('section', null, h('h2', null, titulo), campos.map(([k, et]) => campoNum(k, et)))),
    h('section', null, h('h2', null, 'Ventaja'), interruptor('ventajaRetador', `El retador arranca con puntos a favor`)),
    h(
      'section',
      null,
      h('h2', null, 'Horario'),
      h(
        'div',
        { class: 'ajuste' },
        h('label', { for: 'cfg-cierre' }, 'Hora de cierre'),
        h('input', { id: 'cfg-cierre', class: 'campo', type: 'time', value: borrador.horaCierre, oninput: (e) => (borrador.horaCierre = e.target.value) }),
      ),
    ),
    h('section', null, h('h2', null, 'Pantalla'), interruptor('tema', 'Modo claro (para pleno sol)', (v, modo) => (modo === 'leer' ? v === 'claro' : v ? 'claro' : 'oscuro'))),
    h('div', { style: { height: '12px' } }),
    boton('Guardar cambios', guardar, 'pri grande'),
    h('div', { style: { height: '10px' } }),
    boton('Volver a los valores por defecto', async () => {
      if (!(await confirmar('¿Volver a los valores por defecto?', 'El PIN no cambia.', { si: 'Sí, restablecer' }))) return;
      await guardarConfig({ ...CONFIG_DEFECTO, pin: S.cfg.pin, tema: S.cfg.tema });
      aviso('Valores por defecto');
      repintar();
    }, 'sec ancho'),

    h('h2', { style: { marginTop: '1.4em' } }, 'PIN del modo árbitro'),
    boton('Cambiar PIN', cambiarPin, 'sec ancho'),

    h('h2', { style: { marginTop: '1.4em' } }, 'Respaldo'),
    h('p', null, 'Los datos viven solo en este celular. Descargá un respaldo seguido y guardalo en otro lado.'),
    h('p', { class: 'suave' }, ultimo),
    boton('Descargar respaldo', descargarRespaldo, 'pri ancho'),
    h('div', { class: 'fila-botones' }, puedeCompartirRespaldo() && boton('Compartir respaldo', compartirRespaldo), boton('Copiar como texto', copiarRespaldo)),
    h('h3', null, 'Importar respaldo'),
    h('p', { class: 'chico suave' }, 'Reemplaza todos los datos de este celular por los del respaldo. Antes te muestra qué tiene y te pide confirmación.'),
    archivo,
    boton('Elegir archivo de respaldo', () => archivo.click(), 'sec ancho'),
    h('div', { style: { height: '10px' } }),
    pegado,
    boton('Importar el texto pegado', async () => {
      if (!pegado.value.trim()) return aviso('Pegá primero el texto del respaldo');
      if (await importarDesdeTexto(pegado.value)) {
        document.documentElement.dataset.tema = S.cfg.tema;
        ir(jornadaAbierta() ? '#/cancha' : '#/inicio');
      }
    }, 'sec ancho', { style: { marginTop: '8px' } }),

    h('h2', { style: { marginTop: '1.4em' } }, 'Día de prueba'),
    hayDemo()
      ? h('div', null, h('p', null, 'Hay un día de prueba cargado.'), boton('Borrar día de prueba', async () => {
          if (!(await confirmar('¿Borrar el día de prueba?', 'Se borran la jornada, los equipos, los partidos y los jugadores inventados. Lo demás no se toca.', { si: 'Borrar', peligro: true }))) return;
          await intentar(borrarDemo);
          aviso('Día de prueba borrado');
          ir('#/inicio');
        }, 'peligro ancho'))
      : h('div', null, h('p', { class: 'chico suave' }, '8 equipos inventados con algunos partidos jugados, para probar sin ir a la cancha.'), boton('Cargar día de prueba', async () => {
          if (jornadaAbierta()) return avisar('Hay una jornada abierta', 'Cerrá la jornada actual antes de cargar el día de prueba.');
          if (!(await confirmar('¿Cargar día de prueba?', 'Se crea una jornada de hoy con 8 equipos inventados.', { si: 'Cargar' }))) return;
          await intentar(cargarDemo);
          aviso('Día de prueba cargado');
          ir('#/cancha');
        }, 'sec ancho')),

    h('h2', { style: { marginTop: '1.4em' } }, 'Acerca de'),
    h('p', { class: 'suave chico' }, `Rey en Cancha ${VERSION_APP} · formato de datos v${VERSION_DATOS}`),
    h('a', { class: 'btn sec ancho', href: 'tests.html' }, 'Ver pruebas automáticas'),
  );
}
