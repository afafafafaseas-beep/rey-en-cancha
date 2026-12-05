// Genera los íconos PNG de la app sin dependencias:  node herramientas/iconos.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function trozo(tipo, datos) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const td = Buffer.concat([Buffer.from(tipo), datos]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc32(td));
  return Buffer.concat([largo, td, c]);
}
function png(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const filas = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(filas, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ihdr), trozo('IDAT', deflateSync(filas, { level: 9 })), trozo('IEND', Buffer.alloc(0))]);
}

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const FONDO = hex('#071330');
const FONDO2 = hex('#0a3a8c');
const BLANCO = [255, 255, 255];
const AMARILLO = hex('#f2b705');
const COSTURA = hex('#0a3a8c');

function enPoligono(x, y, pts) {
  let dentro = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

// Coordenadas en 0..1. `escala` achica el dibujo (para el ícono "maskable" que se recorta).
function color(u, v, { redondeado, escala }) {
  const R = 0.2;
  if (redondeado) {
    const cx = Math.min(Math.max(u, R), 1 - R);
    const cy = Math.min(Math.max(v, R), 1 - R);
    if ((u - cx) ** 2 + (v - cy) ** 2 > R * R) return null;
  }
  const fondo = FONDO.map((c, i) => Math.round(c + (FONDO2[i] - c) * v));
  const x = 0.5 + (u - 0.5) / escala;
  const y = 0.5 + (v - 0.5) / escala;
  // corona
  const corona = [
    [0.3, 0.27], [0.3, 0.13], [0.39, 0.21], [0.5, 0.08], [0.61, 0.21], [0.7, 0.13], [0.7, 0.27],
  ];
  if (enPoligono(x, y, corona)) return AMARILLO;
  // pelota
  const bx = 0.5;
  const by = 0.6;
  const br = 0.29;
  const d = Math.hypot(x - bx, y - by);
  if (d <= br) {
    const w = 0.022;
    const costuras = [
      [bx - 0.4, by - 0.12, 0.42],
      [bx + 0.34, by - 0.3, 0.4],
      [bx + 0.16, by + 0.42, 0.38],
    ];
    for (const [cx, cy, r] of costuras) if (Math.abs(Math.hypot(x - cx, y - cy) - r) < w) return COSTURA;
    if (d > br - 0.02) return COSTURA;
    return BLANCO;
  }
  return fondo;
}

function icono(tam, opciones) {
  const S = 4; // supermuestreo para bordes suaves
  const buf = Buffer.alloc(tam * tam * 4);
  for (let py = 0; py < tam; py++) {
    for (let px = 0; px < tam; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const c = color((px + (sx + 0.5) / S) / tam, (py + (sy + 0.5) / S) / tam, opciones);
          if (!c) continue;
          r += c[0];
          g += c[1];
          b += c[2];
          a++;
        }
      }
      const i = (py * tam + px) * 4;
      if (a) {
        buf[i] = Math.round(r / a);
        buf[i + 1] = Math.round(g / a);
        buf[i + 2] = Math.round(b / a);
      }
      buf[i + 3] = Math.round((a / (S * S)) * 255);
    }
  }
  return png(tam, tam, buf);
}

const salida = join(RAIZ, 'icons');
mkdirSync(salida, { recursive: true });
writeFileSync(join(salida, 'icon-192.png'), icono(192, { redondeado: true, escala: 1 }));
writeFileSync(join(salida, 'icon-512.png'), icono(512, { redondeado: true, escala: 1 }));
writeFileSync(join(salida, 'icon-maskable-512.png'), icono(512, { redondeado: false, escala: 0.78 }));
writeFileSync(join(salida, 'apple-touch-icon.png'), icono(180, { redondeado: false, escala: 0.9 }));
console.log('Íconos generados en', salida);
