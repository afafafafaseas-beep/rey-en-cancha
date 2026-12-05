// Íconos de línea (SVG propios, estilo Lucide) y la pelota de la portada.

import { h } from './ui.js';

const linea = (d) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

const ICONOS = {
  pelota: linea(
    '<circle cx="12" cy="12" r="10"/><path d="M11.1 7.1a16.55 16.55 0 0 1 10.9 4"/><path d="M12 12a12.6 12.6 0 0 1-8.7 5"/><path d="M16.8 13.6a16.55 16.55 0 0 1-9 7.5"/><path d="M20.7 17a12.8 12.8 0 0 0-8.7-5 13.3 13.3 0 0 1 0-10"/><path d="M6.3 3.8a16.55 16.55 0 0 0 1.9 11.5"/>',
  ),
  estadisticas: linea('<path d="M3 3v18h18"/><path d="M8 17v-5"/><path d="M13 17V7"/><path d="M18 17v-8"/>'),
  ranking: linea(
    '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  ),
  jugadores: linea('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  ajustes: linea('<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/>'),
  mas: linea('<path d="M12 5v14"/><path d="M5 12h14"/>'),
  candado: linea('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  silbato: linea('<path d="M3 13a5 5 0 1 0 10 0V10h8V6H8a5 5 0 0 0-5 5z"/><circle cx="8" cy="13" r="1.5"/>'),
  sueltos: linea('<circle cx="12" cy="7" r="4"/><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/>'),
  reloj: linea('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  cerrar: linea('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>'),
};

/** Ícono como elemento: icono('ranking') */
export function icono(nombre, clase = '') {
  return h('span', { class: `ico ${clase}`, html: ICONOS[nombre] || '' });
}

/** Pelota de vóley a color, para la portada. */
export const PELOTA = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <defs>
    <radialGradient id="pb" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e9edf5"/></radialGradient>
    <clipPath id="pc"><circle cx="50" cy="50" r="41.7"/></clipPath>
  </defs>
  <circle cx="50" cy="50" r="41.7" fill="url(#pb)"/>
  <g clip-path="url(#pc)" fill="none" stroke-width="12">
    <path d="M46.3 29.6a69 69 0 0 1 45.4 16.7" stroke="#ffd23f" transform="translate(2 -8)"/>
    <path d="M70 56.7a69 69 0 0 1-37.5 31.3" stroke="#2563eb" transform="translate(6 7)"/>
    <path d="M26.3 15.8a69 69 0 0 0 7.9 47.9" stroke="#ff6a1f" transform="translate(-8 2)"/>
  </g>
  <g fill="none" stroke="#0b0f15" stroke-width="3" stroke-linecap="round">
    <circle cx="50" cy="50" r="41.7"/>
    <path d="M46.3 29.6a69 69 0 0 1 45.4 16.7"/>
    <path d="M50 50a52.5 52.5 0 0 1-36.3 20.8"/>
    <path d="M70 56.7a69 69 0 0 1-37.5 31.3"/>
    <path d="M86.3 70.8a53.3 53.3 0 0 0-36.3-20.8 55.4 55.4 0 0 1 0-41.7"/>
    <path d="M26.3 15.8a69 69 0 0 0 7.9 47.9"/>
  </g>
</svg>`;
