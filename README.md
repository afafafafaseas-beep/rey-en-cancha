# 🏐 Rey en Cancha

App para organizar el vóley recreativo desde el celular: cola de rey en cancha con tope de reinado, marcador punto a punto, votos MVP, estadísticas del día, ranking del mes y salón de la fama. Funciona sin internet y guarda todo en el celular.

---

## Publicarla gratis en GitHub Pages (sin terminal)

Hace falta una cuenta de GitHub (gratis, en github.com).

1. Entrá a **github.com** con tu cuenta.
2. Arriba a la derecha tocá **+** → **New repository**.
3. En **Repository name** poné `rey-en-cancha`. Dejalo en **Public**. Tocá **Create repository**.
4. En la pantalla que aparece, tocá el link **uploading an existing file**.
5. Abrí la carpeta `rey-en-cancha` en la compu y **arrastrá todo su contenido** (las carpetas `css`, `icons`, `js`, `tests`, `herramientas` y los archivos `index.html`, `manifest.webmanifest`, `sw.js`, `tests.html`, etc.) a la página de GitHub. Esperá a que termine de subir.
6. Abajo, tocá **Commit changes**.
7. Andá a **Settings** (arriba, en el repositorio) → **Pages** (menú de la izquierda).
8. En **Source** elegí **Deploy from a branch**. En **Branch** elegí **main** y la carpeta **/ (root)**. Tocá **Save**.
9. Esperá 1 o 2 minutos y recargá la página de Settings → Pages. Arriba va a aparecer el link, algo así como
   `https://TU-USUARIO.github.io/rey-en-cancha/`. Esa es la dirección de la app.

### Para subir una versión nueva

Repetí los pasos 4 a 6 arrastrando los archivos que cambiaron (GitHub reemplaza los viejos). En el celular, la próxima vez que abras la app con internet aparece una barra azul **"Hay una versión nueva · Actualizar"**.

---

## Instalarla en el celular

### Android (Chrome)

1. Abrí el link de la app en **Chrome**.
2. Tocá los **tres puntitos** de arriba a la derecha.
3. Tocá **Instalar app** (o **Agregar a la pantalla principal**) → **Instalar**.
4. Queda un ícono con la corona y la pelota. Abrila desde ahí.

### iPhone (Safari)

1. Abrí el link de la app en **Safari** (tiene que ser Safari).
2. Tocá el botón **Compartir** (el cuadrado con la flecha hacia arriba).
3. Bajá y tocá **Agregar a inicio** → **Agregar**.
4. Abrila desde el ícono nuevo de la pantalla de inicio.

Después de instalarla, abrila **una vez con internet** para que se guarde completa. Desde ahí funciona sin señal.

---

## Importante: tus datos

- Todo queda **solo en ese celular**. No hay cuentas ni nube.
- Si borrás la app, cambiás de celular o borrás los datos del navegador, **se pierde todo**.
- Por eso: **Configuración → Descargar respaldo** (o **Compartir respaldo** para mandártelo por WhatsApp o guardarlo en Drive). La app te lo recuerda al cerrar una jornada.
- Para pasar los datos a otro celular: **Configuración → Importar respaldo** en el celular nuevo.
- En iPhone, si no abrís la app por varias semanas, Safari puede borrar los datos. Hacé respaldo seguido.

---

## Probar sin ir a la cancha

En la pantalla de inicio (o en Configuración) tocá **Cargar día de prueba**: se crean 8 equipos inventados con algunos partidos jugados. Se borra desde **Configuración → Borrar día de prueba**.

Las pruebas automáticas de las reglas se ven en **Configuración → Ver pruebas automáticas**.

---

## Para quien programe

- HTML, CSS y JavaScript sin framework ni compilación. Módulos ES.
- `js/logica/`: reglas puras (sin DOM): `partido.js`, `cola.js`, `planteles.js`, `nombres.js`, `estadisticas.js`, `tiempos.js`, `respaldo.js`, `historial.js`.
- `js/db.js`: capa mínima sobre IndexedDB. `js/datos.js`: estado en memoria + guardado. `js/acciones.js`: acciones que usan la lógica y guardan.
- `js/pantallas/`: una pantalla por archivo.
- Tests: `node tests/correr.mjs` (o abrir `tests.html`).
- Servidor local: `node herramientas/servidor.mjs` → http://localhost:5173
- Íconos: `node herramientas/iconos.mjs`. Lista offline: `node herramientas/revisar-sw.mjs`.
- Al publicar una versión nueva, cambiar `CACHE` en `sw.js` y `VERSION_APP` en `js/version.js`.
