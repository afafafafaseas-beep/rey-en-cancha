// Piezas que usan varias pantallas: campo de jugador con autocompletado, elegir jugador, votos MVP, modo árbitro.

import { h, boton, dialogo, pedirPin, aviso, avisar, repintar } from '../ui.js';
import { S, jugadoresVigentes, nombre, jornadaAbierta, equiposDe, capitanDe } from '../datos.js';
import { sugerir, mismoNombre, parecidos, prolijo } from '../logica/nombres.js';
import { crearJugador, guardarMeta, altaJugador } from '../acciones.js';
import { chequearAlta, puedeSerSuplente } from '../logica/planteles.js';
import { activos as cantActivos } from '../logica/cola.js';

/** Convierte un nombre escrito en un jugador: usa el existente, pregunta si es parecido o lo crea. */
export async function resolverNombre(texto) {
  const lista = jugadoresVigentes();
  const exacto = mismoNombre(lista, texto);
  if (exacto) return exacto.id;
  const par = parecidos(lista, texto);
  const nuevo = prolijo(texto);
  if (par.length) {
    const v = await dialogo({
      titulo: `¿"${nuevo}" ya está cargado?`,
      texto: 'Hay nombres muy parecidos. Si es la misma persona, elegila así no queda repetida.',
      botones: [
        ...par.slice(0, 5).map((p) => ({ texto: `Sí, es ${p.name}`, valor: p.id, clase: 'pri' })),
        { texto: `No, es otra persona: crear "${nuevo}"`, valor: '__nuevo', clase: 'sec' },
        { texto: 'Cancelar', valor: null, clase: 'sec' },
      ],
    });
    if (v === null) return null;
    if (v !== '__nuevo') return v;
  }
  return (await crearJugador(texto)).id;
}

/** Campo para escribir un jugador con sugerencias. onElegir(playerId) se llama con el jugador ya resuelto. */
export function campoJugador({ etiqueta, placeholder = 'Nombre', textoBoton = 'Agregar', onElegir, excluir = () => false, soloExistentes = false }) {
  const input = h('input', {
    class: 'campo',
    type: 'text',
    placeholder,
    autocomplete: 'off',
    autocapitalize: 'words',
    spellcheck: false,
    enterkeyhint: 'done',
    'aria-label': etiqueta || placeholder,
  });
  const sug = h('div', { class: 'sugerencias' });
  const limpiar = () => {
    input.value = '';
    sug.replaceChildren();
  };
  const elegir = async (id) => {
    limpiar();
    await onElegir(id);
  };
  const pintarSug = () => {
    const lista = sugerir(jugadoresVigentes(), input.value, 8).filter((p) => !excluir(p.id));
    sug.replaceChildren(...lista.map((p) => boton(p.name, () => elegir(p.id), 'sec chato')));
  };
  input.addEventListener('input', pintarSug);
  const enviar = async (e) => {
    e.preventDefault();
    const texto = input.value.trim();
    if (!texto) return;
    if (soloExistentes) {
      const ex = mismoNombre(jugadoresVigentes(), texto);
      if (ex) await elegir(ex.id);
      else aviso('Elegí un jugador de la lista');
      return;
    }
    const id = await resolverNombre(texto);
    if (id) await elegir(id);
  };
  return h(
    'form',
    { class: 'campo-jugador', onsubmit: enviar },
    etiqueta && h('label', { class: 'etiqueta' }, etiqueta),
    h('div', { class: 'fila' }, input, h('button', { type: 'submit', class: 'btn pri' }, textoBoton)),
    sug,
  );
}

/** Diálogo para elegir un jugador de una lista (o saltear). Devuelve id, null (saltear) o undefined. */
export function elegirJugador({ titulo, texto, ids, textoSaltear = 'Saltear' }) {
  const orden = [...ids].sort((a, b) => nombre(a).localeCompare(nombre(b), 'es'));
  return dialogo({
    titulo,
    texto,
    contenido: (cerrar) =>
      h(
        'div',
        null,
        h('div', { class: 'grilla-botones' }, orden.map((id) => boton(nombre(id), () => cerrar(id), 'sec'))),
        textoSaltear && boton(textoSaltear, () => cerrar(null), 'sec ancho'),
      ),
  });
}

/** Votos de MVP: primero el capitán de A elige al mejor de B, después el capitán de B al mejor de A. */
export async function pedirVotos(m) {
  const mvpForB = await elegirJugador({
    titulo: `Voto de ${nombre(m.capitanA)}`,
    texto: `Capitán del equipo de ${nombre(m.capitanA)}: ¿quién fue el mejor del equipo de ${nombre(m.capitanB)}?`,
    ids: m.rosterB,
  });
  const mvpForA = await elegirJugador({
    titulo: `Voto de ${nombre(m.capitanB)}`,
    texto: `Capitán del equipo de ${nombre(m.capitanB)}: ¿quién fue el mejor del equipo de ${nombre(m.capitanA)}?`,
    ids: m.rosterA,
  });
  return { mvpForA: mvpForA || null, mvpForB: mvpForB || null };
}

/** Texto para mostrar después de terminar un partido. */
export function textoResultado({ match, resultado, estado }) {
  const lineas = [];
  const ganadorId = resultado.ganador;
  const racha = resultado.rachaGanador;
  if (resultado.tope) {
    lineas.push(`El equipo de ${capitanDe(ganadorId)} llegó al tope de ${racha} seguidas: salen los dos.`);
  } else if (resultado.eraRey) {
    lineas.push(`Sigue el rey: ${racha} seguidas.`);
  } else {
    lineas.push(`El equipo de ${capitanDe(ganadorId)} queda como rey.`);
  }
  if (estado.enCancha.length === 2) {
    const entran = resultado.tope || !estado.rey ? estado.enCancha : estado.enCancha.filter((x) => x !== estado.rey);
    lineas.push(
      entran.length === 2
        ? `Entran el equipo de ${capitanDe(entran[0])} y el de ${capitanDe(entran[1])}.`
        : `Entra el equipo de ${capitanDe(entran[0])}.`,
    );
  }
  return { titulo: `Ganó el equipo de ${capitanDe(ganadorId)} ${Math.max(match.scoreA, match.scoreB)} a ${Math.min(match.scoreA, match.scoreB)}`, lineas };
}

// ---------- Modo árbitro ----------

/** Pide el PIN. Si está bien, apaga el modo árbitro. */
export async function desbloquear(motivo = null) {
  const pin = await pedirPin('Poné el PIN', motivo);
  if (pin == null) return false;
  if (pin !== S.cfg.pin) {
    aviso('PIN incorrecto', 'error');
    return false;
  }
  if (S.meta.arbitro) {
    await guardarMeta({ arbitro: false });
    aviso('Modo árbitro apagado');
  }
  return true;
}

/** Para acciones bloqueadas: en modo árbitro pide el PIN. */
export async function permitido() {
  if (!S.meta.arbitro) return true;
  return desbloquear('Esta acción está bloqueada en modo árbitro.');
}

export function bandaArbitro() {
  if (!S.meta.arbitro) return null;
  return h(
    'div',
    { class: 'banda-arbitro' },
    h('span', null, '🔒 Modo árbitro'),
    boton('Salir (PIN)', async () => {
      if (await desbloquear()) repintar();
    }),
  );
}

// ---------- Sumar jugador a un equipo (con chequeo de titulares y suplentes) ----------

export async function sumarAEquipo(teamId, playerId) {
  const j = jornadaAbierta();
  const n = cantActivos(j.estado);
  const r = chequearAlta({ teams: equiposDe(j.id), teamId, playerId, nActivos: n, cfg: S.cfg });
  if (r.tipo === 'yaEsta') {
    aviso(`${nombre(playerId)} ya está en este equipo`);
    return false;
  }
  if (r.tipo === 'lleno') {
    await avisar('Equipo completo', `El equipo ya tiene ${S.cfg.maxJugadores} jugadores, que es el máximo.`);
    return false;
  }
  if (r.tipo === 'ok') {
    await altaJugador(teamId, playerId, 'titular');
    aviso(`${nombre(playerId)} sumado`);
    return true;
  }
  const otro = `el equipo de ${capitanDe(r.otro.id)}`;
  const botones = [];
  if (r.opciones.includes('mover')) botones.push({ texto: `Moverlo a este equipo (deja ${otro})`, valor: 'mover', clase: 'pri' });
  if (r.opciones.includes('suplente')) botones.push({ texto: 'Anotarlo como suplente acá', valor: 'suplente', clase: 'sec' });
  botones.push({ texto: 'Dejarlo donde estaba', valor: 'dejar', clase: 'sec' });
  const textos = [`${nombre(playerId)} ya es titular en ${otro}${r.esCapitan ? ', y es el capitán' : ''}.`];
  if (!puedeSerSuplente(n, S.cfg)) textos.push(`Con más de ${S.cfg.suplentesHasta} equipos activos no se puede ser suplente en otro equipo.`);
  if (r.esCapitan) textos.push('Para moverlo, primero cambiá el capitán de su equipo.');
  const v = await dialogo({ titulo: 'Jugador repetido', texto: textos, botones });
  if (!v || v === 'dejar') return false;
  await altaJugador(teamId, playerId, v);
  aviso(v === 'mover' ? `${nombre(playerId)} pasó a este equipo` : `${nombre(playerId)} anotado como suplente`);
  return true;
}
