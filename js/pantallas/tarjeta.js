// Tarjeta del día y del mes: imagen 1080 × 1350 (canvas) y texto para WhatsApp.

import { h, boton, ir, aviso, encabezado } from '../ui.js';
import { S, partidosDe, todosLosPartidos, nombre, resolver } from '../datos.js';
import { tablaJugadores, mvp, maximoAnotador, reyDelDia, partidosJugados, partidosDelMes, elegibles, resumenMes, fmtPuntaje, fmtPuntajeCorto, textoTarjetaDia, textoTarjetaMes } from '../logica/estadisticas.js';
import { fechaLarga, nombreMes, fechaLocal, mesDe } from '../logica/fechas.js';

const W = 1080;
const H = 1350;
const FUENTE = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const AMARILLO = '#ffd23f';

const NARANJA = '#ff7a2e';

function lienzo() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b0f15');
  g.addColorStop(1, '#18212e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // resplandor naranja arriba a la derecha y azul abajo a la izquierda
  const r1 = ctx.createRadialGradient(W, 0, 0, W, 0, 900);
  r1.addColorStop(0, 'rgba(255,106,31,0.42)');
  r1.addColorStop(1, 'rgba(255,106,31,0)');
  ctx.fillStyle = r1;
  ctx.fillRect(0, 0, W, H);
  const r2 = ctx.createRadialGradient(0, H, 0, 0, H, 800);
  r2.addColorStop(0, 'rgba(37,99,235,0.28)');
  r2.addColorStop(1, 'rgba(37,99,235,0)');
  ctx.fillStyle = r2;
  ctx.fillRect(0, 0, W, H);
  // red de vóley de fondo
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  for (let x = -H; x < W + H; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + H, H);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + H, 0);
    ctx.stroke();
  }
  // franja naranja arriba
  const f = ctx.createLinearGradient(0, 0, W, 0);
  f.addColorStop(0, '#ff6a1f');
  f.addColorStop(1, '#ffd23f');
  ctx.fillStyle = f;
  ctx.fillRect(0, 0, W, 16);
  ctx.textBaseline = 'alphabetic';
  return { c, ctx };
}

/** Escribe un texto achicando la letra si no entra. */
function texto(ctx, t, x, y, { tam = 60, peso = 800, color = '#fff', max = W - 160, alinear = 'left', italica = false } = {}) {
  let s = tam;
  ctx.textAlign = alinear;
  do {
    ctx.font = `${italica ? 'italic ' : ''}${peso} ${s}px ${FUENTE}`;
    if (ctx.measureText(t).width <= max) break;
    s -= 2;
  } while (s > 18);
  ctx.fillStyle = color;
  ctx.fillText(t, x, y);
}

/** Texto en varias líneas; devuelve la y final. */
function parrafo(ctx, t, x, y, { tam = 34, peso = 600, color = 'rgba(255,255,255,0.85)', max = W - 160, alto = 1.3, lineas = 3 } = {}) {
  ctx.font = `${peso} ${tam}px ${FUENTE}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  const renglones = [];
  let linea = '';
  for (const p of t.split(' ')) {
    const prueba = linea ? `${linea} ${p}` : p;
    if (ctx.measureText(prueba).width > max && linea) {
      renglones.push(linea);
      linea = p;
    } else linea = prueba;
  }
  if (linea) renglones.push(linea);
  const visibles = renglones.slice(0, lineas);
  if (renglones.length > lineas) {
    let ult = visibles[lineas - 1];
    while (ult && ctx.measureText(ult + '…').width > max) ult = ult.slice(0, -1);
    visibles[lineas - 1] = ult + '…';
  }
  for (const r of visibles) {
    ctx.fillText(r, x, y);
    y += tam * alto;
  }
  return y;
}

function etiqueta(ctx, t, x, y) {
  ctx.font = `900 30px ${FUENTE}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = AMARILLO;
  ctx.fillText(t.toUpperCase().split('').join(String.fromCharCode(8202)), x, y);
}

function pie(ctx, izq) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(80, H - 150, W - 160, 3);
  texto(ctx, izq, 80, H - 85, { tam: 40, peso: 800 });
  texto(ctx, 'Rey en Cancha', W - 80, H - 85, { tam: 32, peso: 700, color: 'rgba(255,255,255,0.6)', alinear: 'right', max: 400 });
}

export function dibujarDia(j) {
  const res = resolver();
  const partidos = partidosDe(j.id);
  const filas = tablaJugadores(partidos, res);
  const elMvp = mvp(filas, S.cfg.minPartidosDia);
  const anot = maximoAnotador(filas);
  const rey = reyDelDia(partidos);
  const { c, ctx } = lienzo();
  const X = 80;
  texto(ctx, '🏐 VÓLEY · REY EN CANCHA', X, 140, { tam: 40, peso: 900, color: NARANJA });
  const f = fechaLarga(j.date);
  texto(ctx, f.toUpperCase(), X, 240, { tam: 92, peso: 900, italica: true });

  let y = 380;
  etiqueta(ctx, 'MVP del día', X, y);
  texto(ctx, elMvp ? nombre(elMvp.id).toUpperCase() : '—', X, y + 120, { tam: 120, peso: 900, italica: true, color: AMARILLO });
  texto(ctx, elMvp ? `${fmtPuntajeCorto(elMvp.puntaje)} pts · ${elMvp.votos} ${elMvp.votos === 1 ? 'voto' : 'votos'} MVP · ${elMvp.partidos} partidos` : `Nadie llegó a ${S.cfg.minPartidosDia} partidos`, X, y + 185, {
    tam: 42,
    peso: 700,
    color: 'rgba(255,255,255,0.85)',
  });

  y = 680;
  etiqueta(ctx, 'Máximo anotador', X, y);
  texto(ctx, anot ? nombre(anot.id) : '—', X, y + 90, { tam: 80, peso: 900 });
  if (anot) texto(ctx, `${anot.puntos} ${anot.puntos === 1 ? 'punto' : 'puntos'}`, X, y + 145, { tam: 40, peso: 700, color: 'rgba(255,255,255,0.85)' });

  y = 920;
  etiqueta(ctx, 'Rey del día', X, y);
  texto(ctx, rey ? `Equipo de ${nombre(rey.capitan)}` : '—', X, y + 90, { tam: 80, peso: 900 });
  if (rey) {
    texto(ctx, `👑 ${rey.racha} ${rey.racha === 1 ? 'seguida' : 'seguidas'}`, X, y + 145, { tam: 40, peso: 800, color: AMARILLO });
    parrafo(ctx, rey.roster.map(nombre).join(' · '), X, y + 200, { tam: 32, lineas: 2 });
  }
  const pj = partidosJugados(partidos);
  pie(ctx, `Partidos jugados: ${pj}`);
  return c;
}

export function dibujarMes(mes) {
  const res = resolver();
  const todos = todosLosPartidos();
  const delMes = partidosDelMes(todos, mes);
  const top = elegibles(tablaJugadores(delMes, res), S.cfg.minPartidosMes).slice(0, 5);
  const r = resumenMes(todos, mes, S.cfg, res);
  const { c, ctx } = lienzo();
  const X = 80;
  texto(ctx, '🏆 VÓLEY · RANKING DEL MES', X, 140, { tam: 40, peso: 900, color: NARANJA });
  const nm = nombreMes(mes);
  texto(ctx, nm.toUpperCase(), X, 240, { tam: 92, peso: 900, italica: true });

  let y = 360;
  if (!top.length) {
    texto(ctx, `Nadie llegó a ${S.cfg.minPartidosMes} partidos todavía`, X, y + 60, { tam: 44, peso: 700 });
  }
  top.forEach((fila, i) => {
    const yy = y + i * 118;
    ctx.fillStyle = i === 0 ? AMARILLO : i < 3 ? NARANJA : 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(X + 42, yy + 40, 42, 0, Math.PI * 2);
    ctx.fill();
    texto(ctx, String(i + 1), X + 42, yy + 58, { tam: 48, peso: 900, color: i === 0 ? '#1a1300' : i < 3 ? '#170800' : '#fff', alinear: 'center', max: 80 });
    texto(ctx, nombre(fila.id), X + 115, yy + 60, { tam: 60, peso: 900, max: 600 });
    texto(ctx, `${fmtPuntaje(fila.puntaje)} pts`, W - X, yy + 60, { tam: 46, peso: 800, color: AMARILLO, alinear: 'right', max: 260 });
  });

  y = 1000;
  const linea = (et, val, yy) => {
    etiqueta(ctx, et, X, yy);
    texto(ctx, val, X, yy + 52, { tam: 44, peso: 800 });
  };
  linea('Jugador del mes', r.jugador ? nombre(r.jugador.id) : '—', y);
  linea('Capitán del mes', r.capitan ? `${nombre(r.capitan.id)} · ${r.capitan.victorias} victorias` : '—', y + 110);
  pie(ctx, r.anotador ? `Máx. anotador: ${nombre(r.anotador.id)} (${r.anotador.puntos})` : `Partidos: ${r.partidos}`);
  return c;
}

function descargarBlob(blob, archivo) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: archivo });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function copiarTexto(t) {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch {
    const ta = h('textarea', { value: t, style: { position: 'fixed', opacity: '0' } });
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/** Pantalla #/tarjeta/dia/<jornadaId> o #/tarjeta/mes/<YYYY-MM> */
export async function pantallaTarjeta(tipo, arg) {
  let canvas;
  let txt;
  let archivo;
  let volver;
  const res = resolver();
  if (tipo === 'mes') {
    const mes = arg || mesDe(fechaLocal());
    canvas = dibujarMes(mes);
    txt = textoTarjetaMes({ mes, matches: todosLosPartidos(), cfg: S.cfg, nombre, resolver: res });
    archivo = `voley-ranking-${mes}.png`;
    volver = `#/ranking/${mes}`;
  } else {
    const j = S.jornadas.get(arg);
    if (!j) {
      ir('#/estadisticas');
      return null;
    }
    canvas = dibujarDia(j);
    txt = textoTarjetaDia({ fecha: j.date, matches: partidosDe(j.id), cfg: S.cfg, nombre, resolver: res });
    archivo = `voley-${j.date}.png`;
    volver = `#/estadisticas/${j.id}`;
  }
  // La imagen PNG se prepara en segundo plano para no frenar la pantalla.
  const blobListo = new Promise((r) => canvas.toBlob(r, 'image/png'));
  let puedeCompartir = false;
  try {
    puedeCompartir = !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] }));
  } catch {}
  canvas.className = 'vista-previa';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Vista previa de la tarjeta');
  const img = canvas;

  const descargar = async () => descargarBlob(await blobListo, archivo);
  const compartir = async () => {
    const blob = await blobListo;
    try {
      await navigator.share({ files: [new File([blob], archivo, { type: 'image/png' })] });
    } catch (e) {
      if (e.name !== 'AbortError') descargarBlob(blob, archivo);
    }
  };
  const area = h('textarea', { class: 'campo', readOnly: true, value: txt, rows: 7, 'aria-label': 'Texto para WhatsApp' });

  return h(
    'main',
    null,
    encabezado(tipo === 'mes' ? 'Tarjeta del mes' : 'Tarjeta del día', { volver }),
    img,
    h(
      'div',
      { class: 'fila-botones' },
      puedeCompartir && boton('Compartir imagen', compartir, 'pri'),
      boton('Descargar imagen', descargar, puedeCompartir ? 'sec' : 'pri'),
    ),
    h('h2', null, 'Texto para WhatsApp'),
    area,
    boton('Copiar texto', async () => aviso((await copiarTexto(txt)) ? 'Texto copiado' : 'No se pudo copiar: mantené apretado el texto'), 'pri grande', { style: { marginTop: '10px' } }),
  );
}
