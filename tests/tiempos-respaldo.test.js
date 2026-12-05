import { test, igual, ok, cerca } from './mini.js';
import { CONFIG_DEFECTO as CFG } from '../js/logica/config.js';
import { duracionPromedio, restante, espera, calcularCierre, llegaAJugar, esperaTexto } from '../js/logica/tiempos.js';
import { cierreDelDia } from '../js/logica/fechas.js';
import { armarRespaldo, leerRespaldo, VERSION_DATOS } from '../js/logica/respaldo.js';
import { nuevoEstado, agregarEquipo, resolverPartido } from '../js/logica/cola.js';
import { registrar, deshacer } from '../js/logica/historial.js';
import { tablaJugadores } from '../js/logica/estadisticas.js';

const MIN = 60000;
const t = (h, m) => new Date(2025, 11, 6, h, m).getTime();

test('9. Duración promedio: usa la config hasta tener 2 partidos terminados', () => {
  const m1 = { estado: 'terminado', startedAt: t(15, 0), endedAt: t(15, 14) };
  const m2 = { estado: 'terminado', startedAt: t(15, 14), endedAt: t(15, 32) };
  igual(duracionPromedio([m1], CFG), 15);
  igual(duracionPromedio([m1, m2], CFG), 16);
  igual(duracionPromedio([m1, m2, { ...m2, anulado: true, endedAt: t(16, 0) }], CFG), 16, 'los anulados no cuentan');
});

test('9. Espera en la cola: lo que falta del actual + (p − 1) × promedio', () => {
  const ahora = t(16, 10);
  const r = restante(16, t(16, 0), ahora); // lleva 10, faltan 6
  igual(r, 6);
  igual(espera(1, r, 16), 6);
  igual(espera(3, r, 16), 38);
  igual(restante(16, t(15, 30), ahora), 0, 'nunca negativo');
  igual(esperaTexto(38), '~40 min');
  igual(esperaTexto(1), 'ya');
  igual(esperaTexto(104), '~1 h 45 min');
  igual(esperaTexto(121), '~2 h');
});

test('9. Cierre a las 21:40 con promedio de 16: entran 3 partidos y del 4.° en adelante no juegan', () => {
  const ahora = t(21, 40);
  const cierre = cierreDelDia(ahora, '22:30');
  const c = calcularCierre({ ahora, cierre, resta: 0, promedio: 16 });
  igual(c.partidosQueEntran, 3);
  igual(c.ultimaPosicion, 3);
  ok(llegaAJugar(3, c));
  ok(!llegaAJugar(4, c));
  // horarios: 21:40, 21:56 y 22:12
  igual([1, 2, 3].map((p) => ahora + espera(p, 0, 16) * MIN), [t(21, 40), t(21, 56), t(22, 12)]);
});

test('9. Cierre con un partido en curso que todavía no termina', () => {
  const ahora = t(22, 0);
  const c = calcularCierre({ ahora, cierre: cierreDelDia(ahora, '22:30'), resta: 10, promedio: 16 });
  igual(c.partidosQueEntran, 1, '22:10 → 22:26');
  igual(c.actualTermina, true);
  const tarde = calcularCierre({ ahora: t(22, 25), cierre: cierreDelDia(ahora, '22:30'), resta: 10, promedio: 16 });
  igual(tarde.partidosQueEntran, 0);
  igual(tarde.actualTermina, false);
});

function datosDeEjemplo() {
  return {
    players: [
      { id: 'p1', name: 'Lucas', createdAt: 1 },
      { id: 'p2', name: 'Pepo', createdAt: 2, mergedInto: 'p3' },
      { id: 'p3', name: 'Pepito', createdAt: 3 },
    ],
    jornadas: [{ id: 'j1', date: '2025-12-06', startedAt: 10, closedAt: null, backupDone: false, estado: { enCancha: ['t1', 't2'], rey: 't1', racha: 2, cola: [], desde: 5 }, deshacer: [], sueltos: ['p1'] }],
    teams: [{ id: 't1', jornadaId: 'j1', captainId: 'p1', titulares: ['p1'], suplentes: [], status: 'activo', joinedAt: 1 }],
    matches: [{ id: 'm1', jornadaId: 'j1', fecha: '2025-12-06', rosterA: ['p1'], rosterB: ['p3'], scoreA: 18, scoreB: 14, winner: 'A', points: [{ lado: 'A', autor: 'p1', t: 1 }], mvpForA: 'p1', mvpForB: null, estado: 'terminado' }],
    hallOfFame: [{ mes: '2025-11', jugador: { id: 'p1', puntaje: 30.2 }, capitan: null, anotador: null, partidos: 9 }],
    settings: { ...CFG, pin: '1234', ventajaRetador: true },
  };
}

test('10. Exportar y volver a importar deja los datos idénticos', () => {
  const datos = datosDeEjemplo();
  const texto = JSON.stringify(armarRespaldo(datos, 123));
  const r = leerRespaldo(texto);
  ok(r.ok, r.error);
  igual(r.respaldo.version, VERSION_DATOS);
  igual(r.respaldo.datos, datos);
  igual(r.resumen, '2 jugadores, 1 jornada, 1 partido');
});

test('10. Importar valida el formato', () => {
  igual(leerRespaldo('hola').ok, false);
  igual(leerRespaldo('{"app":"otra"}').ok, false);
  const r = armarRespaldo(datosDeEjemplo());
  igual(leerRespaldo({ ...r, version: VERSION_DATOS + 1 }).ok, false, 'versión más nueva');
  igual(leerRespaldo({ ...r, datos: { ...r.datos, matches: 'x' } }).ok, false);
  igual(leerRespaldo({ ...r, datos: { ...r.datos, players: [{ id: 1 }] } }).ok, false, 'jugador sin nombre');
});

test('8. Deshacer partido: vuelven la cola, la racha y las estadísticas', () => {
  let e = nuevoEstado();
  for (const id of ['T1', 'T2', 'T3']) e = agregarEquipo(e, id);
  e = resolverPartido(e, 'T1', CFG).estado; // T1 rey, cancha T1-T3
  const teams = new Map(['T1', 'T2', 'T3'].map((id) => [id, { id, jornadaId: 'j', status: 'activo', joinedAt: 1 }]));
  const enCurso = { id: 'm2', estado: 'en_curso', scoreA: 0, scoreB: 0, rosterA: ['a'], rosterB: ['b'], points: [] };
  let matches = new Map([['m2', enCurso]]);
  let pila = registrar([], { etiqueta: 'Partido', estado: e, matches: [enCurso], teams: [] });
  // se termina el partido: gana T1
  const r = resolverPartido(e, 'T1', CFG);
  matches.set('m2', { ...enCurso, estado: 'terminado', scoreA: 18, scoreB: 10, winner: 'A' });
  igual(r.estado.racha, 2);
  igual(tablaJugadores([...matches.values()]).length, 2);
  // deshacer
  const d = deshacer(pila, { matches, teams, jornadaId: 'j' });
  igual(d.estado, e);
  igual(d.estado.racha, 1);
  igual(d.matches.get('m2').estado, 'en_curso');
  igual(tablaJugadores([...d.matches.values()]).length, 0, 'las estadísticas vuelven');
  igual(d.pila.length, 0);
  igual(deshacer(d.pila, { matches, teams, jornadaId: 'j' }), null);
});
