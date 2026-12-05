// Utilidades de interfaz: crear elementos, diálogos propios, avisos y navegación.

export function h(tag, props, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'html') el.innerHTML = v; // solo con texto propio, nunca con nombres cargados
    else if (k in el && !['list', 'form', 'for'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  agregar(el, hijos);
  return el;
}

function agregar(el, hijos) {
  for (const c of hijos.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
}

export const boton = (texto, onclick, clase = 'sec', extra = {}) => h('button', { type: 'button', class: `btn ${clase}`, onclick, ...extra }, texto);

// ---------- Diálogos ----------

const capa = () => document.getElementById('capa');
let abiertos = 0;
export const hayDialogo = () => abiertos > 0;

/**
 * Diálogo propio de la app. botones: [{ texto, valor, clase }]
 * Devuelve una promesa con el `valor` del botón tocado.
 */
export function dialogo({ titulo, texto, contenido, botones, clase = '' }) {
  return new Promise((resolver) => {
    abiertos++;
    const cerrar = (valor) => {
      abiertos--;
      fondo.remove();
      resolver(valor);
    };
    const caja = h(
      'div',
      { class: `dialogo ${clase}`, role: 'dialog', 'aria-modal': 'true' },
      titulo && h('h2', null, titulo),
      texto && (Array.isArray(texto) ? texto.map((t) => h('p', null, t)) : h('p', null, texto)),
      typeof contenido === 'function' ? contenido(cerrar) : contenido,
      botones && h('div', { class: 'dialogo-botones' }, botones.map((b) => boton(b.texto, () => cerrar(b.valor), b.clase || 'sec'))),
    );
    const fondo = h('div', { class: 'fondo' }, caja);
    capa().append(fondo);
    const primero = caja.querySelector('input, button');
    if (primero && primero.tagName === 'INPUT') primero.focus();
  });
}

export async function confirmar(titulo, texto, { si = 'Sí', no = 'Cancelar', peligro = false } = {}) {
  return dialogo({
    titulo,
    texto,
    botones: [
      { texto: si, valor: true, clase: peligro ? 'peligro' : 'pri' },
      { texto: no, valor: false, clase: 'sec' },
    ],
  });
}

export async function avisar(titulo, texto, ok = 'Entendido') {
  await dialogo({ titulo, texto, botones: [{ texto: ok, valor: true, clase: 'pri' }] });
}

/** Teclado numérico grande para el PIN. Devuelve el PIN o null. */
export function pedirPin(titulo = 'Poné el PIN', texto = null) {
  return dialogo({
    titulo,
    texto,
    clase: 'dialogo-pin',
    contenido: (cerrar) => {
      let pin = '';
      const puntos = h('div', { class: 'pin-puntos', 'aria-live': 'polite' });
      const pintar = () => {
        puntos.replaceChildren(...[0, 1, 2, 3].map((i) => h('span', { class: i < pin.length ? 'lleno' : '' })));
      };
      const tecla = (d) => {
        if (pin.length >= 4) return;
        pin += d;
        pintar();
        if (pin.length === 4) setTimeout(() => cerrar(pin), 120);
      };
      pintar();
      const teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((d) =>
        d === ''
          ? h('span')
          : h('button', {
              type: 'button',
              class: 'btn tecla',
              'aria-label': d === '⌫' ? 'Borrar' : d,
              onclick: () => {
                if (d === '⌫') {
                  pin = pin.slice(0, -1);
                  pintar();
                } else tecla(d);
              },
            }, d),
      );
      return h('div', null, puntos, h('div', { class: 'teclado' }, teclas), boton('Cancelar', () => cerrar(null), 'sec ancho'));
    },
  });
}

/** Pide un texto. Devuelve el texto o null. */
export function pedirTexto(titulo, { valor = '', etiqueta = '', ok = 'Guardar' } = {}) {
  return dialogo({
    titulo,
    contenido: (cerrar) => {
      const input = h('input', { type: 'text', value: valor, class: 'campo', 'aria-label': etiqueta || titulo, autocomplete: 'off' });
      const form = h(
        'form',
        { onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) cerrar(input.value.trim()); } },
        etiqueta && h('label', { class: 'etiqueta' }, etiqueta),
        input,
        h('div', { class: 'dialogo-botones' }, h('button', { type: 'submit', class: 'btn pri' }, ok), boton('Cancelar', () => cerrar(null), 'sec')),
      );
      setTimeout(() => input.focus(), 50);
      return form;
    },
  });
}

let tAviso = null;
export function aviso(texto, tipo = '') {
  let el = document.getElementById('aviso');
  if (!el) {
    el = h('div', { id: 'aviso', role: 'status' });
    document.body.append(el);
  }
  el.className = `visible ${tipo}`;
  el.textContent = texto;
  clearTimeout(tAviso);
  tAviso = setTimeout(() => (el.className = ''), 3200);
}

// ---------- Navegación ----------

const rutas = new Map();
let guardia = null;
let pintando = false;
let actual = '';

export function ruta(nombre, render) {
  rutas.set(nombre, render);
}

/** guardia(nombre) -> true si se puede entrar; si no, se encarga ella. */
export function ponerGuardia(fn) {
  guardia = fn;
}

export function ir(destino) {
  if (location.hash === destino) repintar();
  else location.hash = destino;
}

export function rutaActual() {
  const [nombre, ...args] = (location.hash.replace(/^#\/?/, '') || '').split('/');
  return { nombre: nombre || 'inicio', args: args.map(decodeURIComponent) };
}

let pendiente = false;

export async function repintar() {
  if (pintando) {
    // Se cambió de pantalla mientras se dibujaba otra: se vuelve a pintar al terminar.
    pendiente = true;
    return;
  }
  pintando = true;
  pendiente = false;
  const hash = location.hash;
  try {
    const { nombre, args } = rutaActual();
    const render = rutas.get(nombre) || rutas.get('inicio');
    if (guardia && !(await guardia(nombre, args))) return;
    const contenido = await render(...args);
    if (contenido && location.hash !== hash) pendiente = true;
    else if (contenido) {
      const app = document.getElementById('app');
      const mismo = actual === location.hash;
      const y = window.scrollY;
      app.replaceChildren(contenido);
      if (mismo) window.scrollTo(0, y);
      else window.scrollTo(0, 0);
      actual = location.hash;
    }
  } catch (e) {
    console.error(e);
    aviso(e.message || 'Algo salió mal', 'error');
  } finally {
    pintando = false;
    if (pendiente) setTimeout(repintar, 0);
  }
}

window.addEventListener('hashchange', repintar);

// ---------- Piezas comunes ----------

export function encabezado(titulo, { volver = '#/cancha', extra = null } = {}) {
  return h(
    'header',
    { class: 'barra' },
    volver ? h('a', { class: 'btn sec volver', href: volver, 'aria-label': 'Volver' }, '←') : null,
    h('h1', null, titulo),
    extra,
  );
}

/** Ejecuta una acción mostrando el error en un aviso si falla. */
export async function intentar(fn) {
  try {
    return await fn();
  } catch (e) {
    console.error(e);
    aviso(e.message || 'No se pudo guardar', 'error');
    return undefined;
  }
}
