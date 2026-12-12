// Arma los muebles (trasero, cama, derecho y la caja del inodoro) a partir de la configuración y valida interferencias.
import { crearContexto } from './contexto.js';
import { trasero } from './trasero.js';
import { cama } from './cama.js';
import { derecho } from './derecho.js';
import { inodoro } from './inodoro.js';
import { calcularUniones } from './uniones.js';
import { planoFondo } from './fondoInclinado.js';
import { marcarAMedida } from './aMedida.js';

const solapa = (a, b) => {
  const tol = 0.5;
  return (
    a.x + a.sx > b.x + tol &&
    b.x + b.sx > a.x + tol &&
    a.y + a.sy > b.y + tol &&
    b.y + b.sy > a.y + tol &&
    a.z + a.sz > b.z + tol &&
    b.z + b.sz > a.z + tol
  );
};

export const GRUPOS = ['Mueble trasero', 'Cama', 'Mueble derecho', 'Caja del inodoro'];

export function construir(cfg) {
  const ctx = crearContexto(cfg);
  const { van } = cfg;
  const [GT, GC, GD, GI] = GRUPOS;

  trasero(ctx, GT);
  cama(ctx, GC);
  derecho(ctx, GD);
  inodoro(ctx, GI);

  // Pasarruedas como obstáculos
  const arcos = [
    { nombre: 'Pasarruedas izquierdo', x: 0, y: 0, z: van.archInicio, sx: van.archIntrusion, sy: van.archAltoIzq ?? van.archAlto, sz: van.archLargo },
    {
      nombre: 'Pasarruedas derecho',
      x: van.ancho - van.archIntrusion,
      y: 0,
      z: van.archInicio,
      sx: van.archIntrusion,
      sy: van.archAlto,
      sz: van.archLargo,
    },
  ];

  const avisos = [...ctx.avisos];
  const partes = ctx.partes;
  marcarAMedida(partes); // lo que se corta al final, contra lo armado

  // Límites de la van. Con el fondo inclinado el mueble trasero entra en el hueco que deja la separación metálica detrás del mamparo
  const holguraFondo = cfg.trasero.fondoInclinado ? Math.max(0, planoFondo(cfg).gananciaPiso) + 1 : 0;
  for (const p of partes) {
    const zTope = van.largo + (p.grupo === 'Mueble trasero' ? holguraFondo : 0);
    if (p.x < -0.5 || p.y < -0.5 || p.z < -0.5 || p.x + p.sx > van.ancho + 0.5 || p.y + p.sy > van.alto + 0.5 || p.z + p.sz > zTope + 0.5) {
      avisos.push(`${p.id} (${p.nombre}) se sale del interior de la van.`);
    }
  }
  // Con la cama extendida las varillas salen hacia el pasillo: controlar que no choquen
  for (const p of partes) {
    if (!p.ext) continue;
    const abierta = { ...p, x: p.x + cfg.cama.extension };
    for (const o of partes) {
      if (o.grupo !== p.grupo && solapa(abierta, o)) {
        avisos.push(`Con la cama extendida, ${p.id} (${p.nombre}) choca con ${o.id} (${o.nombre}).`);
      }
    }
    if (abierta.x + abierta.sx > van.ancho + 0.5) avisos.push(`Con la cama extendida, ${p.id} (${p.nombre}) se sale de la van.`);
  }
  // Interferencias entre muebles y con pasarruedas
  const visto = new Set();
  for (let i = 0; i < partes.length; i++) {
    for (let j = i + 1; j < partes.length; j++) {
      const a = partes[i];
      const b = partes[j];
      if (a.grupo !== b.grupo && solapa(a, b)) {
        const k = `${a.grupo}|${b.grupo}`;
        if (!visto.has(k)) {
          visto.add(k);
          avisos.push(`Interferencia entre ${a.grupo} y ${b.grupo}: ${a.id} (${a.nombre}) choca con ${b.id} (${b.nombre}).`);
        }
      }
    }
    for (const arco of arcos) {
      if (solapa(partes[i], arco)) {
        avisos.push(`${partes[i].id} (${partes[i].nombre}) choca con el ${arco.nombre.toLowerCase()}.`);
      }
    }
  }

  // Cómo se une cada pieza con sus vecinas: cola, tornillos y dónde va cada uno
  const un = calcularUniones({ partes });

  return {
    partes,
    juntas: un.juntas,
    juntasPorPieza: un.porPieza,
    tornillos: un.tornillos,
    sinUnion: un.sinUnion,
    decos: ctx.decos,
    layout: ctx.layout,
    uniones: ctx.uniones,
    herrajes: ctx.herrajes,
    botones: ctx.botones,
    equipos: ctx.equipos,
    anclajes: ctx.anclajes,
    arcos,
    avisos,
    grupos: GRUPOS,
  };
}
