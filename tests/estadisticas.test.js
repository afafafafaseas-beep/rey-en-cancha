import { test, igual, ok, cerca } from './mini.js';
import { CONFIG_DEFECTO as CFG } from '../js/logica/config.js';
import { tablaJugadores, fmtPuntaje, mvp, elegibles, maximoAnotador, reyDelDia, capitanDelPeriodo, resumenMes, mesesParaArchivar, textoTarjetaDia, fichaJugador } from '../js/logica/estadisticas.js';

let n = 0;
// Partido del jugador `p` (equipo A) contra un rival único.
function partido(p, a, b, { voto = false, puntos = 0, fecha = '2025-12-06' } = {}) {
  n++;
  return {
    id: 'm' + n,
    fecha,
    estado: 'terminado',
    scoreA: a,
    scoreB: b,
    winner: a > b ? 'A' : 'B',
    rosterA: [p],
    rosterB: ['rival' + n],
    capitanA: p,
    capitanB: 'rival' + n,
    teamAId: 't' + p,
    teamBId: 'tr' + n,
    mvpForA: voto ? p : null,
    mvpForB: null,
    points: Array.from({ length: puntos }, () => ({ lado: 'A', autor: p })),
    rachaGanador: a > b ? 1 : 1,
    endedAt: n,
  };
}

function casoDePrueba() {
  return [
    // Lucas: 5 partidos, 4 victorias, +15, 3 votos, 3 puntos
    partido('Lucas', 18, 14, { voto: true, puntos: 3 }),
    partido('Lucas', 18, 15, { voto: true }),
    partido('Lucas', 18, 14, { voto: true }),
    partido('Lucas', 18, 12),
    partido('Lucas', 16, 18),
    // Pepito: 6 partidos, 4 victorias, +13, 2 votos, 12 puntos
    partido('Pepito', 18, 15, { voto: true, puntos: 6 }),
    partido('Pepito', 18, 14, { voto: true, puntos: 6 }),
    partido('Pepito', 18, 13),
    partido('Pepito', 18, 13),
    partido('Pepito', 16, 18),
    partido('Pepito', 16, 18),
    // Agus: 2 partidos, 2 victorias, +9, 1 voto, 4 puntos
    partido('Agus', 18, 14, { voto: true, puntos: 4 }),
    partido('Agus', 18, 13),
  ];
}

test('7. Caso de prueba del puntaje (Lucas 17,0 · Pepito 16,6 · Agus fuera)', () => {
  const filas = tablaJugadores(casoDePrueba());
  const f = (id) => filas.find((x) => x.id === id);
  igual({ ...f('Lucas'), puntaje: undefined }, { id: 'Lucas', partidos: 5, victorias: 4, diferencia: 15, votos: 3, puntos: 3, puntaje: undefined });
  igual({ ...f('Pepito'), puntaje: undefined }, { id: 'Pepito', partidos: 6, victorias: 4, diferencia: 13, votos: 2, puntos: 12, puntaje: undefined });
  igual({ ...f('Agus'), puntaje: undefined }, { id: 'Agus', partidos: 2, victorias: 2, diferencia: 9, votos: 1, puntos: 4, puntaje: undefined });
  cerca(f('Lucas').puntaje, 17);
  cerca(f('Pepito').puntaje, 16.6);
  igual(fmtPuntaje(f('Lucas').puntaje), '17,0');
  igual(fmtPuntaje(f('Pepito').puntaje), '16,6');
  igual(mvp(filas, CFG.minPartidosDia).id, 'Lucas');
  ok(!elegibles(filas, CFG.minPartidosDia).some((x) => x.id === 'Agus'), 'Agus no llega a 3 partidos');
  igual(maximoAnotador(filas).id, 'Pepito');
});

test('7. La diferencia es la del equipo del jugador (+4 si ganó 18-14, −1 si perdió 19-20)', () => {
  const m = { id: 'x', estado: 'terminado', scoreA: 19, scoreB: 20, winner: 'B', rosterA: ['a'], rosterB: ['b'], points: [] };
  const filas = tablaJugadores([m]);
  igual(filas.find((f) => f.id === 'a').diferencia, -1);
  igual(filas.find((f) => f.id === 'b').diferencia, 1);
});

test('Partidos anulados, cancelados y abandonos no cuentan para jugadores', () => {
  const base = partido('Z', 18, 10);
  const filas = tablaJugadores([{ ...base, anulado: true }, { ...base, id: 'c', estado: 'cancelado' }, { ...base, id: 'd', abandono: true }]);
  igual(filas.length, 0);
});

test('Rey del día, capitán y resumen del mes', () => {
  const ms = [
    { ...partido('A', 18, 10), rachaGanador: 3, endedAt: 1 },
    { ...partido('B', 18, 10), rachaGanador: 4, endedAt: 2 },
    { ...partido('C', 18, 10), rachaGanador: 4, endedAt: 3 },
  ];
  igual(reyDelDia(ms).capitan, 'B', 'con empate gana el que llegó primero');
  igual(reyDelDia(ms).racha, 4);
  const caps = [partido('A', 18, 10), partido('A', 18, 10), partido('B', 18, 10)];
  igual(capitanDelPeriodo(caps), { id: 'A', victorias: 2 });
  const r = resumenMes(casoDePrueba(), '2025-12', { ...CFG, minPartidosMes: 5 });
  igual(r.jugador.id, 'Lucas');
  igual(r.anotador.id, 'Pepito');
  igual(mesesParaArchivar([partido('A', 18, 10, { fecha: '2025-11-30' }), partido('A', 18, 10, { fecha: '2025-12-06' })], '2025-12', []), ['2025-11']);
  igual(mesesParaArchivar([partido('A', 18, 10, { fecha: '2025-11-30' })], '2025-12', ['2025-11']), []);
});

test('Fusionar jugadores suma su historial', () => {
  const ms = [partido('Pepo', 18, 10), partido('Pepito', 18, 12)];
  const resolver = (id) => (id === 'Pepo' ? 'Pepito' : id);
  const ficha = fichaJugador(ms, 'Pepo', resolver);
  igual(ficha.total.id, 'Pepito');
  igual(ficha.total.partidos, 2);
  igual(ficha.total.diferencia, 14);
});

test('Texto de la tarjeta del día', () => {
  const ms = casoDePrueba().map((m) => (m.capitanA === 'Pepito' ? { ...m, rachaGanador: 4 } : m));
  const txt = textoTarjetaDia({ fecha: '2025-12-06', matches: ms, cfg: CFG, nombre: (id) => id });
  igual(
    txt,
    [
      '🏐 Vóley sábado 6/12',
      'MVP del día: Lucas (17 pts · 3 votos MVP)',
      'Máximo anotador: Pepito (12 puntos)',
      'Rey del día: equipo de Pepito (4 seguidas)',
      'Partidos jugados: 13',
    ].join('\n'),
  );
});
