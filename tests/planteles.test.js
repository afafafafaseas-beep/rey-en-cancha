import { test, igual, ok } from './mini.js';
import { CONFIG_DEFECTO as CFG } from '../js/logica/config.js';
import { chequearAlta, aplicarAlta, suplentesCruzados, rosterPartido, equiposCortos, puedeSerSuplente } from '../js/logica/planteles.js';
import { normalizar, sugerir, mismoNombre, parecidos, sonParecidos, crearResolver } from '../js/logica/nombres.js';

const eq = (id, captainId, titulares, suplentes = []) => ({ id, captainId, titulares: [captainId, ...titulares], suplentes, status: 'activo' });

test('6. Jugador repetido: frena la carga y dice en qué equipo es titular', () => {
  const teams = [eq('caro', 'Caro', ['Juan', 'Ana']), eq('pepito', 'Pepito', ['Lu'])];
  const r = chequearAlta({ teams, teamId: 'pepito', playerId: 'Juan', nActivos: 6, cfg: CFG });
  igual(r.tipo, 'conflicto');
  igual(r.otro.id, 'caro');
  igual(r.opciones, ['mover', 'dejar'], 'con 6 equipos no puede ser suplente');
  igual(chequearAlta({ teams, teamId: 'pepito', playerId: 'Lu', nActivos: 6, cfg: CFG }).tipo, 'yaEsta');
  igual(chequearAlta({ teams, teamId: 'pepito', playerId: 'Nuevo', nActivos: 6, cfg: CFG }).tipo, 'ok');
});

test('6. Moverlo deja de estar en el otro equipo', () => {
  const teams = [eq('caro', 'Caro', ['Juan', 'Ana']), eq('pepito', 'Pepito', ['Lu'])];
  const cambios = aplicarAlta(teams, 'pepito', 'Juan', 'mover');
  const caro = cambios.find((t) => t.id === 'caro');
  const pepito = cambios.find((t) => t.id === 'pepito');
  igual(caro.titulares, ['Caro', 'Ana']);
  igual(pepito.titulares, ['Pepito', 'Lu', 'Juan']);
  igual(aplicarAlta(teams, 'pepito', 'Juan', 'dejar'), []);
});

test('6. Suplente permitido solo con 5 equipos activos o menos', () => {
  igual(puedeSerSuplente(5, CFG), true);
  igual(puedeSerSuplente(6, CFG), false);
  const teams = [eq('caro', 'Caro', ['Juan']), eq('pepito', 'Pepito', [])];
  const r = chequearAlta({ teams, teamId: 'pepito', playerId: 'Juan', nActivos: 5, cfg: CFG });
  igual(r.opciones, ['mover', 'dejar', 'suplente']);
  const cambios = aplicarAlta(teams, 'pepito', 'Juan', 'suplente');
  igual(cambios[0].suplentes, ['Juan']);
  // un capitán no se puede mover a otro equipo
  const r2 = chequearAlta({ teams, teamId: 'pepito', playerId: 'Caro', nActivos: 5, cfg: CFG });
  igual(r2.esCapitan, true);
  igual(r2.opciones, ['dejar', 'suplente']);
});

test('6. Si pasan de 5 equipos, lista los suplentes cruzados', () => {
  const teams = [eq('martin', 'Martin', ['Tomas']), eq('caro', 'Caro', [], ['Tomas'])];
  igual(suplentesCruzados(teams, 5, CFG), []);
  igual(suplentesCruzados(teams, 6, CFG), [{ playerId: 'Tomas', suplenteEn: 'caro', titularEn: 'martin' }]);
});

test('6. Partido entre su equipo titular y su equipo suplente: juega con el titular', () => {
  const martin = eq('martin', 'Martin', ['Tomas', 'X']);
  const caro = eq('caro', 'Caro', ['Y'], ['Tomas']);
  const r = rosterPartido(caro, martin);
  igual(r.rosterA, ['Caro', 'Y'], 'no cuenta como jugador de Caro');
  igual(r.rosterB, ['Martin', 'Tomas', 'X']);
  igual(r.avisos, [{ playerId: 'Tomas', juegaCon: 'martin', titularDe: 'martin' }]);
  // contra otro equipo, juega como suplente
  const otro = eq('otro', 'Z', []);
  igual(rosterPartido(caro, otro).rosterA, ['Caro', 'Y', 'Tomas']);
});

test('Jugadores sueltos: detecta equipos con menos del mínimo', () => {
  const teams = [eq('a', 'A', ['1', '2', '3', '4', '5']), eq('b', 'B', ['1', '2', '3', '4'])];
  igual(equiposCortos(teams, CFG).map((t) => t.id), ['b']);
});

test('Nombres: sin mayúsculas ni tildes, sugerencias y parecidos', () => {
  igual(normalizar('  José  MARÍA '), 'jose maria');
  const players = [
    { id: '1', name: 'Pepito' },
    { id: '2', name: 'José María' },
    { id: '3', name: 'Agustín' },
    { id: '4', name: 'Viejo', mergedInto: '1' },
  ];
  igual(sugerir(players, 'jose').map((p) => p.id), ['2']);
  igual(sugerir(players, 'MARIA').map((p) => p.id), ['2']);
  igual(mismoNombre(players, 'agustin').id, '3');
  ok(sonParecidos('Pepo', 'Pepito'), 'Pepo y Pepito');
  ok(sonParecidos('Agus', 'Agustín'), 'Agus y Agustín');
  ok(!sonParecidos('Ana', 'Ema'), 'Ana y Ema no');
  igual(parecidos(players, 'Pepo').map((p) => p.id), ['1']);
  igual(sugerir(players, 'vie'), [], 'los fusionados no aparecen');
  const resolver = crearResolver(new Map(players.map((p) => [p.id, p])));
  igual(resolver('4'), '1');
});
