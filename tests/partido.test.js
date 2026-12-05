import { test, igual, ok } from './mini.js';
import { CONFIG_DEFECTO as CFG } from '../js/logica/config.js';
import { finDePartido, situacion, marcadorDe, quienSaca, sumarPunto, asignarAutor, deshacerPunto, validarResultado } from '../js/logica/partido.js';

test('1. Fin de partido: 18-15 gana', () => igual(finDePartido(18, 15, CFG), 'A'));
test('1. Fin de partido: 18-17 sigue', () => igual(finDePartido(18, 17, CFG), null));
test('1. Fin de partido: 19-17 gana', () => igual(finDePartido(19, 17, CFG), 'A'));
test('1. Fin de partido: 20-19 gana (y al revés)', () => {
  igual(finDePartido(20, 19, CFG), 'A');
  igual(finDePartido(19, 20, CFG), 'B');
});
test('1. Fin de partido: 19-19 es punto de oro', () => {
  const s = situacion(19, 19, CFG);
  igual(s.ganador, null);
  igual(s.puntoDeOro, true);
  igual(s.puntoDePartido, 'ambos');
});
test('1. Punto de partido: 17-15 para A, 18-18 todavía no', () => {
  igual(situacion(17, 15, CFG).puntoDePartido, 'A');
  igual(situacion(15, 17, CFG).puntoDePartido, 'B');
  igual(situacion(18, 18, CFG).puntoDePartido, null);
  igual(situacion(19, 18, CFG).puntoDePartido, 'A');
});
test('1. Ventaja para el retador: arranca 0-2 y las reglas no cambian', () => {
  let m = { inicioA: 0, inicioB: 2, points: [] };
  igual(marcadorDe(m), { a: 0, b: 2 });
  for (let i = 0; i < 16; i++) m = sumarPunto(m, 'B');
  igual(marcadorDe(m), { a: 0, b: 18 });
  igual(finDePartido(0, 18, CFG), 'B');
  // validar resultado cargado a mano con ventaja
  igual(validarResultado(18, 1, CFG, 0, 2).ok, false, 'el retador no puede tener menos de 2');
  igual(validarResultado(18, 2, CFG, 0, 2).ok, true);
  igual(validarResultado(12, 18, CFG, 0, 2).ganador, 'B');
});
test('1. Validar resultado cargado a mano', () => {
  igual(validarResultado(18, 14, CFG).ok, true);
  igual(validarResultado(18, 17, CFG).ok, false, '18-17 no termina');
  igual(validarResultado(20, 15, CFG).ok, false, 'tendría que haber terminado 18-15');
  igual(validarResultado(19, 17, CFG).ok, true);
  igual(validarResultado(20, 18, CFG).ok, true);
  igual(validarResultado(20, 19, CFG).ok, true);
  igual(validarResultado(21, 19, CFG).ok, false);
  igual(validarResultado(14, 18, CFG).ganador, 'B');
});
test('8. Deshacer punto: quita el último punto y su autor, varias veces', () => {
  let m = { inicioA: 0, inicioB: 0, points: [] };
  m = sumarPunto(m, 'A');
  m = asignarAutor(m, 'lucas');
  m = sumarPunto(m, 'B');
  m = asignarAutor(m, 'pepito');
  m = sumarPunto(m, 'B');
  igual(marcadorDe(m), { a: 1, b: 2 });
  igual(quienSaca(m), 'B');
  m = deshacerPunto(m);
  igual(marcadorDe(m), { a: 1, b: 1 });
  igual(m.points[1].autor, 'pepito');
  m = deshacerPunto(m);
  igual(marcadorDe(m), { a: 1, b: 0 });
  igual(quienSaca(m), 'A');
  ok(m.points.every((p) => p.autor !== 'pepito'), 'el autor se fue con el punto');
  m = deshacerPunto(deshacerPunto(m));
  igual(m.points.length, 0);
  igual(quienSaca(m), null);
});
