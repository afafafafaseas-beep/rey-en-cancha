// Revisa que sw.js guarde para offline todos los archivos de la app:  node herramientas/revisar-sw.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const sw = readFileSync(join(RAIZ, 'sw.js'), 'utf8');
const lista = [...sw.matchAll(/'([^']+)'/g)].map((m) => m[1]);

function archivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : [relative(RAIZ, p).replaceAll('\\', '/')];
  });
}
const necesarios = [...archivos(join(RAIZ, 'js')), ...archivos(join(RAIZ, 'icons')), 'css/app.css', 'index.html', 'manifest.webmanifest'];
const faltan = necesarios.filter((f) => !lista.includes(f));
const sobran = lista.filter((f) => f !== './' && f.includes('.') && !necesarios.includes(f) && !f.startsWith('rey-en-cancha'));
if (faltan.length || sobran.length) {
  console.log('Faltan en sw.js:', faltan, '\nSobran en sw.js:', sobran);
  process.exit(1);
}
console.log(`sw.js OK: ${necesarios.length} archivos`);
