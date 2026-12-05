// Arranque: carga los datos, define las pantallas y registra el service worker (offline).

import { S, cargarTodo } from './datos.js';
import { ruta, ponerGuardia, repintar, rutaActual, hayDialogo, h } from './ui.js';
import { desbloquear } from './pantallas/comunes.js';
import { pantallaBienvenida, pantallaInicio } from './pantallas/inicio.js';
import { pantallaCancha } from './pantallas/cancha.js';
import { pantallaEquipo } from './pantallas/equipo.js';
import { pantallaSueltos } from './pantallas/sueltos.js';
import { pantallaMarcador } from './pantallas/marcador.js';
import { pantallaResultado } from './pantallas/resultado.js';
import { pantallaEstadisticas } from './pantallas/estadisticas.js';
import { pantallaTarjeta } from './pantallas/tarjeta.js';
import { pantallaRanking } from './pantallas/ranking.js';
import { pantallaJugadores, pantallaJugador } from './pantallas/jugadores.js';
import { pantallaConfig } from './pantallas/config.js';
import { archivarMeses, guardarConfig, guardarMeta } from './acciones.js';
import { icono } from './iconos.js';

ruta('bienvenida', pantallaBienvenida);
ruta('inicio', pantallaInicio);
ruta('cancha', pantallaCancha);
ruta('equipo', pantallaEquipo);
ruta('sueltos', pantallaSueltos);
ruta('marcador', pantallaMarcador);
ruta('resultado', pantallaResultado);
ruta('estadisticas', pantallaEstadisticas);
ruta('tarjeta', pantallaTarjeta);
ruta('ranking', pantallaRanking);
ruta('jugadores', pantallaJugadores);
ruta('jugador', pantallaJugador);
ruta('config', pantallaConfig);

// En modo árbitro solo se puede ver la cancha (sin editar) y usar el marcador.
const PERMITIDAS_ARBITRO = new Set(['cancha', 'marcador']);

// ---------- Barra de abajo ----------
const SECCIONES = [
  { id: 'cancha', texto: 'Cancha', href: '#/inicio', icono: 'pelota', rutas: ['inicio', 'cancha', 'equipo', 'sueltos', 'resultado'] },
  { id: 'estadisticas', texto: 'Estadísticas', href: '#/estadisticas', icono: 'estadisticas', rutas: ['estadisticas'] },
  { id: 'ranking', texto: 'Ranking', href: '#/ranking', icono: 'ranking', rutas: ['ranking'] },
  { id: 'jugadores', texto: 'Jugadores', href: '#/jugadores', icono: 'jugadores', rutas: ['jugadores', 'jugador'] },
  { id: 'ajustes', texto: 'Ajustes', href: '#/config', icono: 'ajustes', rutas: ['config'] },
];

function crearNav() {
  const nav = h(
    'nav',
    { id: 'nav', 'aria-label': 'Secciones' },
    h('div', { class: 'items' }, SECCIONES.map((s) => h('a', { href: s.href, 'data-sec': s.id }, icono(s.icono), h('span', null, s.texto)))),
  );
  document.body.append(nav);
  return nav;
}

function actualizarNav(nombre, args) {
  const nav = document.getElementById('nav') || crearNav();
  const visible = !!S.cfg.pin && !S.meta.arbitro && !['marcador', 'bienvenida'].includes(nombre);
  document.body.classList.toggle('con-nav', visible);
  let sec = SECCIONES.find((s) => s.rutas.includes(nombre))?.id;
  if (nombre === 'tarjeta') sec = args[0] === 'mes' ? 'ranking' : 'estadisticas';
  for (const a of nav.querySelectorAll('a')) {
    const activo = a.dataset.sec === sec;
    a.classList.toggle('activo', activo);
    if (activo) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

ponerGuardia(async (nombre, args) => {
  document.body.classList.toggle('modo-marcador', nombre === 'marcador');
  actualizarNav(nombre, args);
  if (!S.cfg.pin && nombre !== 'bienvenida') {
    location.replace('#/bienvenida');
    return false;
  }
  if (S.meta.arbitro && !PERMITIDAS_ARBITRO.has(nombre)) {
    const ok = await desbloquear('Esta pantalla está bloqueada en modo árbitro.');
    if (!ok) {
      location.replace('#/cancha');
      return false;
    }
  }
  return true;
});

function mostrarError(e) {
  document.getElementById('app').replaceChildren(
    h('main', null, h('h1', null, 'No se pudo abrir la app'), h('p', null, String(e && e.message ? e.message : e)), h('p', null, 'Probá recargar la página. Si sigue pasando, puede que el navegador esté en modo privado.')),
  );
}

function avisarActualizacion(reg) {
  if (document.getElementById('actualizar')) return;
  const barra = h(
    'div',
    { id: 'actualizar', role: 'status' },
    h('span', null, 'Hay una versión nueva de la app.'),
    h('button', { type: 'button', class: 'btn', onclick: () => reg.waiting && reg.waiting.postMessage('actualizar') }, 'Actualizar'),
  );
  document.body.append(barra);
}

async function registrarSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js');
    if (reg.waiting && navigator.serviceWorker.controller) avisarActualizacion(reg);
    reg.addEventListener('updatefound', () => {
      const nuevo = reg.installing;
      nuevo?.addEventListener('statechange', () => {
        if (nuevo.state === 'installed' && navigator.serviceWorker.controller) avisarActualizacion(reg);
      });
    });
    let recargando = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (recargando) return;
      recargando = true;
      location.reload();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  } catch (e) {
    console.warn('Service worker', e);
  }
}

async function arrancar() {
  try {
    await cargarTodo();
  } catch (e) {
    mostrarError(e);
    return;
  }
  // Versión 1.1: el diseño nuevo es oscuro; quien venía con el claro de antes pasa al oscuro una sola vez.
  if (!S.meta.temaV2) {
    try {
      await guardarConfig({ ...S.cfg, tema: 'oscuro' });
      await guardarMeta({ temaV2: true });
    } catch (e) {
      console.warn(e);
    }
  }
  document.documentElement.dataset.tema = S.cfg.tema;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  archivarMeses().catch(() => {});
  await repintar();
  registrarSW();
  // Las esperas de la cola se actualizan solas cada 30 segundos.
  setInterval(() => {
    if (rutaActual().nombre === 'cancha' && !hayDialogo() && document.visibilityState === 'visible') repintar();
  }, 30000);
}

arrancar();
