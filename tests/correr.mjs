// Corre todos los tests en Node:  node tests/correr.mjs
import { correr } from './todos.js';

const r = await correr();
for (const x of r) console.log(`${x.ok ? '✔' : '✘'} ${x.nombre}${x.ok ? '' : '\n    ' + x.error}`);
const mal = r.filter((x) => !x.ok).length;
console.log(`\n${r.length - mal} de ${r.length} pruebas bien${mal ? `, ${mal} mal` : ''}`);
process.exit(mal ? 1 : 0);
