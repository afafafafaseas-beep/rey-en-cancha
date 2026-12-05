import { test, igual, ok, lanza } from './mini.js';
import { CONFIG_DEFECTO as CFG } from '../js/logica/config.js';
import { nuevoEstado, agregarEquipo, resolverPartido, noEstaba, retirar, activos, topePara, reconciliar } from '../js/logica/cola.js';

function conEquipos(n) {
  let e = nuevoEstado();
  for (let i = 1; i <= n; i++) e = agregarEquipo(e, 'T' + i);
  return e;
}
const gana = (e, id, cfg = CFG) => resolverPartido(e, id, cfg).estado;

test('2. Inicio: juegan los dos primeros; el ganador queda rey con racha 1', () => {
  let e = conEquipos(4);
  igual(e.enCancha, ['T1', 'T2']);
  igual(e.rey, null);
  e = gana(e, 'T2');
  igual(e.rey, 'T2');
  igual(e.racha, 1);
  igual(e.enCancha, ['T2', 'T3']);
  igual(e.cola, ['T4', 'T1'], 'el que pierde va al final');
});

test('2. Rey gana: suma racha, el retador al final, entra el primero de la cola', () => {
  let e = gana(conEquipos(4), 'T1'); // T1 rey, cola [T4, T2], cancha T1-T3
  e = gana(e, 'T1');
  igual(e.racha, 2);
  igual(e.enCancha, ['T1', 'T4']);
  igual(e.cola, ['T2', 'T3']);
});

test('2. Retador gana: pasa a ser rey con racha 1 y el ex rey va al final', () => {
  let e = gana(gana(conEquipos(4), 'T1'), 'T1'); // cancha T1-T4, cola [T2, T3]
  e = gana(e, 'T4');
  igual(e.rey, 'T4');
  igual(e.racha, 1);
  igual(e.enCancha, ['T4', 'T2']);
  igual(e.cola, ['T3', 'T1']);
});

test('3. Tope con 8 equipos: el rey sale al llegar a 4; perdedor anteúltimo y rey último', () => {
  let e = conEquipos(8);
  e = gana(e, 'T1'); // racha 1
  e = gana(e, 'T1');
  e = gana(e, 'T1');
  igual(e.racha, 3);
  igual(e.enCancha, ['T1', 'T5']);
  const r = resolverPartido(e, 'T1', CFG);
  ok(r.resultado.tope, 'tenía que llegar al tope');
  igual(r.resultado.rachaGanador, 4);
  e = r.estado;
  igual(e.rey, null, 'los que entran juegan un partido de inicio');
  igual(e.racha, 0);
  igual(e.enCancha, ['T6', 'T7']);
  igual(e.cola, ['T8', 'T2', 'T3', 'T4', 'T5', 'T1']);
  e = gana(e, 'T7');
  igual(e.rey, 'T7');
  igual(e.racha, 1);
});

test('3. Tope con 5 equipos: sale al llegar a 5', () => {
  let e = conEquipos(5);
  for (let i = 0; i < 4; i++) e = gana(e, 'T1');
  igual(e.rey, 'T1');
  igual(e.racha, 4);
  const perdedor = e.enCancha[1];
  e = gana(e, 'T1');
  igual(e.rey, null);
  igual(e.cola.slice(-2), [perdedor, 'T1']);
  igual(activos(e), 5);
});

test('3. Con 4 equipos no hay tope', () => {
  let e = conEquipos(4);
  for (let i = 0; i < 12; i++) e = gana(e, 'T1');
  igual(e.rey, 'T1');
  igual(e.racha, 12);
  igual(topePara(4, CFG), null);
  igual(topePara(6, CFG), 5);
  igual(topePara(7, CFG), 4);
});

test('4. El tope se recalcula si cambian los equipos activos durante la racha', () => {
  let e = conEquipos(8);
  for (let i = 0; i < 3; i++) e = gana(e, 'T1');
  igual(e.racha, 3); // con 8 equipos, la próxima lo saca
  // se van dos equipos de la cola: quedan 6, el tope pasa a 5
  e = retirar(e, e.cola[0], { cfg: CFG }).estado;
  e = retirar(e, e.cola[0], { cfg: CFG }).estado;
  igual(activos(e), 6);
  e = gana(e, 'T1');
  igual(e.rey, 'T1', 'con 6 equipos el rey sigue con 4');
  igual(e.racha, 4);
  e = gana(e, 'T1');
  igual(e.rey, null, 'al llegar a 5 sale');
});

test('4. Si llegan equipos durante la racha, el tope baja', () => {
  let e = conEquipos(6);
  for (let i = 0; i < 4; i++) e = gana(e, 'T1');
  igual(e.racha, 4);
  e = agregarEquipo(agregarEquipo(e, 'T7'), 'T8'); // 8 equipos: tope 4
  e = gana(e, 'T1');
  igual(e.rey, null, 'con 8 equipos y 5 seguidas, sale');
});

test('5. "No estaba": el que tenía que entrar va al final y entra el siguiente', () => {
  let e = gana(conEquipos(5), 'T1'); // cancha T1-T3, cola [T4, T5, T2]
  e = noEstaba(e, 'T3');
  igual(e.enCancha, ['T1', 'T4']);
  igual(e.cola, ['T5', 'T2', 'T3']);
  igual(e.rey, 'T1');
  igual(e.racha, 1);
  e = noEstaba(e, 'T5'); // el próximo de la cola tampoco está
  igual(e.cola, ['T2', 'T3', 'T5']);
  lanza(() => noEstaba(e, 'T1'), 'el rey no va al final');
});

test('5. Equipo nuevo va al final de la cola', () => {
  let e = conEquipos(3);
  e = agregarEquipo(e, 'T9');
  igual(e.cola, ['T3', 'T9']);
  lanza(() => agregarEquipo(e, 'T9'), 'no se anota dos veces');
});

test('5. Retirar un equipo de la cola', () => {
  let e = conEquipos(5);
  e = retirar(e, 'T4', { cfg: CFG }).estado;
  igual(e.cola, ['T3', 'T5']);
  igual(e.enCancha, ['T1', 'T2']);
});

test('5. Retirar en cancha por abandono: el otro gana', () => {
  let e = gana(conEquipos(4), 'T1'); // T1 rey (1), cancha T1-T3, cola [T4, T2]
  const r = retirar(e, 'T3', { motivo: 'abandono', cfg: CFG });
  igual(r.resultado.ganador, 'T1');
  igual(r.estado.rey, 'T1');
  igual(r.estado.racha, 2);
  igual(r.estado.enCancha, ['T1', 'T4']);
  igual(r.estado.cola, ['T2']);
  // abandona el rey: el retador queda como rey
  const r2 = retirar(r.estado, 'T1', { motivo: 'abandono', cfg: CFG });
  igual(r2.estado.rey, 'T4');
  igual(r2.estado.racha, 1);
  igual(r2.estado.enCancha, ['T4', 'T2']);
  igual(r2.estado.cola, []);
});

test('5. Retirar en cancha por error de carga: se cancela sin resultado', () => {
  let e = gana(gana(conEquipos(4), 'T1'), 'T1'); // T1 rey (2), cancha T1-T4, cola [T2, T3]
  const r = retirar(e, 'T4', { motivo: 'error', cfg: CFG });
  igual(r.resultado, null);
  igual(r.estado.rey, 'T1');
  igual(r.estado.racha, 2, 'la racha no cambia');
  igual(r.estado.enCancha, ['T1', 'T2']);
  igual(r.estado.cola, ['T3']);
});

test('8. Con un equipo no se puede jugar; con dos juegan una y otra vez', () => {
  let e = conEquipos(1);
  igual(e.enCancha, ['T1']);
  lanza(() => resolverPartido(e, 'T1', CFG));
  e = agregarEquipo(e, 'T2');
  e = gana(e, 'T2');
  igual(e.enCancha, ['T2', 'T1']);
  e = gana(e, 'T2');
  igual(e.enCancha, ['T2', 'T1']);
  igual(e.racha, 2);
});

test('Deshacer: reconciliar respeta equipos que llegaron o se fueron después', () => {
  const e = conEquipos(4);
  const r = reconciliar(e, ['T1', 'T2', 'T4', 'T5']);
  igual(r.enCancha, ['T1', 'T2']);
  igual(r.cola, ['T4', 'T5']);
});
