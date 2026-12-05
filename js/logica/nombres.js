// Nombres de jugadores: comparar sin mayúsculas ni tildes, sugerir y detectar parecidos. Módulo puro.
// Un jugador: { id, name, createdAt, mergedInto? }

export function normalizar(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Prolija un nombre para guardarlo: sin espacios de más y con mayúscula inicial en cada palabra. */
export function prolijo(s) {
  return String(s || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((w) => (w ? w[0].toLocaleUpperCase('es') + w.slice(1) : w))
    .join(' ');
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

const vigentes = (players) => players.filter((p) => !p.mergedInto);

/** Jugadores que coinciden con lo que se va escribiendo (empieza con, después contiene). */
export function sugerir(players, texto, max = 6) {
  const q = normalizar(texto);
  if (!q) return [];
  const empieza = [];
  const contiene = [];
  for (const p of vigentes(players)) {
    const n = normalizar(p.name);
    if (n.startsWith(q) || n.split(' ').some((w) => w.startsWith(q))) empieza.push(p);
    else if (n.includes(q)) contiene.push(p);
  }
  const orden = (x, y) => x.name.localeCompare(y.name, 'es');
  return [...empieza.sort(orden), ...contiene.sort(orden)].slice(0, max);
}

/** Jugador con exactamente el mismo nombre (sin mayúsculas ni tildes). */
export function mismoNombre(players, nombre) {
  const q = normalizar(nombre);
  return vigentes(players).find((p) => normalizar(p.name) === q) || null;
}

/** ¿Dos nombres son tan parecidos que conviene preguntar si son la misma persona? */
export function sonParecidos(a, b) {
  const x = normalizar(a);
  const y = normalizar(b);
  if (!x || !y || x === y) return false;
  const corto = Math.min(x.length, y.length);
  if (corto >= 3 && (x.startsWith(y) || y.startsWith(x))) return true;
  const largo = Math.max(x.length, y.length);
  const tolerancia = largo >= 5 ? 2 : 1;
  return levenshtein(x, y) <= tolerancia;
}

/** Jugadores parecidos a un nombre nuevo (sin contar el exacto). */
export function parecidos(players, nombre) {
  return vigentes(players).filter((p) => sonParecidos(p.name, nombre));
}

/** Pares de jugadores que podrían ser duplicados. */
export function posiblesDuplicados(players) {
  const v = vigentes(players);
  const pares = [];
  for (let i = 0; i < v.length; i++) {
    for (let j = i + 1; j < v.length; j++) {
      if (sonParecidos(v[i].name, v[j].name)) pares.push([v[i], v[j]]);
    }
  }
  return pares;
}

/** Sigue la cadena de fusiones: devuelve el id del jugador que quedó. */
export function crearResolver(playersById) {
  return (id) => {
    let actual = id;
    const vistos = new Set();
    while (actual && playersById.get(actual)?.mergedInto && !vistos.has(actual)) {
      vistos.add(actual);
      actual = playersById.get(actual).mergedInto;
    }
    return actual;
  };
}
