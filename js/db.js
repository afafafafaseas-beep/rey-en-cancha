// Capa mínima sobre IndexedDB.

const NOMBRE = 'rey-en-cancha';
const VERSION_DB = 1;

export const STORES = {
  players: 'id',
  jornadas: 'id',
  teams: 'id',
  matches: 'id',
  hallOfFame: 'mes',
  kv: 'k', // configuración y estado de la app (modo árbitro, etc.)
};

let dbp = null;

export function abrir() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(NOMBRE, VERSION_DB);
      r.onupgradeneeded = () => {
        const db = r.result;
        for (const [s, k] of Object.entries(STORES)) {
          if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: k });
        }
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('La base está bloqueada por otra pestaña. Cerrala y recargá.'));
    });
  }
  return dbp;
}

const pedido = (r) =>
  new Promise((res, rej) => {
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });

const fin = (tx) =>
  new Promise((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error || new Error('Se canceló la escritura'));
  });

export async function todos(store) {
  const db = await abrir();
  return pedido(db.transaction(store).objectStore(store).getAll());
}

/** Escribe todo junto (o nada): ops = [{ store, put: obj } | { store, del: clave }] */
export async function escribir(ops) {
  if (!ops.length) return;
  const db = await abrir();
  const tx = db.transaction([...new Set(ops.map((o) => o.store))], 'readwrite');
  for (const o of ops) {
    const st = tx.objectStore(o.store);
    if (o.del !== undefined) st.delete(o.del);
    else st.put(o.put);
  }
  return fin(tx);
}

/** Borra todo y carga los datos de un respaldo, en una sola transacción. */
export async function reemplazarTodo(colecciones, kvs) {
  const db = await abrir();
  const tx = db.transaction(Object.keys(STORES), 'readwrite');
  for (const s of Object.keys(STORES)) tx.objectStore(s).clear();
  for (const [s, lista] of Object.entries(colecciones)) for (const x of lista) tx.objectStore(s).put(x);
  for (const kv of kvs) tx.objectStore('kv').put(kv);
  return fin(tx);
}
