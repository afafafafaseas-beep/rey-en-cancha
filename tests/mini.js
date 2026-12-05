// Mini probador que funciona igual en Node (node tests/correr.mjs) y en el navegador (tests.html).

const casos = [];

export function test(nombre, fn) {
  casos.push({ nombre, fn });
}

const fmt = (x) => {
  try {
    return JSON.stringify(x);
  } catch {
    return String(x);
  }
};

export function iguales(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (a instanceof Map && b instanceof Map) {
    if (a.size !== b.size) return false;
    for (const [k, v] of a) if (!b.has(k) || !iguales(v, b.get(k))) return false;
    return true;
  }
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && iguales(a[k], b[k]));
}

export function igual(real, esperado, msg = '') {
  if (!iguales(real, esperado)) throw new Error(`${msg ? msg + ': ' : ''}esperaba ${fmt(esperado)} y dio ${fmt(real)}`);
}

export function ok(v, msg = 'esperaba verdadero') {
  if (!v) throw new Error(msg);
}

export function lanza(fn, msg = 'esperaba un error') {
  try {
    fn();
  } catch {
    return;
  }
  throw new Error(msg);
}

export function cerca(real, esperado, tol = 1e-9, msg = '') {
  if (Math.abs(real - esperado) > tol) throw new Error(`${msg ? msg + ': ' : ''}esperaba ${esperado} y dio ${real}`);
}

export async function correr() {
  const resultados = [];
  for (const c of casos) {
    try {
      await c.fn();
      resultados.push({ nombre: c.nombre, ok: true });
    } catch (e) {
      resultados.push({ nombre: c.nombre, ok: false, error: e.message });
    }
  }
  return resultados;
}
