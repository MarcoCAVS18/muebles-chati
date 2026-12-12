// Tutorial de armado por mueble. Todo sale del modelo (piezas, huecos, correderas, cables), así que si cambia una
// medida el tutorial cambia con ella. Lo que el modelo no decide (qué aparato real se compra) queda marcado como
// "esperar", y lo que el modelo deja sin resolver queda marcado como "ojo".
import { GRUPOS } from './construir.js';
import { resumenFijaciones } from './fijaciones.js';
import { describirUnion } from './uniones.js';
import { medidasDe } from './medidas.js';

const r0 = (n) => Math.round(n);
const fmt = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
let cfgDelTutorial = null; // la configuración con la que se arma el tutorial (para saber el espesor de cada placa)
const dimsDe = (p) => medidasDe(p, cfgDelTutorial);

const solapa = (a, b) =>
  a.x + a.sx > b.x + 0.5 && b.x + b.sx > a.x + 0.5 && a.y + a.sy > b.y + 0.5 && b.y + b.sy > a.y + 0.5 && a.z + a.sz > b.z + 0.5 && b.z + b.sz > a.z + 0.5;

// ---------- Corte: en qué hoja o barra sale cada pieza ----------
function indiceCortes(plan, cfg) {
  const m = new Map();
  for (const [mat, res] of Object.entries(plan.planPlacas)) {
    const nom = cfg.materiales[mat].nombre.replace('Contrachapado ', '');
    for (const h of res.hojas) for (const t of h.tiras) for (const it of t.items) m.set(it.id, `${nom}, hoja ${h.numero}`);
  }
  for (const [mat, res] of Object.entries(plan.planListones)) {
    const nom = cfg.listones[mat].nombre;
    res.barras.forEach((b, i) => b.items.forEach((it) => m.set(it.id, `${nom}, barra ${i + 1}`)));
  }
  return m;
}

// Filas de piezas para mostrar en un paso: id, nombre, medida y de qué hoja sale
function filas(partes, cortes) {
  return partes.map((p) => {
    const d = dimsDe(p);
    const bruto = p.aMedida && (p.aMedida.margen[0] || p.aMedida.margen[1]) ? ` (en bruto ${fmt(d[0] + p.aMedida.margen[0])} x ${fmt(d[1] + p.aMedida.margen[1])})` : '';
    const medida = (p.tipo === 'liston' ? `${fmt(d[0])} mm de largo` : `${fmt(d[0])} x ${fmt(d[1])} x ${fmt(d[2])}`) + bruto;
    return { id: p.id, nombre: p.nombre, medida, corte: cortes.get(p.id) || '' };
  });
}

// Tabla de hojas y barras de un mueble: qué piezas de ESTE mueble salen de cada una
function tablaCortes(grupo, prefijo, plan, cfg) {
  const out = [];
  for (const [mat, res] of Object.entries(plan.planPlacas)) {
    const nom = cfg.materiales[mat].nombre;
    for (const h of res.hojas) {
      const ids = [];
      let otras = 0;
      for (const t of h.tiras) for (const it of t.items) (it.id.startsWith(prefijo) ? ids.push(it.aMedida ? `${it.id} (a medida, después)` : it.id) : otras++);
      if (ids.length) out.push([`${nom}, hoja ${h.numero}`, ids.join(', '), otras ? `${otras} de otros muebles` : '']);
    }
  }
  for (const [mat, res] of Object.entries(plan.planListones)) {
    const nom = cfg.listones[mat].nombre;
    res.barras.forEach((b, i) => {
      const its = b.items.filter((it) => it.id.startsWith(prefijo));
      if (its.length) out.push([`${nom}, barra ${i + 1}`, its.map((it) => `${it.id} (${fmt(it.largo)} mm)`).join(', '), b.items.length > its.length ? `${b.items.length - its.length} de otros muebles` : '']);
    });
  }
  return { titulo: 'De qué hoja o barra sale cada pieza', cabecera: ['Hoja o barra', 'Piezas de este mueble', 'Aparte'], filas: out };
}

// ---------- Cables y mangueras que cruzan una placa: agujeros y muescas ----------
const EJES = {
  // k: eje en el que la placa es fina; u y v: los dos ejes que quedan; etiquetas de los bordes y de las distancias
  1: { u: 0, v: 2, eu: ['lado izquierdo', 'lado derecho'], ev: ['frente', 'fondo (atrás)'], nu: 'del lado izquierdo', nv: 'del frente' },
  0: { u: 2, v: 1, eu: ['frente', 'fondo (atrás)'], ev: ['abajo', 'arriba'], nu: 'del frente', nv: 'de abajo' },
  2: { u: 0, v: 1, eu: ['izquierda', 'derecha'], ev: ['abajo', 'arriba'], nu: 'del lado izquierdo', nv: 'de abajo' },
};

export function agujerosDe(data, e3) {
  const placas = data.partes.filter((p) => p.tipo === 'placa');
  const mapa = new Map();
  for (const c of [...e3.cables, ...e3.mangueras]) {
    const pts = c.puntos;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const ejes = [0, 1, 2].filter((k) => Math.abs(a[k] - b[k]) > 0.5);
      if (ejes.length !== 1) continue;
      const k = ejes[0];
      const lo = Math.min(a[k], b[k]);
      const hi = Math.max(a[k], b[k]);
      for (const p of placas) {
        const o = [p.x, p.y, p.z];
        const s = [p.sx, p.sy, p.sz];
        let punto = a;
        if (p.inclinada) {
          // Placa girada (el fondo inclinado): la cruza un cable que va a lo largo de z. A la altura del cable la placa está en
          // otro z, y la distancia al borde de abajo se mide sobre la pendiente
          if (k !== 2) continue;
          const inc = p.inclinada;
          const cos = Math.cos(inc.ang);
          const zAtras = inc.z - Math.tan(inc.ang) * (a[1] - inc.y);
          const zFrente = zAtras - p.sz / cos;
          if (!(lo < zFrente - 0.5 && hi > zAtras + 0.5)) continue;
          const v = (a[1] - inc.y) / cos;
          if (a[0] < p.x + 3 || a[0] > p.x + p.sx - 3 || v < 3 || v > p.sy - 3) continue;
          punto = [a[0], p.y + v, a[2]];
        } else {
          if (s[k] > 16) continue;
          if (!(lo < o[k] - 0.5 && hi > o[k] + s[k] + 0.5)) continue;
          if ([0, 1, 2].filter((j) => j !== k).some((j) => a[j] < o[j] + 3 || a[j] > o[j] + s[j] - 3)) continue;
        }
        if (!mapa.has(p.id)) mapa.set(p.id, { p, k, hits: [] });
        mapa.get(p.id).hits.push({ nombre: c.nombre, punto });
      }
    }
  }
  const out = [];
  for (const { p, k, hits } of mapa.values()) {
    const ej = EJES[k];
    const o = [p.x, p.y, p.z];
    const s = [p.sx, p.sy, p.sz];
    const W = s[ej.u];
    const H = s[ej.v];
    const grupos = [];
    for (const h of hits) {
      const u = h.punto[ej.u] - o[ej.u];
      const v = h.punto[ej.v] - o[ej.v];
      const g = grupos.find((q) => Math.hypot((q.u0 + q.u1) / 2 - u, (q.v0 + q.v1) / 2 - v) < 45);
      if (g) {
        g.u0 = Math.min(g.u0, u);
        g.u1 = Math.max(g.u1, u);
        g.v0 = Math.min(g.v0, v);
        g.v1 = Math.max(g.v1, v);
        if (!g.pasan.includes(h.nombre)) g.pasan.push(h.nombre);
      } else {
        grupos.push({ u0: u, u1: u, v0: v, v1: v, pasan: [h.nombre] });
      }
    }
    for (const g of grupos) {
      const cu = (g.u0 + g.u1) / 2;
      const cv = (g.v0 + g.v1) / 2;
      const cerca = [];
      if (g.u0 < 16) cerca.push(ej.eu[0]);
      if (W - g.u1 < 16) cerca.push(ej.eu[1]);
      if (g.v0 < 16) cerca.push(ej.ev[0]);
      if (H - g.v1 < 16) cerca.push(ej.ev[1]);
      const ancho = g.u1 - g.u0;
      const alto = g.v1 - g.v0;
      let que;
      if (cerca.length) {
        const largoMuesca = r0(Math.max(30, Math.max(ancho, alto) + 25));
        que = `Muesca de ${largoMuesca} mm sobre el borde (${cerca.join(' y ')}): ${g.pasan.length > 1 ? 'pasan varios cables juntos' : 'el cable'} a menos de 16 mm del borde y un agujero de 20 mm no entra`;
      } else if (g.pasan.length > 2 || ancho > 30 || alto > 30) {
        que = `Ventana de ${r0(Math.max(40, ancho + 25))} x ${r0(Math.max(30, alto + 25))} mm con las esquinas redondeadas (pasan ${g.pasan.length} juntos)`;
      } else {
        que = 'Agujero de 20 mm con pasacables de goma';
      }
      out.push({
        grupo: p.grupo,
        pieza: p.id,
        nombre: p.nombre,
        donde: `a ${r0(cu)} mm ${ej.nu} y a ${r0(cv)} mm ${ej.nv}`,
        que,
        pasan: g.pasan,
      });
    }
  }
  return out;
}

// ---------- Calados de aparatos que atraviesan una placa ----------
const CALADOS = ['nevera', 'fregadero'];
const EN_TABLERO = ['panelSwitches', 'enchufe1', 'enchufe2'];

export function caladosDe(data, e3) {
  const eqs = [...data.equipos, ...e3.equipos];
  const placas = data.partes.filter((p) => p.tipo === 'placa');
  const out = [];
  const rect = (p, e) => {
    const k = [p.sx, p.sy, p.sz].findIndex((v) => v <= 16);
    const ej = EJES[k];
    const o = [p.x, p.y, p.z];
    const q = [e.x, e.y, e.z];
    const a = [p.sx, p.sy, p.sz];
    const b = [e.sx, e.sy, e.sz];
    const u0 = Math.max(o[ej.u], q[ej.u]) - o[ej.u];
    const u1 = Math.min(o[ej.u] + a[ej.u], q[ej.u] + b[ej.u]) - o[ej.u];
    const v0 = Math.max(o[ej.v], q[ej.v]) - o[ej.v];
    const v1 = Math.min(o[ej.v] + a[ej.v], q[ej.v] + b[ej.v]) - o[ej.v];
    return { u0, u1, v0, v1, ej };
  };
  for (const e of eqs.filter((q) => CALADOS.includes(q.id))) {
    for (const p of placas.filter((pl) => solapa(e, pl))) {
      const r = rect(p, e);
      // Si la pieza ya trae el calado dibujado (con su luz), la medida sale de ahí
      const h = (p.huecos || []).find((q) => q.aparato === e.id);
      out.push({
        grupo: p.grupo,
        aparato: e.nombre,
        pieza: p.id,
        nombre: p.nombre,
        medida: h ? `${r0(h.a1 - h.a0)} x ${r0(h.b1 - h.b0)} mm` : `${r0(r.u1 - r.u0)} x ${r0(r.v1 - r.v0)} mm`,
        donde: h
          ? `desde ${r0(h.a0)} mm del lado izquierdo y ${r0(h.b0)} mm del frente (incluye ${r0(h.luz)} mm de luz por lado)`
          : `desde ${r0(r.u0)} mm ${r.ej.nu} y ${r0(r.v0)} mm ${r.ej.nv}`,
      });
    }
  }
  // Plancha del frente eléctrico: el panel de interruptores y los enchufes se meten por detrás, el cuerpo atraviesa la plancha
  const tab = placas.find((p) => /^Frente fijo del eléctrico/.test(p.nombre));
  if (tab) {
    for (const e of eqs.filter((q) => EN_TABLERO.includes(q.id))) {
      out.push({
        grupo: tab.grupo,
        aparato: e.nombre,
        pieza: tab.id,
        nombre: tab.nombre,
        medida: `${r0(e.sx)} x ${r0(e.sy)} mm`,
        donde: `desde ${r0(e.x - tab.x)} mm del lado izquierdo y ${r0(e.y - tab.y)} mm de abajo`,
        estimado: true,
      });
    }
  }
  return out;
}

// ---------- Cajones: medidas de la caja, correderas y frente ----------
const FRENTE_ESPECIAL = {};

export function cajonesDe(data, grupo) {
  const del = (re) => data.partes.filter((p) => p.grupo === grupo && re.test(p.nombre));
  const lat = del(/ - lateral$/);
  const nombres = [...new Set(lat.map((p) => p.nombre.replace(/ - lateral$/, '')))];
  return nombres.map((nombre) => {
    const l = lat.filter((p) => p.nombre === `${nombre} - lateral`);
    const a = l[0];
    const ejeAncho = a.sx <= 16 ? 'x' : 'z';
    const largo = ejeAncho === 'x' ? a.sz : a.sx;
    const lo = Math.min(...l.map((p) => p[ejeAncho]));
    const hi = Math.max(...l.map((p) => p[ejeAncho] + (ejeAncho === 'x' ? p.sx : p.sz)));
    const frenteNombre = FRENTE_ESPECIAL[nombre] || `Frente ${nombre.toLowerCase()}`;
    const frente = data.partes.find((p) => p.grupo === grupo && p.nombre === frenteNombre);
    const delantera = data.partes.find((p) => p.grupo === grupo && p.nombre === `${nombre} - delantera`);
    const piso = data.partes.find((p) => p.grupo === grupo && p.nombre.startsWith(`${nombre} - piso`));
    const trasera = data.partes.find((p) => p.grupo === grupo && p.nombre === `${nombre} - trasera`);
    const herr = data.herrajes.find((h) => h.grupo === grupo && h.nota === nombre);
    const carga = !!herr && /carga/.test(herr.nombre);
    const piezas = [...l, trasera, piso, delantera, frente].filter(Boolean);
    return {
      nombre,
      laterales: l,
      piezas,
      ancho: hi - lo,
      alto: a.sy,
      largo,
      corredera: Math.floor(largo / 50) * 50,
      herraje: herr ? herr.nombre : '',
      yCentro: a.y + a.sy / 2,
      yBase: a.y,
      hueco: hi - lo + 26,
      carga,
      frente,
    };
  });
}

function rangoMm(vals) {
  const a = r0(Math.min(...vals));
  const b = r0(Math.max(...vals));
  return a === b ? `${a} mm` : `${a} a ${b} mm`;
}

function tablaCajones(cajones, extra = () => '') {
  return {
    titulo: 'Cada cajón',
    cabecera: ['Cajón', 'Caja (ancho x alto x largo)', 'Corredera', 'Altura de la corredera', 'Hueco libre', 'Frente'],
    filas: cajones.map((c) => [
      c.nombre + extra(c),
      `${r0(c.ancho)} x ${r0(c.alto)} x ${r0(c.largo)} mm`,
      `${c.corredera} mm${c.carga ? ' de carga' : ' telescópica'}`,
      `centro del lateral: ${r0(c.yCentro)} mm del piso de la van (${r0(c.alto / 2)} mm sobre la base de la caja)`,
      `${r0(c.hueco)} mm`,
      c.frente ? `${c.frente.id}: ${fmt(dimsDe(c.frente)[0])} x ${fmt(dimsDe(c.frente)[1])}` : '',
    ]),
  };
}

// ---------- Botones push: dónde va cada uno ----------
function tablaBotones(data, grupo) {
  const lista = data.botones.filter((b) => b.grupo === grupo);
  return {
    titulo: 'Botones push (el centro de cada uno, sobre la cara del frente)',
    cabecera: ['Frente', 'Pieza', 'Posición'],
    filas: lista.map((b) => {
      const p = data.partes.find((q) => q.grupo === grupo && q.nombre === b.nombre);
      if (!p) return [b.nombre, '', ''];
      const normalX = p.sx <= 16;
      const u = normalX ? b.cz - p.z : b.cx - p.x;
      const v = b.cy - p.y;
      return [b.nombre, p.id, `a ${r0(u)} mm ${normalX ? 'del borde de atrás' : 'del borde izquierdo'} y a ${r0(v)} mm del borde de abajo`];
    }),
  };
}

// ---------- Lista de compras de un mueble ----------
function listaDe(data, grupo) {
  const fij = resumenFijaciones(data.uniones, data.anclajes, data.juntas);
  const mapa = new Map();
  for (const u of fij.porGrupo[grupo] || []) if (u.herrajeNombre) mapa.set(u.herrajeNombre, (mapa.get(u.herrajeNombre) || 0) + u.cantidad);
  return {
    herrajes: data.herrajes.filter((h) => h.grupo === grupo).map((h) => ({ nombre: h.nombre, cantidad: h.cantidad, nota: h.nota })),
    fijaciones: [...mapa].map(([nombre, cantidad]) => ({ nombre, cantidad })),
  };
}

// ---------- Contenido general ----------
function generales(cfg) {
  const t = cfg.materiales.estructura.t;
  return {
    herramientas: [
      'Sierra circular con guía (o sierra de mesa), caladora con hojas finas para contrachapado, fresadora o lijadora.',
      'Taladro atornillador, brocas de 2,5 mm, 3 mm, 4 mm, 5 mm y 10 mm; avellanador; broca Forstner o copa de 35 mm para las bisagras; broca de copa de 20 mm para los pasacables.',
      'Sargentos o prensas (mínimo 4), escuadra grande, nivel, metro, lápiz, cinta de enmascarar, cola PVA D3 y un trapo húmedo.',
      'Pistola de cartuchos con butilo o sellador para los agujeros que llegan al piso.',
    ],
    reglas: [
      `Todas las uniones llevan cola PVA D3 más tornillos. Sin cola, el tornillo solo se afloja con las vibraciones de la van.`,
      `Tornillo 4x40 para unir una cara contra un canto: atraviesa la pieza de ${t} mm y entra ${40 - t} mm en el canto. Si la cara contra cara es de ${t} mm y ${t} mm (marcos, frentes de cajón), el 4x40 atraviesa todo: ahí va el 4x25. El piso de 9 mm de los cajones lleva 3,5x30.`,
      'Cada pieza dice con qué se une: doble clic en el 3D (o «Ver sola») y mirá «Cómo se une». Ahí figuran la cola, la cantidad y el largo de los tornillos, desde qué cara se atornilla, y las marcas naranjas (agujero pasante) y azules (pretaladro en el canto) sobre la pieza. El botón «Ver tornillos» de las opciones del 3D dibuja todos en su lugar.',
      'Las placas de la cama van sin cola: se atornillan desde arriba a los largueros y al listón de pared para poder levantarlas.',
      'Pretaladrá siempre: 4 mm pasante y avellanado en la pieza de cara; 2,5 a 3 mm en el canto de la otra, a unos 30 mm de profundidad. Sin pretaladrar el contrachapado se abre.',
      'Primer tornillo a 30 mm del extremo, después uno cada 150 mm (120 mm en cajones). Nunca a menos de 10 mm de un borde.',
      'Cola en las dos superficies, apretá con sargentos, escuadrá con la diagonal (las dos diagonales tienen que dar lo mismo) y sacá la cola que rebalsa con trapo húmedo antes de que seque.',
      'Los cantos que quedan a la vista, lijalos y sellalos. Los de las zonas con agua (bidones, fregadero, bomba y tubos) sellalos con cola o barniz antes de armar.',
    ],
    seguridad: [
      'Antes de taladrar el piso o una pared de la van mirá qué hay del otro lado (cañerías de combustible, cables, freno). Un tornillo de más largo que el listón del piso puede perforar la chapa o un cable.',
      'El anafe es a cartucho y no lleva instalación de gas fija. Cocinalo siempre con ventilación (claraboya abierta) y con el detector de monóxido instalado.',
      'La parte eléctrica la revisa el técnico antes de cerrar nada. Conectá la batería siempre al final y con los interruptores abajo.',
      'Gafas, guantes y mascarilla cuando cortás o lijás contrachapado: el polvo de la cola irrita.',
    ],
    orden: [
      'Primero el mueble trasero: es la referencia de todo lo demás (la cama se une a su frente).',
      'Después la cama, que se apoya en el mueble trasero y en el piso.',
      'Al final el mueble derecho, que depende del pasarruedas derecho y de la pared.',
      'Los cajones, puertas y botones van al final de cada mueble, cuando el cuerpo ya está fijo y a escuadra.',
      'Las cajas de los pasarruedas y el piso de la van no están en esta app: se hacen antes, con vos.',
    ],
  };
}

// ---------- Tutorial del mueble trasero ----------
function trasero(data, plan, cfg, e3, cortes, indice) {
  const G = 'Mueble trasero';
  const L = data.layout.trasero;
  const t = cfg.materiales.estructura.t;
  const tm = cfg.materiales.medio.t; // placa intermedia: fondos y cajones
  const por = (re) => data.partes.filter((p) => p.grupo === G && re.test(p.nombre));
  const f = (re) => filas(por(re), cortes);
  const ag = agujerosDe(data, e3).filter((a) => a.grupo === G);
  const cal = caladosDe(data, e3).filter((a) => a.grupo === G);
  const cajones = cajonesDe(data, G);
  const entraPiso = 50 - (t + L.yBase);
  // Peso de la caja entera con toda su madera (sin la tapa ni la tabla de respaldo)
  const kgDe = (ps) => ps.reduce((a, q) => a + (q.salidaDe ? 0 : (q.sx * q.sy * q.sz) / 1e9) * (q.tipo === 'liston' ? cfg.listones[q.mat].densidad : cfg.materiales[q.mat].densidad), 0);
  const maderaMod = data.partes.filter((q) => q.grupo === G && !/^(Tapa|Tabla de respaldo)/.test(q.nombre));
  const kgTodo = kgDe(maderaMod);
  const estantes = por(/^Estante/).filter((q) => !/^Estante de la heladera/.test(q.nombre)); // el de la heladera es fijo: va con la caja
  const pasos = [];
  const aMedidaDe = (momento) => data.partes.filter((q) => q.grupo === G && q.aMedida && q.aMedida.momento === momento);
  const aMedidaTodas = data.partes.filter((q) => q.grupo === G && q.aMedida);
  // Variante del fondo inclinado (apagada por defecto): cambia el corte de algunas piezas y cómo se pega el fondo
  const inc = cfg.trasero.fondoInclinado ? data.layout.fondoInclinado : null;
  const ladosInc = por(/^(Costado (izquierdo|derecho)$|Divisor)/).filter((q) => q.silueta && q.silueta.tipo === 'atrasInclinado');

  pasos.push({
    id: 'tra-1',
    titulo: 'Cortar y rotular',
    intro: `Todo el mueble sale del contrachapado de ${t} mm y del de ${tm} mm (fondos y cajones). Seguí el plano de la pestaña «Placas y cortes».`,
    hacer: [
      'Con sierra circular apoyá la cara linda hacia abajo; con caladora, hacia arriba. Así no astilla donde se ve.',
      'Cortá primero las tiras de la hoja a lo ancho y después cada tira a lo largo, como dice el plano.',
      'Rotulá cada pieza con su id (TRA-xx) en la cara que va por dentro, apenas la cortás. Con tantas piezas parecidas es la única forma de no confundirse.',
      'Lijá los cantos que quedan a la vista (frentes, tapa, zócalos) y sellá los de bidones y fregadero.',
      ...(aMedidaTodas.length
        ? [
            `Cortá ahora solo la estructura: costados, divisores, bases, estantes, zócalos, apoyos, marcos (montantes y travesaños) y las cajas de los cajones. Las piezas marcadas «a medida» (celestes en el plano de placas: ${aMedidaTodas.map((q) => q.id).join(', ')}) NO las cortes todavía: se miden y se cortan contra lo que ya armaste, en el paso «Cortar a medida» y en el de la tapa. Dejá su lugar de la hoja sin cortar.`,
          ]
        : []),
      ...(inc
        ? [
            `Fondo inclinado (${fmt(inc.grados)}°): los costados y los divisores no son rectángulos. Cortalos como rectángulo del largo mayor y después recortá el borde de atrás en diagonal: ${ladosInc.map((q) => `${q.id} mide ${fmt(q.silueta.uAb)} mm abajo y ${fmt(q.silueta.uAr)} mm arriba`).join('; ')} (medidas desde el borde del frente). Marcá los dos puntos, uní con una regla larga y cortá con sierra circular guiada.`,
            `El fondo mide ${fmt(inc.largoFondo)} mm de largo: es el largo sobre la pendiente, no la altura del mueble.`,
          ]
        : []),
    ],
    piezas: [],
    tablas: [tablaCortes(G, 'TRA-', plan, cfg)],
    ojo: [`Las medidas descuentan ${cfg.corte.kerf} mm de corte entre pieza y pieza y ${cfg.corte.recorte} mm de borde de la hoja. Si tu sierra corta más gruesa, avisame y recalculo.`],
  });

  pasos.push({
    id: 'tra-2',
    titulo: 'Agujeros y muescas, antes de armar',
    intro: 'Los cables y las mangueras pasan de un compartimento a otro por las piezas. Es mucho más fácil taladrar ahora, con la pieza sobre el banco, que después dentro de la caja.',
    hacer: [
      'Marcá cada punto con las medidas de la tabla: la primera distancia es hacia el costado o el frente, la segunda hacia abajo o hacia el frente, según dice.',
      'Agujeros con broca de copa de 20 mm por la cara linda (astilla menos), lijá el borde y poné el pasacables de goma.',
      'Donde dice «muesca» el cable pasa pegado al borde: serruchá una media luna de unos 30 mm en el canto y lijala.',
      'Donde pasan varios cables juntos hacé una ventana con esquinas redondeadas y poné un pasacables en tira, o un agujero por cable si hay lugar.',
    ],
    piezas: [],
    tablas: [
      {
        titulo: 'Por dónde pasan los cables y las mangueras',
        cabecera: ['Pieza', 'Dónde', 'Qué hacer', 'Pasa'],
        filas: ag.map((a) => [`${a.pieza} ${a.nombre}`, a.donde, a.que, a.pasan.join('; ')]),
      },
    ],
    ojo: [
      'Las posiciones salen del recorrido de cables del 3D. Si cambiás el recorrido en la pestaña Eléctrica, volvé a mirar esta tabla antes de taladrar.',
      'Esta tabla no incluye los aparatos que atraviesan una pieza (heladera, fregadero): esos se cortan con el aparato en la mano, en el paso de la tapa.',
    ],
  });

  pasos.push({
    id: 'tra-3',
    titulo: 'La caja del mueble: base, costados, divisores y fondo',
    intro: `Es una sola caja de ${r0(L.x1)} mm de ancho con una base y un fondo de costado a costado, los dos costados y los dos divisores. Se arma sobre el banco con la base como punto de partida y se le ponen ahí mismo los estantes, los marcos, el frente y las puertas (pasos siguientes).`,
    hacer: [
      (() => {
        const b = por(/^Base$/)[0];
        return `La base es una sola plancha de ${b ? `${r0(b.sx)} x ${r0(b.sz)} mm` : 'costado a costado'}: apoyala sobre dos caballetes. ${b && b.silueta ? 'Lleva un escalón en el lado del frente (mirá el plano de la pieza): cortalo antes de armar. ' : ''}Con la base boca abajo, pegá y atornillá las seis vigas de 47 x 10 mm, acostadas: tres en el tramo del compartimento eléctrico y tres en el de la cocina y el agua (adelante, al medio y atrás, a ras de los bordes; tornillos 3,5x20 desde la cara de arriba de la base, uno cada 150 mm). La base queda ${L.yBase} mm sobre el piso y sin las vigas se pandea con la batería y los bidones.`;
      })(),
      (() => {
        const c = por(/^Costado izquierdo$/)[0];
        const h = c && (c.huecos || []).find((q) => q.tipo === 'puerta');
        return h
          ? `El costado izquierdo lleva un calado de ${r0(h.b1 - h.b0)} x ${r0(h.a1 - h.a0)} mm (largo x alto, esquinas R${h.r}) para la puerta lateral: calalo ahora, con el costado acostado, antes de armar. Es por donde se entra a la batería, al inversor y al DC-DC desde la puerta corrediza de la van.`
          : 'El costado izquierdo lleva el calado de la puerta lateral: calalo antes de armar.';
      })(),
      (() => {
        const dv = por(/^Divisor eléctrico y cocina$/)[0];
        const hs = dv ? (dv.huecos || []).filter((q) => q.tipo === 'ventana') : [];
        const medida = (h) => `${r0(h.b1 - h.b0)} x ${r0(h.a1 - h.a0)} mm (largo x alto, esquinas R${h.r}), a ${r0(h.b0)} mm del frente y a ${r0(h.a0)} mm de su borde de abajo`;
        return hs.length === 3
          ? `El divisor 1 (${dv.id}) separa la sección de la batería, el inversor y el DC-DC de la bahía de los disyuntores, la caja de fusibles y el fusible ANL, que va bajo el cajón de cubiertos y se abre con la puerta del frente. Lleva solo tres huecos para que los cables crucen. Ranura de los bornes: ${medida(hs[0])}; por ahí pasan los cables de la batería, que se conecta de costado (los dos bornes salen del lado del divisor), y el del termostato. Pasacables bajo: ${medida(hs[1])}; por ahí cruzan los cables gruesos del DC-DC y del inversor a sus disyuntores. Pasacables entre estantes: ${medida(hs[2])}, entre el estante de la batería y el de la heladera; por ahí suben al tablero y a la heladera los cables de la caja de fusibles. Calalos ahora, con el divisor acostado, antes de armar; los recortes son madera de 15 mm: guardalos.`
          : 'El divisor 1 lleva una ranura para los cables de la batería y dos pasacables: calalos antes de armar.';
      })(),
      (() => {
        const c = por(/^Costado derecho$/)[0];
        const h = c && (c.huecos || []).find((q) => q.tipo === 'puerta');
        return h
          ? `El costado derecho lleva un calado de ${r0(h.b1 - h.b0)} x ${r0(h.a1 - h.a0)} mm (largo x alto, esquinas R${h.r}), con el borde de abajo a ${r0(h.a0)} mm del piso de la van: es por donde salen los bidones, de costado, hacia la puerta corrediza. Calalo ahora, con el costado acostado, antes de armar; la pieza que sale del calado es la tapa abatible.`
          : 'El costado derecho lleva el calado de la tapa abatible de los bidones: calalo antes de armar.';
      })(),
      'Marcá en la cara de adentro de cada costado la línea de abajo de la base y la del zócalo. Pegá y atornillá la base a los dos costados (4x40 desde la cara de afuera de cada costado, a ras del borde de atrás y del frente): conviene que alguien te sostenga el costado parado mientras atornillás.',
      'Parate el divisor 1 y el divisor 2 sobre la base y atornillalos desde abajo, entre los apoyos. Escuadralos con la escuadra grande y fijate que el divisor 1 quede a la distancia del plano: es la pared derecha del compartimento eléctrico.',
      'Pegá los dos zócalos al frente de la base: el del eléctrico entre el costado izquierdo y el divisor 1, y el de la cocina y el agua entre el divisor 1 y el costado derecho.',
      inc
        ? `Pegá el fondo inclinado de ${tm} mm contra los cantos de atrás (base y los dos divisores) con cola y los tornillos de la tabla de fijaciones, por la cara del fondo. Antes biselá esos cantos a ${fmt(inc.grados)}° (sierra circular inclinada, se sacan unos 3 mm) para que el fondo apoye en toda la cara; sin bisel apoya solo en la arista de arriba. Es lo que te deja la caja a escuadra: medí las dos diagonales de la caja entera y de cada compartimento.`
        : `Pegá el fondo de ${tm} mm contra los cantos de atrás (base y los dos divisores) con cola y tornillos 4x40 cada 150 mm. Es lo que te deja la caja a escuadra: medí las dos diagonales de la caja entera y de cada compartimento.`,
      (() => {
        const eh = por(/^Estante de la heladera/)[0];
        return eh
          ? `Con la caja a escuadra, deslizá por el frente el estante fijo de la heladera (${eh.id}, ${fmt(dimsDe(eh)[0])} x ${fmt(dimsDe(eh)[1])} mm) con la cara de abajo a ${r0(L.E.yEstanteNevera)} mm del piso de la van. No va sobre soportes: carga la heladera con lo que lleve adentro (unos 35 kg). Pegalo con cola y atornillalo desde afuera con los 4x40 de la tabla de uniones, por el costado izquierdo y por la cara derecha del divisor 1.`
          : 'El estante de la heladera es fijo: va pegado y atornillado a los dos lados.';
      })(),
    ],
    piezas: [...f(/^Base$/), ...f(/^Apoyo bajo la base/), ...f(/^Costado (izquierdo|derecho)$/), ...f(/^Divisor/), ...f(/^Zócalo frontal/), ...f(/^Fondo /), ...f(/^Estante de la heladera/)],
    ojo: [
      ...(inc
        ? [
            `El fondo va inclinado ${fmt(inc.grados)}°: sigue la separación metálica y los asientos. ${inc.medido ? `Sale de tu costado medido (${r0(cfg.trasero.fondoMedido.abajo)} mm de fondo abajo y ${r0(cfg.trasero.fondoMedido.arriba)} arriba, con el frente donde está la cama): el fondo no llega al mamparo y deja al menos ${r0(inc.aire)} mm de aire contra el metal y el asiento.` : `Abajo el mueble gana ${r0(inc.gananciaPiso)} mm de fondo y arriba pierde ${r0(inc.perdidaTecho)} mm, con ${r0(inc.aire)} mm de aire contra el metal y el asiento. Las medidas salen del perfil que mediste con la tanza.`} En el 3D se ve la chapa de la separación y la cara de los asientos (capa «Chapa de la separación»), para ver cómo queda el fondo contra ellas.`,
          ]
        : []),
      `El fondo de ${tm} mm no toca el canto de los costados (cada costado mide 15 mm y el fondo empieza a 15): la escuadra la da la base. Que no se mueva hasta fijarla a la van.`,
      'El costado derecho queda a la vista desde el pasillo: avellaná los tornillos y tapalos con masilla o tapones.',
      'El calado del costado derecho deja una franja de 15 mm en el borde de adelante: queda pegada y atornillada al montante del frente (los dos trabajan juntos). No la recortes de más.',
      'No instales todavía equipos ni batería: entran después, ya con la caja en la van, por la puerta lateral y por arriba (antes de la tapa).',
    ],
  });

  pasos.push({
    id: 'tra-5',
    titulo: 'Estantes sobre soportes regulables',
    intro: `${['Ningún', 'Un', 'Estos dos', 'Estos tres'][estantes.length] || 'Estos'} estantes son de la placa de 12 mm (salen de los retazos: no cargan peso) y no se pegan: apoyan en soportes de 5 mm, así se pueden sacar para llegar al fondo. Se colocan con la caja ya armada, todavía afuera; para llevarla a la van se sacan. El estante de la heladera es aparte: es de 15 mm, fijo, y va en el compartimento eléctrico. Sobre los bidones no hay estante.`,
    hacer: [
      'Marcá cada soporte con la plantilla: dos por costado, a 50 mm del frente del estante y a 50 mm del fondo.',
      'Taladrá con broca de 5 mm y tope a 8 mm de profundidad. El divisor mide 15 mm y le entran agujeros de los dos lados: nunca más de 8 mm por lado.',
      'La cara de arriba del soporte va al nivel de la cara de abajo del estante, medida de la tabla.',
      'Probá cada estante antes de usarlo: tiene que entrar sin forzar y apoyar en los 4 soportes.',
    ],
    piezas: filas(estantes, cortes),
    tablas: [
      {
        titulo: 'Altura de cada estante (cara de abajo, desde el piso de la van)',
        cabecera: ['Estante', 'Altura', 'Medida del estante'],
        filas: estantes.map((p) => [`${p.id} ${p.nombre}`, `${r0(p.y)} mm`, `${fmt(dimsDe(p)[0])} x ${fmt(dimsDe(p)[1])} mm`]),
      },
    ],
    ojo: [
      `La altura es desde el piso de la van, no desde la base del mueble (la cara de arriba de la base queda a ${L.yBase + t} mm del piso, sobre las vigas): afuera, medila desde abajo de las vigas.`,
      'Con 12 mm la cara de arriba de cada estante queda donde estaría con 15 y la de abajo sube 3 mm. Aguantan unos 20 kg repartidos (cuenta rápida: flecha de 1 mm); si en alguno vas a guardar algo más pesado, hacelo de 15 mm.',
      'El estante del anafe carga el anafe (unos 3 kg) y la olla que apoyes encima: está bien de 12 mm, pero ese poné los 4 soportes y probalo con la olla llena antes de confiar.',
    ],
  });

  const marcoE = por(/^Frente eléctrico - montante|^Frente fijo del eléctrico/);
  const marcoK = por(/^Frente cocina - /);
  const marcoW = por(/^Frente agua - /);
  pasos.push({
    id: 'tra-6',
    titulo: 'Marcos de los frentes',
    intro: `Los frentes son planos y las puertas van a ras, metidas en el hueco con 2 mm de luz. El marco (montantes y travesaños de ${t} mm) cierra la cara de adelante del mueble.`,
    hacer: [
      'Armá cada marco sobre el banco: travesaño entre montantes, cola y dos tornillos 4x25 por unión, pretaladrando el canto del travesaño.',
      `Frente de la cocina: dos montantes que suben hasta la tapa; abajo, una plancha fija angosta a la izquierda y la puerta de la bahía de cables a su derecha (de la base al cajón de cubiertos, ${r0(L.K.yPlancha - L.yBase)} mm de alto; cierran por el frente la parte del compartimento eléctrico que sigue por debajo del cajón), el frente del cajón de cubiertos y un travesaño de 25 mm sobre el cajón. Arriba del travesaño no va nada: el nido del anafe queda abierto al pasillo y el anafe se ve por debajo de la tapa de secado.`,
      'Llevalo a la caja, que está sobre el banco: cola en los cantos de la base y de los divisores, y 4x25 desde adentro del costado o del divisor hacia el montante.',
      'Medí cada hueco con una regla antes de cortar o colocar una puerta: tiene que dar el ancho de la puerta más 4 mm.',
      `La plancha del frente eléctrico (${por(/^Frente fijo del eléctrico/)[0]?.id || 'TRA'}) es una sola pieza de montante a montante, de la base a la tapa: no lleva puertas ni cajones. Se saca para llegar al compresor: sujetala con tornillos a tacos de 15x15 pegados detrás de los montantes. Los huecos del panel, de los enchufes y de las dos rejillas se marcan con las piezas en la mano (medidas en la tabla de calados).`,
      `La plancha del frente eléctrico tapa los equipos desde adelante y queda atornillada: al compartimento se entra por la puerta lateral del costado izquierdo, no por debajo de la cama.`,
      (() => {
        const pa = marcoW[0];
        const h = pa && (pa.huecos || []).find((q) => q.tipo === 'puerta');
        return pa && h
          ? `Frente del agua (${pa.id}): es una sola plancha de ${r0(pa.sx)} x ${r0(pa.sy)} mm, del divisor 2 al costado derecho y de la base a la tapa, sin montantes ni travesaños. Lleva un calado de ${r0(h.a1 - h.a0)} x ${r0(h.b1 - h.b0)} mm (esquinas R${h.r}), a ${r0(h.a0)} mm del lado izquierdo y a ${r0(h.b0)} mm del borde de abajo, para la puerta de servicio: la puerta es la pieza que sale de ahí. Se corta a medida con la caja armada y se pega y atornilla a los cantos del divisor 2, del costado y de la base.`
          : 'Frente del agua: una sola plancha con el calado de la puerta de servicio.';
      })(),
    ],
    piezas: [...filas(marcoE, cortes), ...filas(marcoK, cortes), ...filas(marcoW, cortes)],
    ojo: ['Los montantes miden solo 15 mm de ancho. Con ese ancho entra un tornillo, pero la unión depende de la cola: apretá bien con sargentos y dejá secar una noche.'],
  });

  pasos.push({
    id: 'tra-7',
    titulo: 'Cajones y correderas',
    intro: `${['Ningún', 'Un', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis'][cajones.length] || cajones.length} cajones se tiran hacia el pasillo (los bidones ya no van en cajón: ver el paso siguiente). Cada caja lleva dos laterales, una trasera, un piso y una delantera de ${tm} mm; el frente se atornilla a la delantera desde adentro.`,
    hacer: [
      'Armá cada caja: laterales contra los cantos de la trasera y de la delantera (4x40 desde afuera, pretaladrando el canto) y escuadrala con la diagonal.',
      `El piso va entre los laterales, al ras de abajo: cola y tornillos 4x40 desde afuera por los laterales al canto del piso. Pretaladrá bien centrado: el canto mide ${tm} mm.`,
      'Corredera en el cajón: a ras del canto de adelante del lateral y centrada en el alto del lateral (tabla). Cada lado deja 13 mm de luz: la caja mide el hueco menos 26 mm.',
      'Corredera en el mueble: a la misma altura del piso de la van que la del cajón, a ras del borde de adelante del mueble. Nivelá con un listón de apoyo antes de atornillar.',
      'Colgá la caja y probala sin frente: tiene que correr y frenar sin rozar. Para llevar la caja a la van sacá los cajones (las correderas se separan con su palanca): se vuelven a colgar adentro.',
      `Frente: ponelo en el hueco con 2 mm de luz, calzá con recortes de 2 mm y atornillalo a la delantera desde adentro de la caja con cola y tornillos 4x20 (la delantera mide ${tm} mm: uno más largo asomaría por la cara del frente).`,
    ],
    piezas: cajones.flatMap((c) => filas(c.piezas, cortes)),
    tablas: [tablaCajones(cajones)],
    ojo: [
      'El cajón de cubiertos mide 340 mm de fondo: respetá la medida de la tabla. Adentro viajan los dos cartuchos de gas, parados contra la trasera.',
    ],
  });

  // Bidones: sin cajón, sobre un piso liso, saliendo de costado por la tapa abatible
  const pisoBid = por(/^Piso deslizante de los bidones/);
  const topesBid = por(/^Tope del bidón/);
  const tapaBid = por(/^Tapa abatible de los bidones/)[0];
  const bidL = L.W.bidones.find((b) => b.nombre === 'limpia');
  const bidG = L.W.bidones.find((b) => b.nombre === 'grises');
  pasos.push({
    id: 'tra-13',
    titulo: 'Bidones: piso deslizante, topes y tapa abatible',
    intro: 'Los bidones no van en cajón: apoyan sobre un piso liso, uno detrás del otro, y salen de costado por la tapa abatible del costado derecho, que da a la puerta corrediza de la van. Esa tapa solo se abre con la puerta de la van abierta. Arriba no hay estante: el frente del agua es una plancha fija y, sobre los bidones, una puerta de servicio para llegar a las mangueras, a la bomba y a los tubos.',
    hacer: [
      pisoBid[0]
        ? `Piso deslizante (${pisoBid[0].id}): una placa de ${tm} mm de ${r0(pisoBid[0].sx)} x ${r0(pisoBid[0].sz)} mm. Pegale el laminado liso (melamina o HPL) con el lado liso arriba y sellá los cantos. Apoyala sobre la base, en la sección del agua, contra el frente y contra el costado derecho, sin atornillarla por arriba: dos tornillos desde abajo.`
        : 'Piso deslizante: una placa de 12 mm con laminado liso arriba, apoyada sobre la base.',
      `Topes (${topesBid.map((p) => p.id).join(' y ')}): una placa de ${tm} mm por bidón, pegada al piso del lado del divisor, a ${bidG ? r0(bidG.x - tm) : '?'} mm del costado izquierdo del mueble. Marcá su posición con el bidón real: el tope tiene que tocarlo, no apretarlo.`,
      bidL && bidG
        ? `Los bidones quedan a z ${r0(bidG.z)} mm (aguas grises, adelante) y a z ${r0(bidL.z)} mm (agua limpia, atrás), con la canilla y la boca hacia la tapa. El de atrás termina a z ${r0(bidL.z + bidL.sz)} mm: la abertura de la puerta de la van termina a z ${r0(L.W.zPuertaFin)} mm. Medí esa abertura al nivel del piso antes de fijar los topes.`
        : 'Los bidones van con la canilla y la boca hacia la tapa.',
      tapaBid
        ? `Tapa abatible (${tapaBid.id}): sale del calado del costado derecho (${r0(tapaBid.sz)} x ${r0(tapaBid.sy)} mm con 2 mm de luz). Bisagra continua de 400 mm sobre el canto de abajo, por la cara de afuera del costado, y una cadena o cinta limitadora a cada lado para que quede horizontal al abrirse.`
        : 'Tapa abatible: bisagra continua sobre el canto de abajo y cadenas limitadoras.',
      'Botón push en el centro de la tapa, cerca del borde de arriba. Para viajar, la tapa queda cerrada y trabada por el botón: los topes y la tapa sujetan los bidones.',
      'Para sacar un bidón: abrí la puerta de la van, apretá el botón y bajá la tapa. Deslizá el bidón por el piso hasta la tapa horizontal y bajalo de ahí. El de adelante (aguas grises) sale primero.',
    ],
    piezas: [...filas(pisoBid, cortes), ...filas(topesBid, cortes), ...filas(tapaBid ? [tapaBid] : [], cortes)],
    ojo: [
      'Un bidón lleno pesa unos 20 kg: probá la tapa abierta con un bidón lleno antes de confiar en la bisagra. Si flexiona, agregá otra bisagra o un soporte debajo.',
      'La puerta corrediza de la van tiene que estar abierta para abrir la tapa. Si no, la tapa pega contra la puerta.',
      'El piso se moja: sellá los cantos y usá un laminado que no se hinche.',
    ],
  });

  const tapa = por(/^Tapa \(un solo tablero\)/)[0];
  const puertaL = por(/^Puerta lateral/)[0];
  const puertaS = por(/^Puerta de servicio/)[0];
  const puertaB = por(/^Puerta de la bahía/)[0];
  const aMedFrentes = aMedidaDe('frentes');
  if (aMedFrentes.length) {
    pasos.push({
      id: 'tra-8a',
      titulo: 'Cortar a medida: planchas fijas, frentes y puertas',
      intro:
        'Hasta acá la estructura se armó con las medidas del modelo. Las planchas fijas, los frentes de los cajones y las puertas se cortan ahora, midiendo lo que quedó armado: así un marco que salió un par de milímetros más grande o más chico no te arruina la pieza.',
      hacer: [
        'Antes de medir tené terminados los marcos, las cajas y los cajones (colgados, sin frente). Lo que se mide es el mueble de verdad, no el plano.',
        'Medí cada hueco con la regla en tres puntos (arriba, al medio y abajo; izquierda, centro y derecha) y quedate con la medida menor.',
        'Compará con la tabla. Si tu medida difiere 2 mm o menos de la del modelo, cortá la del modelo. Si difiere más, cortá con tu medida y anotala.',
        'Cortá cada pieza del pedazo de hoja que dejaste sin cortar (las piezas celestes del plano de placas), con la cara linda hacia abajo si usás sierra circular.',
        'Probala en seco en el hueco antes de poner bisagras, botón o tornillos: tiene que entrar sin forzar y dejar la luz pareja.',
      ],
      piezas: filas(aMedFrentes, cortes),
      tablas: [{ titulo: 'Qué medir en cada pieza', cabecera: ['Pieza', 'Qué medir'], filas: aMedFrentes.map((q) => [`${q.id} ${q.nombre}`, q.aMedida.medir]) }],
      ojo: ['Si una medida difiere más de 5 mm de la del modelo, algo del marco salió torcido: revisá la escuadra (las dos diagonales) antes de cortar la pieza.'],
    });
  }
  pasos.push({
    id: 'tra-8',
    titulo: 'Puertas, frentes y botones push',
    intro: 'Hay tres puertas con bisagras de cazoleta: la de servicio del agua (bisagra a la derecha), la de la bahía de cables bajo el cajón de cubiertos (bisagra a la derecha) y la lateral del compartimento eléctrico, en el costado izquierdo. Los cajones y la tapa abatible de los bidones abren con botones push redondos: no hay tiradores. El nido del anafe no lleva puerta.',
    hacer: [
      'Cazoletas: broca Forstner de 35 mm, 12 mm de profundidad (con tope), con el centro a 22,5 mm del canto de la bisagra. Probá antes en un recorte.',
      puertaS
        ? `Puerta de servicio (${puertaS.id}): da a las mangueras, a la bomba y a los tubos de PVC. Dos bisagras sobre el canto de la derecha, que mide ${r0(puertaS.sy)} mm, a 60 mm de cada punta. El botón queda cerca del borde izquierdo. Sale del calado de la plancha del frente del agua, con 2 mm de luz por lado.`
        : 'Puerta de servicio: dos bisagras sobre el canto de la derecha.',
      puertaB
        ? `Puerta de la bahía de cables (${puertaB.id}, ${r0(puertaB.sx)} x ${r0(puertaB.sy)} mm): da a los tres disyuntores, la caja de fusibles y el fusible ANL, que quedan a la vista al abrirla. Dos bisagras sobre el canto de la derecha, que mide ${r0(puertaB.sy)} mm, a 60 mm de cada punta; el botón queda cerca del borde izquierdo. Solo abre con la cama recogida: el borde libre queda a la derecha del portal de la cama, y con la cama extendida el frente queda tapado (para llegar a los equipos con la cama extendida, la puerta lateral de la van da a la batería, el inversor y el DC-DC pero no a los disyuntores). A su izquierda va la plancha fija angosta.`
        : 'Puerta de la bahía de cables: dos bisagras sobre el canto de la derecha.',
      puertaL
        ? `Puerta lateral (${puertaL.id}): dos bisagras sobre el canto del lado del mamparo, que mide ${r0(puertaL.sy)} mm; el botón queda del lado de la puerta trasera. Se ve al abrir la puerta corrediza izquierda de la van.`
        : 'Puerta lateral del compartimento eléctrico: dos bisagras.',
      'Botones push: taladrá del diámetro que diga la ficha del botón que compres (el modelo supone 28 mm) y fijalos con su pestillo. Medidas en la tabla.',
      'Dos rejillas de 100 mm en la puerta lateral para el inversor y el DC-DC, y dos en la plancha del frente, a la altura de la heladera (una arriba y una abajo).',
      'Para llevar la caja a la van desenganchá las puertas de las bisagras (las de cazoleta se sacan con un clic) y se vuelven a colgar adentro.',
    ],
    // Las planchas fijas, los frentes de cajón y las puertas llegan acá en el armado animado: ya están cortados a medida (paso anterior)
    piezas: filas(aMedFrentes, cortes),
    tablas: [tablaBotones(data, G)],
    ojo: [
      'Los montantes de 15 mm son muy angostos para la placa de la bisagra. Comprá la bisagra recién cuando tengas el contrachapado en la mano y probá una: puede hacer falta una placa con distanciador o un listón detrás del montante.',
    ],
  });

  const puertaCorr = cfg.van.puertaLateral;
  const costadoUno = por(/^Costado izquierdo$/)[0];
  pasos.push({
    id: 'tra-9',
    titulo: 'Llevarlo a la van y fijarlo',
    intro: `El mueble mide ${r0(L.x1)} mm de ancho, ${r0(cfg.trasero.alto)} de alto y ${r0(costadoUno ? costadoUno.sz : cfg.trasero.profundidad)} de fondo, y armado pesa unos ${r0(kgTodo)} kg (sin cajones, puertas ni estantes, bastante menos). De ancho no pasa por las puertas de atrás: la única vía es de costado por la puerta corrediza${puertaCorr ? ` (${r0(puertaCorr.largo)} mm de abertura)` : ''}, y entra justo, sin lugar para girarlo adentro de la van. Si al medir no pasa, la caja se arma adentro: base, costados, divisores y fondo, uno por uno y en el orden del paso anterior.`,
    hacer: [
      'Antes de subirlo sacá los cajones, las puertas y los estantes (van sueltos): así pesa menos y no se golpea nada. Todo se vuelve a colgar adentro.',
      'Antes de subir nada: marcá en el piso de la van dónde están los 4 listones del piso (medí desde la pared izquierda) y pasalos a la base. Los tornillos al piso tienen que caer sobre un listón.',
      `Tornillo al piso: 5x50 entra ${entraPiso} mm en el listón (${50} mm menos ${t} mm de base y ${L.yBase} mm de apoyo). Antes de usarlo medí la altura del listón: el tornillo no puede pasar de su altura menos 5 mm. Si el listón es más bajo, usá 5x40.`,
      'Entralo de costado por la puerta corrediza, derecho y sin girarlo, entre dos o tres personas: con el costado izquierdo adelante, hasta que toque la pared izquierda y el mamparo. Nivelalo con cuñas de contrachapado, sellá con butilo cada agujero del piso y atornillá.',
      inc
        ? 'Fijá los costados a las paredes y el fondo al mamparo con escuadras L, solo en la parte alta, donde el fondo roza con el mamparo. Abajo el fondo queda con aire frente al metal: no lo fuerces contra él. Dejá sin tapar el pasacables del eléctrico en el fondo.'
        : 'Fijá los costados a las paredes y el fondo al mamparo con escuadras L (arriba y abajo). Dejá sin tapar el pasacables del eléctrico en el fondo.',
      'Volvé a colgar cajones, puertas y estantes y probá todo de nuevo: tienen que correr y cerrar igual que en el taller.',
    ],
    piezas: [],
    tablas: [],
    ojo: [
      `Con la caja de pared a pared no hay luz para maniobrar: si el ancho real entre las paredes de la van, a la altura de la base y de la tapa, es menor que ${r0(L.x1)} mm, o si el marco de la puerta corrediza se mete, no entra. Medilo antes de cortar todo.`,
      `Las escuadras al mamparo del modelo traen tornillo autoperforante de 19 mm: con un fondo de ${tm} mm apenas llega a la chapa. Usá 4,8x32.`,
      'No sé todavía qué altura tiene el listón del piso, ni si el ancho de 1560 vale para toda la van. Hasta medirlo, no atornilles al piso.',
    ],
  });

  pasos.push({
    id: 'tra-10',
    titulo: 'Tapa, tapa de secado, tabla de respaldo y calados de los aparatos',
    intro: tapa
      ? `La tapa es un solo tablero de ${r0(tapa.sx)} x ${r0(tapa.sz)} mm que va de pared a pared y se atornilla desde arriba a los costados, divisores y marcos, con el mueble ya en la van. Por eso se pone al final y lo une por arriba. Los calados del fregadero y la heladera se hacen con el aparato real en la mano.`
      : 'La tapa se atornilla desde arriba a los costados, divisores y marcos. Los calados del fregadero y la heladera se hacen con el aparato real en la mano.',
    hacer: [
      ...(aMedidaDe('van').length
        ? [
            'Primero medí y cortá a medida lo de la tabla «Qué medir con el mueble en la van»: la tapa va en bruto (20 mm más de largo y 10 mm más de fondo que el modelo) y se recorta apoyada en el mueble; la tapa de secado sale de su muesca y la tabla de respaldo se corta con la medida real.',
          ]
        : []),
      tapa && tapa.silueta && tapa.silueta.tipo === 'escalonL'
        ? `Forma: un rectángulo de ${r0(tapa.sx)} x ${r0(tapa.sz)} mm al que se le saca un escalón en el lado del frente: ${r0(tapa.silueta.escalon)} mm de fondo por ${r0(tapa.sx - tapa.silueta.uEscalon)} mm de largo, de la derecha hasta ${r0(tapa.silueta.uEscalon)} mm de la pared izquierda. La parte de ${r0(tapa.sz)} mm cubre el compartimento eléctrico (la L) y el resto llega a ${r0(tapa.sz - tapa.silueta.escalon)} mm. Cortala con sierra circular guiada y redondeá la esquina interior del escalón con la caladora.`
        : 'La tapa es un rectángulo del ancho del mueble.',
      (() => {
        const m = tapa && tapa.silueta && tapa.silueta.muesca;
        const tsT = por(/^Tapa de secado \(/)[0];
        if (!m || !tsT) return 'La tapa de secado no está activa en este diseño.';
        return `Muesca de la cocina: sobre la sección de la cocina la tapa lleva una muesca abierta al frente de ${r0(m.u1 - m.u0)} mm de ancho (entre los montantes) y ${r0(m.fondo)} mm de fondo, que empieza a ${r0(m.u0)} mm del borde izquierdo (el contorno completo está en la ficha de la tapa). Con la tapa acostada en el taller, marcala, calá un agujero de 12 mm en cada esquina de atrás y cortá con la caladora. La pieza que sale se achica 2 mm por cada lado y 2 mm atrás: es la tapa de secado (${tsT.id}), de ${r0(tsT.sx)} x ${r0(tsT.sz)} mm.`;
      })(),
      (() => {
        const lis = por(/^Listón de apoyo de la tapa de secado/);
        if (!lis.length) return '';
        return `Listones de apoyo (${lis.map((l) => l.id).join(' y ')}): dos tiras de ${r0(lis[0].sx)} x ${r0(lis[0].sz)} mm y ${r0(lis[0].sy)} mm de espesor, una a cada lado de la muesca. Pegalas y atornillalas desde arriba a la cara de abajo de la tapa, con la tapa dada vuelta: la mitad queda bajo la tapa y la otra mitad sobresale hacia la muesca, y ahí apoya cada borde de la tapa de secado. Empiezan a 15 mm del borde del frente, detrás de los montantes.`;
      })(),
      'Bisagra de la tapa de secado: una bisagra continua de 300 mm, sobre la cara de arriba y en el borde de atrás (el que queda contra la tabla de respaldo). Abierta pasa de 90°: usá una bisagra de piano que abra 180° y, si querés que no sobresalga, fresá 1 mm el alojamiento. Un compás o brazo limitador la traba parada, a 90°, contra la tabla de respaldo: sin él se cierra sola sobre las ollas.',
      'Agarradera de la tapa de secado: un calado de 100 x 24 mm centrado y a 20 mm del borde del frente (medidas en la ficha de la tapa). Es donde se mete el dedo para levantarla.',
      'Antes de poner la tapa, pasá lo que va por abajo: mangueras, cables y la batería. Probá antes que el tablero entra: se mete de canto por la puerta trasera, a lo largo de la van, y se gira adentro.',
      'Apoyá la tapa, marcá con cinta de enmascarar el contorno del aparato y dejá 3 a 5 mm de luz. Las medidas de la tabla son del modelo, no del catálogo.',
      'Calá con la caladora (primero un agujero de 10 mm en una esquina), lijá y sellá el canto. Sellá bien el del fregadero: ahí cae agua.',
      `Sobre el compartimento eléctrico (a la izquierda) va la heladera con su calado: la tapa y el panel táctil asoman ${r0(cfg.equipos.nevera.sobresale ?? 0)} mm sobre la tapa (medida estimada: verificala con la heladera real, con la tapa abierta y el panel a la vista); en el centro, sobre la cocina, la tapa tiene la muesca de la tapa de secado y el anafe queda abajo, fijo en el nido; a la derecha va el fregadero.`,
      'Atornillá desde arriba cada 150 mm, a 15 mm del borde, con avellanado y masilla, y también al divisor 1 y al divisor 2.',
      (() => {
        const tb_ = por(/^Tabla de respaldo/)[0];
        return tb_
          ? `Tabla de respaldo (${tb_.id}, ${r0(tb_.sx)} x ${r0(tb_.sy)} x ${r0(tb_.sz)} mm): va de pie sobre la tapa, desde la cara derecha del divisor 1 hasta el borde derecho, y es la que separa la mesada de los asientos. Su cara de atrás queda a ${r0(cfg.trasero.respaldoAire ?? 10)} mm del plano de los asientos y no se pone detrás de la heladera. Pegala y atornillala a la tapa por el canto de abajo (tornillos 4x40 de la tabla de uniones), con la tapa acostada en el taller antes de subirla, porque una vez puesta la tapa no se llega a esos tornillos desde abajo. Vinilo de mosaico en la cara de adelante, con el borde de arriba lijado y sellado.`
          : 'La tabla de respaldo no está activa en este diseño.';
      })(),
    ],
    // Primero los listones (se pegan bajo la tapa, con la tapa dada vuelta), después la tapa, la tapa de secado y el respaldo
    piezas: [...filas(por(/^Listón de apoyo de la tapa de secado/), cortes), ...filas(por(/^Tapa \(un solo tablero\)/), cortes), ...filas(por(/^Tapa de secado \(/), cortes), ...filas(por(/^Tabla de respaldo/), cortes)],
    tablas: [
      ...(aMedidaDe('van').length
        ? [{ titulo: 'Qué medir con el mueble en la van', cabecera: ['Pieza', 'Qué medir'], filas: aMedidaDe('van').map((q) => [`${q.id} ${q.nombre}`, q.aMedida.medir]) }]
        : []),
      {
        titulo: 'Calados (esperá al aparato real)',
        cabecera: ['Aparato', 'Pieza', 'Medida', 'Dónde'],
        filas: cal.map((c) => [`${c.aparato}${c.estimado ? ' (medida estimada)' : ''}`, `${c.pieza} ${c.nombre}`, c.medida, c.donde]),
      },
    ],
    ojo: [
      `El fregadero entero mide ${r0(cfg.equipos.fregadero.x)} x ${r0(cfg.equipos.fregadero.z)} mm con el borde: el calado de la tapa es más chico, marcalo con el aparato en la mano. La medida de los enchufes y del panel es estimada. No cortes nada de esta tabla hasta tener el aparato.`,
      'Cuidado con el fuego: la madera se quema y el vinilo (PVC) se derrite y larga humo tóxico. El anafe queda a 3 mm del fondo de madera del nido y, con la tapa de secado levantada, la olla de atrás queda pegada a ella: forrá el fondo del nido, el estante y la cara de abajo de la tapa de secado (la que mira a las ollas cuando está parada) con chapa de acero inoxidable o aluminio (con 5 mm de aire detrás) o con placa de fibrocemento, y no uses vinilo ahí. Pegá detrás de las hornallas, sobre la tabla de respaldo, una chapa de acero inoxidable o azulejos de verdad.',
      'La tapa de secado es mesada para secar los platos: por las luces de 2 mm baja un poco de agua hacia el anafe. Sellá los cantos de la tapa con barniz y, si molesta, pegá un burlete fino en el canto de atrás. Cociná siempre con la tapa levantada y trabada. La olla de la hornalla de atrás no puede pasar del frente de la tapa parada: probá con tu olla más grande y, si no entra, usala en la de adelante.',
      `Con la tabla puesta, la tapa mide ${tapa ? r0(tapa.sx) : '1560'} x ${tapa ? r0(tapa.sz) : '500'} mm de planta y ${r0(tapa ? tapa.sy + (por(/^Tabla de respaldo/)[0]?.sy || 0) : 15)} mm de alto: antes de armar, probá que pasa por la puerta trasera y que se puede girar adentro. Si no, se fija la tabla ya en la van, con listones pegados y atornillados a la tapa por delante.`,
    ],
  });

  pasos.push({
    id: 'tra-11',
    titulo: 'Instalaciones: eléctrica y agua',
    intro: 'Esto no se improvisa: el orden evita que tengas que desarmar.',
    hacer: [
      'Eléctrica: la hace o la revisa el técnico. Los cables ya van en la pestaña Eléctrica, con calibres, fusibles y largos. La batería se conecta al final.',
      'Agua: bidón de agua limpia atrás, bomba bajo el fregadero (colgada de la pared derecha, sobre los bidones), manguera de grado alimenticio con abrazaderas hasta la canilla. El bidón de aguas grises va adelante. Las mangueras llevan un conector rápido del lado del bidón, así se sueltan para sacarlo por la tapa abatible.',
      'Fregadero: sifón con la salida hacia el bidón de aguas grises. Probalo con agua antes de tapar.',
      'Cocina: no hay gas fijo. El anafe a cartucho va fijo en el nido, acostado sobre su estante y sujeto con una cinta con hebilla (o ganchos). Los dos cartuchos viajan parados en el cajón de cubiertos y uno se conecta al anafe para cocinar. Probá que el anafe entra y sale por el frente del nido y que con la tapa levantada la olla de atrás no la toca.',
      'Detector de monóxido y extintor: el detector junto a la cocina, el extintor cerca de la puerta, lejos de la hornalla.',
    ],
    piezas: [],
    ojo: ['Cocinar con el anafe dentro de la van produce monóxido: usalo siempre con la claraboya abierta y el detector funcionando.'],
  });

  pasos.push({
    id: 'tra-12',
    titulo: 'Revisión final',
    intro: 'Antes de cargar equipos pesados, repasá que todo esté bien.',
    hacer: [
      'Escuadras: medí las dos diagonales de la caja y de cada puerta. Tienen que dar lo mismo con 1 mm de error.',
      'Todos los tornillos al piso, a las paredes y al mamparo apretados y con butilo.',
      'Cajones: abren y cierran sin rozar, frenan en el tope y los botones traban.',
      'Puertas: cierran a ras, con 2 mm de luz pareja. Los botones traban y sueltan.',
      'Cables y mangueras no rozan nada filoso y pasan por pasacables.',
      'Hacé una prueba: cargá los bidones llenos (unos 40 kg), abrí la puerta de la van y sacá cada bidón por la tapa abatible, con la van en plano. Tienen que pasar sin rozar el borde de la abertura y la tapa tiene que aguantarlos.',
    ],
    piezas: [],
  });

  return {
    grupo: G,
    titulo: 'Mueble trasero',
    resumen: [
      `Detrás de los asientos, de pared a pared: ${r0(L.x1)} mm de ancho y ${r0(cfg.trasero.alto)} mm de alto, con tres secciones (eléctrica, cocina y agua).`,
      'Se arma entero afuera, en una sola caja con sus estantes, marcos, cajones y puertas. Se lleva a la van (de costado por la puerta corrediza) y recién ahí va la tapa, de un solo tablero.',
      'La cama se une después al frente del compartimento eléctrico.',
    ],
    lista: listaDe(data, G),
    pasos,
    esperar: [
      'Altura real del listón del piso y posición de los 4 listones (decide el largo de los tornillos al piso).',
      'Si el ancho de 1560 mm vale para toda la van o solo para este mueble.',
      'Fregadero elegido (para calar la tapa).',
      `Anafe a cartucho elegido y medido acostado (ancho, grosor y largo reales) antes de cortar el estante: tiene que pasar por los ${r0(L.hueco.K.x1 - L.hueco.K.x0)} mm entre los montantes y entrar en ${r0(L.K.fondoNido)} mm de fondo a la altura de su cara de arriba.`,
      'Heladera comprada (para calar la tapa y hacer las rejillas).',
      'Bisagras y botones push comprados y probados contra el contrachapado.',
    ],
  };
}

// ---------- Tutorial de la cama ----------
function cama(data, plan, cfg, e3, cortes) {
  const G = 'Cama';
  const t = cfg.materiales.estructura.t;
  const por = (re) => data.partes.filter((p) => p.grupo === G && re.test(p.nombre));
  const f = (re) => filas(por(re), cortes);
  // Las varillas salen de las ranuras de su placa: no tienen hoja propia
  const filasVarillas = (ps) => filas(ps, cortes).map((r) => ({ ...r, corte: 'sale de las ranuras de su placa' }));
  const placas = por(/^Placa de/);
  const varillas = por(/^Varillas móviles/);
  const costados = por(/^Costado del pasillo/);
  const portales = por(/^Portal del pasillo/);
  const frentePie = por(/^Frente del pie/);
  const lay = data.layout.cama;
  const cm = cfg.cama;
  const sh = cm.ventana.apoyoCajon;
  const ids = (ps) => (ps.length > 1 ? `${ps[0].id} a ${ps[ps.length - 1].id}` : ps.map((p) => p.id).join(''));
  const placaCab = placas.find((p) => /cabecera/.test(p.nombre));
  const placaPie = placas.find((p) => /pie/.test(p.nombre));
  const pfCab = placaCab && placaCab.perfil;
  const pfPie = placaPie && placaPie.perfil;
  const tablaPeine = {
    titulo: 'Peine de cada placa (todo en mm)',
    cabecera: ['Pieza', 'Ranuras', 'Ancho de cada ranura', 'Dedo fijo entre ranuras', 'Ancho de cada varilla', 'Largo de los dedos'],
    filas: [placaCab, placaPie]
      .filter((p) => p && p.perfil)
      .map((p) => [
        `${p.id} ${p.nombre.replace(/\(.*$/, '').trim()}`,
        String(p.perfil.n),
        fmt(p.perfil.ancho),
        fmt(p.perfil.costilla),
        fmt(p.perfil.anchoVarilla),
        fmt(p.perfil.largoDedo),
      ]),
  };
  const ventanas = [...frentePie, ...costados, ...portales].map((p) => {
    const s = p.silueta;
    if (s) {
      return [
        `${p.id} ${p.nombre.replace(/\(.*$/, '').trim()}`,
        `${r0(s.n1 - s.n0)} mm de largo x ${r0(s.a1)} mm de alto`,
        `abierto hacia abajo, esquinas de arriba R${r0(s.radio)}; empieza a ${r0(s.n0)} mm del borde del frente`,
      ];
    }
    const h = (p.huecos || []).find((q) => q.tipo === 'ventana');
    if (!h) return [p.id, '', ''];
    const normalZ = p.sz <= 16;
    return [
      `${p.id} ${p.nombre.replace(/\(.*$/, '').trim()}`,
      normalZ ? `${r0(h.a1 - h.a0)} x ${r0(h.b1 - h.b0)} mm (ancho x alto)` : `${r0(h.b1 - h.b0)} x ${r0(h.a1 - h.a0)} mm (largo x alto)`,
      normalZ
        ? `esquinas R${cm.ventana.radio}; deja ${r0(h.a0)} mm a cada lado y ${r0(h.b0)} mm abajo`
        : `esquinas R${cm.ventana.radio}; empieza a ${r0(h.b0)} mm del borde que mira a la puerta trasera y a ${r0(h.a0)} mm del borde de abajo`,
    ];
  });
  const pasos = [];

  // Lo único de la cama que toca la van: los listones de pared (la pared no es recta) y, más tarde, los refuerzos de piso
  const listonesPared = por(/^Listón de pared/);
  const refuerzos = por(/^Refuerzo de piso/);
  // Variante de la base reforzada: marcos de piso y postes verticales (el riel del pasillo es el listón de las bisagras)
  const base = lay.base || null;
  const rielesPasillo = por(/^Riel del pasillo/);
  const reBisagras = /^(Listón de las bisagras|Riel del pasillo)/;
  // Los largueros cuelgan de la placa: se arman con ella. Con los postes del medio, los de la cabecera se apoyan primero en ellos
  const largueros = por(/^Larguero/);
  const largueroCab = base ? largueros.filter((q) => /\(cabecera\)/.test(q.nombre)) : [];
  const largueroPlaca = largueros.filter((q) => !largueroCab.includes(q));
  const listaIds = (ps) => ps.map((q) => q.id).join(', ');
  const madArco = por(/^Madera sobre el pasarruedas/);
  const archIzq = (cfg.van.archAltoIzq ?? cfg.van.archAlto) / 10;
  const anchoModulo = r0(cm.ancho + (portales[0] ? portales[0].sx : 15));

  pasos.push({
    id: 'cam-0',
    titulo: 'Relevar la van y probar los listones en seco',
    intro: 'La van no es recta: la pared se curva y el piso tiene altos y bajos. Antes de cortar nada, medí lo que toca la cama y probá los listones en seco. Con esas medidas se cortan las piezas, se ajustan los listones y las cajas se arman afuera, sabiendo adónde van a ir.',
    hacer: [
      `Pared izquierda: apoyá una regla recta o un nivel largo contra la pared, con su cara de arriba a ${r0(lay.yB)} mm del piso (a esa altura quedan los listones de pared, ${ids(listonesPared)} en el 3D), y medí el hueco entre la regla y la pared cada 250 mm: desde la puerta trasera hasta el pasarruedas, y después del arco. Esa es la forma que tiene que copiar cada listón.`,
      `Línea de nivel: con un láser o una manguera de nivel, marcá en la pared los ${r0(lay.yB)} mm en los dos extremos. Si el piso sube o baja, anotá cuánto: los listones de pared y los largueros de las cajas tienen que quedar a la misma altura.`,
      `Piso: apoyá la regla donde van a ir los refuerzos (${ids(refuerzos)}) y fijate si hay huecos o costillas. Las cajas se apoyan acá, así que lo que no sea plano se calza o se rellena con adhesivo de montaje.`,
      `Pasarruedas izquierdo: medí su altura real con la tapa puesta y compará con los ${archIzq} cm que usa el modelo. Si cambia, cambia la altura de la cama.`,
      `Puerta de entrada: las cajas se llevan armadas, así que medí el hueco por donde van a entrar. Cada módulo mide unos ${anchoModulo} mm de ancho y ${r0(lay.yT)} mm de alto; el de la cabecera tiene ${cm.largoCabecera} mm de largo y el del pie ${cm.largo - cm.largoCabecera} mm. Pasan de costado si hace falta.`,
      'Probá los listones en seco: con un recorte de 30 x 30 del mismo largo (o una tira de cartón) apoyalo contra la pared y marcá con lápiz donde no toca. Esa marca es lo que hay que sacar en el taller.',
      'Anotá todo en un cuaderno y sacale fotos a cada tramo de pared. Si una medida difiere más de 5 mm de la del modelo, cambiala en la pestaña Medidas antes de cortar.',
    ],
    piezas: [...f(/^Listón de pared/), ...f(/^Refuerzo de piso/)],
    tablas: [
      {
        titulo: 'Relevamiento de la van',
        cabecera: ['Qué medir', 'Dónde', 'Modelo', 'Para qué'],
        filas: [
          ['Hueco entre la regla y la pared', `Pared izquierda a ${r0(lay.yB)} mm, cada 250 mm`, 'pared recta (0 mm)', 'La forma de cada listón de pared'],
          ['Altura del pasarruedas con su tapa', 'Pared izquierda', `${archIzq} cm`, 'La altura de la cama'],
          ['Huecos bajo la regla', 'Piso, bajo cada refuerzo', 'plano', 'Cuñas y relleno bajo las cajas'],
          ['Nivel del piso de punta a punta', 'Piso, de la puerta trasera al mueble trasero', 'a nivel', 'Dejar las dos cajas a la misma altura'],
          ['Hueco de la puerta de entrada', 'Ancho y alto libres', `módulo de ${anchoModulo} x ${r0(lay.yT)} mm`, 'Que los módulos pasen armados'],
        ],
      },
    ],
    ojo: [
      'Medí con el piso despejado, sin goma ni felpudo: cualquier cosa debajo de la regla falsea las medidas.',
      'Los listones de pared son lo único de la cama que se fija a la pared. Las cajas se apoyan en el piso y se calzan: por eso la pared se mide ahora y el piso se resuelve cuando las cajas ya están en la van.',
    ],
  });

  pasos.push({
    id: 'cam-1',
    titulo: 'Cortar y rotular',
    intro: `La cama sale de contrachapado de ${t} mm y de listones de 45x45 y 30x30. Seguí el plano de «Placas y cortes».`,
    hacer: [
      'Cortá con las medidas de la tabla, ya recalculadas con lo que mediste en la van.',
      'Cortá las piezas rectas; las curvas y las ranuras se hacen después (paso siguiente).',
      `Las dos placas miden ${cm.ancho} mm de ancho. Las varillas que se extienden no se cortan aparte: son los pedazos que salen de las ranuras de su placa, y por eso no figuran en la tabla de hojas.`,
      'Rotulá cada pieza con su id (CAM-xx) en la cara que va por dentro.',
      'Los listones se cortan a la medida de la tabla de barras. El largo dice cuánto, la sección ya viene de la barra.',
    ],
    piezas: [],
    tablas: [tablaCortes(G, 'CAM-', plan, cfg)],
  });

  pasos.push({
    id: 'cam-2',
    titulo: 'Calar el peine, los calados y las esquinas',
    intro: 'Cada placa es un peine: dedos fijos y ranuras abiertas hacia el pasillo. Los pedazos que salen de las ranuras son las varillas que se extienden. Las ventanas de los costados fijos y los calados de los portales se hacen igual, con plantilla: el costado lleva una ventana cerrada y el portal un calado abierto hacia abajo, del mismo tamaño.',
    hacer: [
      `Hacé una plantilla de cartón o MDF de una ranura (esquinas del fondo R${cm.ranura.radio}) y de una ventana (esquinas R${cm.ventana.radio}). Marcá todas con la misma.`,
      pfCab && pfPie
        ? `La placa de la cabecera lleva ${pfCab.n} ranuras y la del pie ${pfPie.n}. Las ranuras empiezan a ${r0(pfCab.xl - lay.x0)} mm de la pared y las puntas de los dedos quedan a ${r0(pfCab.xs - lay.x0)} mm.`
        : 'Las ranuras salen del plano de la pieza.',
      'Taladrá un agujero de 10 mm en el fondo de cada ranura para meter la hoja de la caladora. Calá por dentro de la línea, dejando 1 a 2 mm, y terminá con fresadora y plantilla o con lija.',
      `No tires lo que sale: cada pedazo es una varilla. Recortale ${cm.luzVarilla} mm por cada lado para que corra con luz y redondeá la punta del fondo. Las varillas de una placa salen unidas por el lomo del lado del pasillo (${cm.lomoMovil} mm): es una sola pieza.`,
      `Las esquinas del lado del pasillo de las placas y del lomo llevan R${cm.radio}: son un solo círculo, así que la placa cerrada se ve como una pieza entera.`,
    ],
    piezas: [...filas(placas, cortes), ...filasVarillas(varillas), ...filas([...frentePie, ...costados, ...portales], cortes)],
    tablas: [tablaPeine, { titulo: 'Ventanas y calados', cabecera: ['Pieza', 'Medida', 'Radio y margen'], filas: ventanas }],
    ojo: [
      'La medida de las ranuras se pierde fácil con la caladora. Calá primero una en un recorte y probala antes de cortar la placa.',
      'Los dedos fijos son angostos y se parten si la caladora se desvía: usá hoja fina y avanzá despacio.',
    ],
  });

  pasos.push({
    id: 'cam-5',
    titulo: 'Preparar los listones de pared en el taller',
    intro: `Los ${listonesPared.length} listones de pared (${ids(listonesPared)}) son lo único de la cama que se fija a la pared, y la pared no es recta. Se ajustan a ella en el taller antes de atornillar nada.`,
    hacer: [
      'Cortá cada listón unos 20 mm más largo y apoyalo contra una regla, calzado con tacos del tamaño del hueco más grande que mediste.',
      'Pasá la forma de la pared al listón: con un compás abierto al hueco más grande, o con un trozo de lápiz, dibujá en el listón el contorno que marca la pared. Es el borde que va a quedar contra la pared.',
      'Sacá el sobrante con cepillo o lija hasta la línea. Probalo en la van contra la pared y repetí hasta que apoye parejo en todo su largo.',
      'Recién entonces cortá a la medida final (el largo está en la tabla de barras) y rotulá cada listón con su id y la cara que va contra la pared.',
      `La cara de arriba del listón tiene que quedar a ${r0(lay.yB)} mm del piso. Su altura se ajusta al final, cuando las cajas ya estén en la van: por eso todavía no se fija a la pared.`,
    ],
    piezas: f(/^Listón de pared/),
    ojo: [
      'Si el hueco pasa de unos 8 mm, no lo cepilles de más: rellená con tacos de madera pegados o con adhesivo de montaje, porque un listón de 30 mm perdería sección justo donde apoya la placa.',
      'Si el listón sigue una pared muy curva, cortalo en tramos más cortos que sigan la curva en vez de forzarlo.',
    ],
  });

  if (base) {
    const rP = por(/^Riel del pie/)[0];
    const rC = por(/^Riel de la cabecera/)[0];
    const lP = por(/^Listón de piso del pie/)[0];
    const vg = por(/^Viga del medio/)[0];
    const rielPiePas = rielesPasillo.find((q) => /del pie/.test(q.nombre));
    const rielCabPas = rielesPasillo.find((q) => /de la cabecera/.test(q.nombre));
    const refPie = por(/^Refuerzo de piso del módulo del pie/);
    const refCab = por(/^Refuerzo de piso del módulo de la cabecera/);
    const largo = (q) => (q ? r0(q.sz) : 0);
    pasos.push({
      id: 'cam-11',
      titulo: 'Marcos de piso: la base de cada módulo',
      intro: 'Cada módulo se arma sobre un marco de piso de listones de 45 x 45. Es la base de todo lo demás: se arma primero, sobre una superficie plana, y tiene que quedar bien a escuadra. Los refuerzos de piso son los dos lados que cruzan; los rieles son los dos lados largos.',
      hacer: [
        `Marco del pie: los refuerzos ${refPie.map((q) => q.id).join(' y ')} cruzados, y entre ellos dos rieles de ${largo(rP)} mm: el del pasillo (${rielPiePas ? rielPiePas.id : ''}) y el de la cara del pasarruedas (${rP ? rP.id : ''}), que queda a ${rP ? r0(rP.x) : ''} mm de la pared de la van. Los rieles van de testa contra los refuerzos: cola y 2 tornillos 4x80 por punta, atravesando el refuerzo.`,
        lP ? `Listón contra la pared (${lP.id}, ${largo(lP)} mm): sale del refuerzo ${refPie[0] ? refPie[0].id : ''} y llega hasta donde arranca el pasarruedas, a ${r0(lP.x)} mm de la pared. Cola y 2 tornillos 4x80 por la cara del refuerzo.` : 'El pasarruedas empieza pegado al módulo del pie: no hay listón contra la pared.',
        `Marco de la cabecera: los refuerzos ${refCab.map((q) => q.id).join(' y ')} y dos rieles: el del pasillo (${rielCabPas ? rielCabPas.id : ''}, ${largo(rielCabPas)} mm) y el de la cara del pasarruedas (${rC ? rC.id : ''}, ${largo(rC)} mm), que arranca donde termina el pasarruedas y llega hasta ${refCab[refCab.length - 1] ? refCab[refCab.length - 1].id : ''}. Del lado del pasarruedas la caja de la rueda hace de segundo riel.`,
        vg ? `Viga del medio (${vg.id}, ${r0(vg.sx)} mm): va entre los dos rieles de la cabecera, a ${r0(vg.z)} mm de la puerta trasera, justo en la mitad de los largueros. Cola y 2 tornillos 4x80 por punta.` : 'La cabecera es corta: no lleva viga del medio.',
        'Medí las dos diagonales de cada marco: tienen que dar lo mismo, con un par de milímetros de diferencia a lo sumo. Si no, empujá una esquina antes de que seque la cola.',
        'Las escuadras de chapa que pongas en las esquinas sirven solo para sostener mientras seca la cola: la unión la hacen la cola y los tornillos. Sacalas al final si querés la base solo de madera.',
      ],
      piezas: [...f(/^Refuerzo de piso/), ...f(/^Riel/), ...f(/^Listón de piso del pie/), ...f(/^Viga del medio/)],
      ojo: [
        'El riel del pasillo ocupa el lugar del listón de las bisagras de antes: es el mismo listón, de 45 x 45 y al piso. Ahí se atornillan después las bisagras de cazoleta de las puertas.',
        'Los rieles de la cara del pasarruedas quedan 5 mm separados de la caja del modelo. Medí la caja de verdad y, si cambia, ajustá la posición del riel.',
        'Los marcos se apoyan en el piso y no se fijan todavía: se fijan a la van con los refuerzos, cuando los módulos ya están adentro.',
      ],
    });

    const pp = (re) => por(re).map((q) => q.id).join(' y ');
    pasos.push({
      id: 'cam-12',
      titulo: 'Postes verticales: la fortaleza',
      intro: 'Del marco de piso salen postes verticales de 30 x 30 que sostienen los listones de pared y los largueros. Así la cama no cuelga de la pared ni descansa en el piso de la van: se sostiene sola, sobre su propio marco.',
      hacer: [
        `Esquinas del pie: ${pp(/^Poste de la esquina del pie/)} (sobre el refuerzo del frente, bajo el extremo del listón de pared)${por(/^Poste del pie contra el pasarruedas/).length ? ` y ${pp(/^Poste del pie contra el pasarruedas/)} (sobre el listón contra la pared, pegado a la caja del pasarruedas)` : ''}. Miden ${r0(por(/^Poste de la esquina del pie/)[0].sy)} mm.`,
        `Esquinas de la cabecera: ${pp(/^Poste de la esquina de la cabecera/)} (sobre el refuerzo de la tapa, bajo el otro extremo del listón de pared)${por(/^Poste de la cabecera contra el pasarruedas/).length ? ` y ${pp(/^Poste de la cabecera contra el pasarruedas/)} (pegado al final de la caja del pasarruedas; apoya directo en el piso y mide ${r0(por(/^Poste de la cabecera contra el pasarruedas/)[0].sy)} mm)` : ''}.`,
        `Junto al panel central: ${pp(/^Poste del pie junto al panel/)} y ${pp(/^Poste de la cabecera junto al panel/)}, uno de cada lado, pegados al panel y a la caja del pasarruedas, sobre los refuerzos de piso. Son los únicos que llegan hasta la placa (${r0(por(/^Poste del pie junto al panel/)[0].sy)} mm).`,
        por(/^Poste del medio/).length ? `En el medio de la cabecera: ${pp(/^Poste del medio/)}, sobre la viga, bajo los largueros de apoyo y de las puntas. Evitan que esos largueros de ${r0(por(/^Larguero de apoyo \(cabecera\)/)[0].sz)} mm se combén.` : 'La cabecera no lleva postes del medio.',
        `Pegá cada poste en su base y atornillalo con 2 tornillos 4x50 en diagonal. Los que tocan la caja del pasarruedas van además atornillados a ella (2 tornillos cada uno).`,
        largueroCab.length
          ? `Largueros de la cabecera (${listaIds(largueroCab)}, ${r0(largueroCab[0].sz)} mm): apoyalos en el piso del taller, sobre los dos postes del medio, y atornillalos a ellos desde arriba (2 tornillos 4x50 por poste, con cola). Quedan a ${r0(largueroCab[0].x)} mm y a ${r0(largueroCab[1] ? largueroCab[1].x : largueroCab[0].x)} mm de la pared izquierda y sus puntas quedan libres: la placa los termina de sostener.`
          : 'La cabecera es corta: sus largueros se arman con la placa.',
        `Los listones de pared (${ids(listonesPared)}) se apoyan después sobre estos postes, en el paso de llevar los módulos a la van: se atornillan desde arriba, 2 tornillos 4x50 por poste, antes de poner las placas.`,
        `Todos los postes terminan a ${r0(base.yLst)} mm del piso (cara de abajo de los listones y de los largueros), salvo los dos de junto al panel, que llegan a ${r0(lay.yB)} mm y sostienen la placa.`,
      ],
      piezas: [...f(/^Poste/), ...filas(largueroCab, cortes)],
      ojo: [
        'Comprobá con escuadra y nivel que cada poste esté vertical antes de que seque la cola: un poste torcido sube o baja el listón que sostiene.',
        'Cortá los postes todos a la misma medida y probá cada uno en su lugar: si el piso del taller no es plano, la altura real puede cambiar unos milímetros.',
        `El poste ${por(/^Poste de la cabecera contra el pasarruedas/)[0] ? por(/^Poste de la cabecera contra el pasarruedas/)[0].id : ''} apoya en el piso porque no hay listón de piso debajo. Si querés darle base, sumá un listón de 45 x 45 contra la pared, entre el pasarruedas y el refuerzo de la tapa, como el del pie.`,
      ],
    });
  }

  pasos.push({
    id: 'cam-4',
    titulo: 'Cajas de los dos módulos, armadas afuera',
    intro: `La cama son dos módulos: el del pie (${cm.largo / 10 - cm.largoCabecera / 10} cm) y el de la cabecera (${cm.largoCabecera / 10} cm). Cada uno es una caja abierta con un costado hacia el pasillo, y entre los dos llenan los ${cm.largo / 10} cm de la cama. Se arman en el taller, sobre una mesa plana, y se llevan armados a la van.`,
    hacer: [
      base
        ? `Los refuerzos de piso (${ids(refuerzos)}) ya están armados en los marcos de piso, con sus postes (pasos anteriores). Las paredes de la caja se pegan contra ellos.`
        : `Refuerzos de piso (${ids(refuerzos)}, dos por módulo): son listones de 45x45 que quedan abajo y sostienen las paredes de la caja. Apoyalos en la mesa: no se pegan al piso de la van, van con la caja. Esquivan el pasarruedas.`,
      'Módulo del pie: frente (con ventana) y panel central. Cola y 4x40 contra los refuerzos.',
      'Módulo de la cabecera: panel central y la guía, que cierra el extremo contra el frente del mueble trasero.',
      `Alturas: el frente del pie y la guía llegan a ${lay.yT} mm, a ras de la superficie donde dormís; el panel central llega a ${lay.yB} mm, justo bajo las placas.`,
      `Costados del pasillo (${ids(costados)}): son FIJOS. Van de pie contra el frente del pie, el panel central y la guía (cola y 4x40 desde afuera, y a la punta de los refuerzos). Miden ${r0(lay.yCostado - 5)} mm de alto y quedan 5 mm sobre el piso. No llegan hasta la placa: los listones de las correderas pasan por encima con ${r0(lay.yB - 30 - lay.yCostado)} mm de luz.`,
      'Los largueros no se arman acá: no apoyan en la caja, cuelgan de la placa (se arman con ella, en el paso de las placas).',
      'Todo a escuadra: medí las dos diagonales de cada caja y que den lo mismo. Pegá cada pieza contra su refuerzo y atornillá a través del refuerzo.',
    ],
    piezas: [...(base ? [] : f(/^Refuerzo de piso/)), ...filas(frentePie, cortes), ...f(/^Panel central/), ...f(/^Guía de la cabecera/), ...filas(costados, cortes)],
    ojo: [
      'El panel central se acorta para esquivar el pasarruedas: probalo en seco contra el arco antes de pegar.',
      'Cada caja se sostiene con el frente, el panel central, la guía y los refuerzos: revisá que no se abra ni se deforme antes de seguir. Una caja torcida no va a apoyar bien en el piso de la van.',
    ],
  });

  pasos.push({
    id: 'cam-7',
    titulo: 'Puertas de los costados',
    intro: 'Cada ventana la cierra una puerta que baja con bisagras en el borde de abajo (como en las fotos de referencia): dos puertas hacia el pasillo y una en el frente del pie, hacia la puerta trasera. Las tres cuelgan de piezas FIJAS de la caja (los costados fijos, sus listones y el refuerzo de piso) y nunca quedan en el aire: la cama se extiende y las puertas se quedan donde están. Atrás queda el hueco de guardado: no hay cajones ni correderas.',
    hacer: [
      base
        ? `Riel del pasillo (${ids(rielesPasillo)}): ya está puesto en el marco de piso, contra la cara de adentro del costado fijo y entre los dos refuerzos de su módulo. Hace de listón de las bisagras: las cazoletas se atornillan a su cara del pasillo. Su cara de arriba queda a ${r0(cfg.cama.ventana.apoyoCajon)} mm del piso, apenas sobre el borde de abajo de la ventana (${r0(cfg.cama.ventana.zocalo)} mm): la puerta lo pasa por adelante.`
        : `Listón de las bisagras (${ids(por(/^Listón de las bisagras/))}): va fijo en la caja, contra la cara de adentro del costado fijo, entre los dos refuerzos de piso de su módulo. Apoyalo de testa contra cada refuerzo, pegalo y atornillalo desde el refuerzo. Su cara de arriba queda a ${r0(cfg.cama.ventana.zocalo)} mm del piso, a ras del borde de abajo de la ventana del costado.`,
      'Cazoletas: broca Forstner de 35 mm, 12 mm de profundidad (con tope), con el centro a 22,5 mm del canto de la bisagra. Probá antes en un recorte. Son 3 bisagras en la puerta de la cabecera, 2 en la del pie y 2 en la del frente del pie.',
      'Poné cada puerta de costado en la ventana del costado fijo, con 3 mm de luz a cada lado, con las bisagras en el borde de abajo y atornilladas al listón. Cerrada, el portal queda delante: la puerta sale por su calado de abajo.',
      `Puerta del frente del pie (${ids(por(/^Puerta del frente del pie/))}): entra en la ventana del frente con 3 mm de luz. Sus bisagras se atornillan al refuerzo de piso que tiene detrás (${ids(por(/^Refuerzo de piso del módulo del pie \(frente\)/))}), que llega justo hasta su borde de abajo. Baja hacia la puerta trasera de la van.`,
      'Agarradera: el calado de la puerta es la escotadura para el dedo, a 18 mm del borde de arriba. El botón push va debajo y traba la puerta cerrada.',
      'Probá abrir y cerrar cada puerta. Baja hasta quedar horizontal y apoya o se frena con una cinta o un tope. Cuando más adelante pongas el portal (paso de las varillas), volvé a probarla: con la cama cerrada pasa por el calado del portal y con la cama extendida el portal ya no está y la puerta queda libre bajo la extensión.',
    ],
    piezas: [...filas(por(/^Puerta del (módulo|frente)/), cortes), ...(base ? [] : f(reBisagras))],
    tablas: [tablaBotones(data, G)],
    ojo: [
      base
        ? 'Las bisagras de cazoleta traen una placa de unos 35 a 40 mm: el riel de 45 x 45 le da lugar de sobra. Comprá una bisagra y probala igual.'
        : 'Las bisagras de cazoleta traen una placa de unos 35 a 40 mm: el listón es de 30 x 30. Comprá una bisagra y probala; si no entra, usá un listón de 45 x 45 y subí el zócalo de la ventana.',
      `Abierta, la puerta llega a ${r0(por(/^Puerta del módulo de la cabecera/)[0]?.sy || 0)} mm hacia el pasillo y queda unos ${r0(cfg.cama.ventana.zocalo)} mm sobre el piso: sostenela con una cinta, un tope o un calce para que no cuelgue.`,
      'El eje de giro está del lado de afuera del canto de abajo, para que la esquina de abajo no baje y no roce el zócalo. Una bisagra de cazoleta lo deja unos milímetros más adentro: probá una muestra y, si roza, redondeá la esquina de abajo de la puerta (R5) o bajá el zócalo 3 mm. También sirve una bisagra de piano por afuera.',
      `La puerta del frente del pie abierta se extiende unos ${r0(por(/^Puerta del frente del pie/)[0]?.sy || 0)} mm hacia atrás: se usa con la puerta trasera de la van abierta.`,
    ],
  });

  pasos.push({
    id: 'cam-10',
    titulo: 'Llevar los módulos a la van y fijarlos',
    intro: 'Con las dos cajas armadas y con sus puertas, se llevan a la van y se apoyan en el piso. Recién ahí se fijan los listones de pared, a la altura de la cara de arriba del panel central. Las placas, los largueros y las varillas se arman después, ya con las cajas en su lugar.',
    hacer: [
      'El mueble trasero tiene que estar ya en su lugar: la guía de la cabecera cierra contra su frente. Entrá primero el módulo de la cabecera y después el del pie.',
      'Apoyá cada caja en el piso con los costados fijos hacia el pasillo. Probá que cada caja esquive el pasarruedas y que las dos queden pegadas entre sí.',
      `Nivelá: apoyá un nivel sobre la cara de arriba del panel central y de la guía y calzá con cuñas bajo los refuerzos hasta que quede a ${r0(lay.yB)} mm del piso, en la línea que marcaste en la pared, y las dos cajas coincidan.`,
      `Fijá cada caja al piso a través de los refuerzos (${ids(refuerzos)}): adhesivo de montaje, dos tornillos por refuerzo y butilo en cada agujero. Cuidado con el largo: el refuerzo mide ${sh} mm de alto, y un tornillo de 25 mm no llega al piso. Con un listón de piso de 30 mm de alto, el tornillo tiene que medir al menos ${sh + 25} mm (5x70).`,
      `Listones de pared (${ids(listonesPared)}): con las cajas ya niveladas, apoyalos contra la pared${base ? ', sobre los postes,' : ','} a ras de la cara de arriba del panel central (${r0(lay.yB)} mm), comprobá con la regla y fijalos con adhesivo de montaje y los tornillos o remaches que correspondan en ese punto de la chapa.`,
    ],
    piezas: f(/^Listón de pared/),
    ojo: [
      'El modelo trae tornillos de 25 mm, que solo sirven si el refuerzo mide menos de 25 mm de alto. Medí el piso antes de comprar los tornillos.',
      'No aprietes un listón contra la pared hasta cerrar un hueco grande: lo deformás. Si queda separado, rellená con adhesivo o un taco.',
    ],
  });

  pasos.push({
    id: 'cam-8',
    titulo: 'Placas de la plataforma',
    intro: `Las dos placas se apoyan en el panel central, en la guía, en el frente y en los listones de pared (y en el pasarruedas), y se pueden levantar para llegar al piso. Los largueros (${listaIds(largueroPlaca)}) no apoyan en el piso: cuelgan de la placa, por debajo, y le dan rigidez y apoyo a las varillas.`,
    hacer: [
      madArco.length
        ? `Pegá con cola y peso encima la madera de ${madArco[0].sy} mm (${madArco[0].id}, ${madArco[0].sx} x ${madArco[0].sz} mm) sobre la tapa de la caja del pasarruedas izquierdo, a ras de sus bordes. Alcanza con un retazo.`
        : 'Pegá la madera sobre la tapa de la caja del pasarruedas izquierdo.',
      `El pasarruedas izquierdo, con su tapa, llega a ${(cfg.van.archAltoIzq ?? cfg.van.archAlto) / 10} cm; con la madera de ${cfg.materiales.fina.t} mm encima y la placa de ${t} mm, la cama queda a ${cm.plataforma / 10} cm. La placa lleva un corte en esa zona para que pase el arco real; todavía no está dibujado en la app.`,
      'Apoyá la placa del pie y la de la cabecera: dejan 3 mm de luz entre ellas.',
      `Largueros (${listaIds(largueroPlaca)}): quedan a ras de la cara de abajo de la placa, los de apoyo a ${r0(por(/^Larguero de apoyo \(pie\)/)[0].x)} mm de la pared izquierda de la van y los de las puntas a ${r0(por(/^Larguero de las puntas \(pie\)/)[0].x)} mm. Lo más cómodo es dar vuelta cada placa sobre la mesa, pegarles los largueros por debajo y atornillarlos desde arriba, y apoyar el conjunto en la caja. Dejá 3 mm de luz contra los listones de las correderas.${largueroCab.length ? ` Los largueros de la cabecera (${listaIds(largueroCab)}) ya están sobre los postes del medio: bajá la placa sobre ellos.` : ''}`,
      'Atornillá desde arriba solo los dedos y el borde fijo, con tornillos avellanados 4x40 a los largueros y listones. Avellaná la cabeza para que no moleste el colchón.',
      'Las varillas se deslizan por encima de los largueros y del borde del pasarruedas: pegales cinta de teflón (PTFE) en la cara de arriba antes de armar las varillas, en el paso siguiente.',
    ],
    piezas: [...filas(madArco, cortes), ...filas(placas, cortes), ...filas(largueroPlaca, cortes)],
    ojo: [
      base
        ? 'El peso baja así: colchón y varillas, a la placa y los largueros, a los postes, a los marcos de piso y al piso. Por el lado de la pared apoya además en el pasarruedas.'
        : 'El peso baja así: colchón y varillas, a la placa y los largueros, al panel central, la guía y el frente (por el lado de la pared, a los listones y al pasarruedas) y de ahí al piso. Los largueros solos no llegan a ningún apoyo: los sostiene la placa.',
    ],
  });

  pasos.push({
    id: 'cam-6',
    titulo: 'Varillas extensibles',
    intro: `Las varillas de cada placa salen hacia el pasillo y agrandan la cama de ${cm.ancho / 10} a ${(cm.ancho + cm.extension) / 10} cm. Quedan intercaladas con los dedos fijos de la placa.`,
    hacer: [
      'Las placas y los largueros ya están puestos: las varillas entran en las ranuras de cada placa con la luz de cada lado y apoyan sobre los largueros. Probá que corran antes de poner el colchón.',
      `Cada juego de varillas sale de la placa unido por su lomo. Pegá el listón de unión (${ids(por(/^Listón de unión de las varillas/))}) por debajo, a ${r0(por(/^Listón de unión de las varillas \(pie\)/)[0].x)} mm de la pared, y atornillá cada varilla desde arriba con dos tornillos avellanados.`,
      `Correderas de carga de 500 mm (100 kg) de bajo perfil, de no más de ${cm.alturaCorredera} mm de alto: una a cada lado de cada juego de varillas, la parte que se mueve va al listón de la corredera (${ids(por(/^Listón de la corredera/))}), que acompaña a las varillas, y la parte fija a la caja.`,
      'Las varillas no se atornillan a la placa: solo cuelgan de las correderas y apoyan sobre los largueros.',
      `Portales (${ids(portales)}): son una U invertida de la altura de la cama, con dos patas y un travesaño arriba. Van por afuera del costado fijo y salen con la cama. Apoyá cada portal contra las puntas de los dos listones de las correderas de su módulo (cada listón termina contra la cara de adentro del portal, a la altura del travesaño) y atornillalo a ellos y al canto del lomo móvil, uno cada 150 mm. Tiene que quedar a ras de las varillas (${lay.yT} mm) y 5 mm sobre el piso. Cerrada, la cama suma ${r0(portales[0] ? portales[0].sx : 15)} mm de ancho por el portal.`,
      'Cada juego lleva un retén para que no salga solo al frenar y una agarradera embutida en el borde del lomo.',
      `Probalas con peso: tienen que correr enteras y quedar firmes abiertas (${cm.extension} mm de extensión).`,
    ],
    piezas: [...filasVarillas(varillas), ...f(/^Listón de la corredera/), ...f(/^Listón de unión de las varillas/), ...filas(portales, cortes)],
    ojo: [
      `Esto depende de la corredera que compres: comprala antes de cortar y verificá la altura real. Tiene que entrar en el listón de 30 x 30 (${cm.alturaCorredera} mm de alto como máximo).`,
      `Los portales pesan unos kilos y cuelgan solo del lomo y de los listones. Sus patas quedan 5 mm sobre el piso: apoyan recién cuando la punta flexa. Si querés apoyo real, pegales un deslizador de fieltro o teflón en la base de las patas.`,
      'Atornillar contra el canto del lomo (15 mm) es un empalme de testa: usá cola, taladro guía y tornillos de 40 mm, y probalo con peso. Si no aguanta, sumá escuadras de acero por adentro de las patas.',
      `Las correderas de 500 mm tienen que recorrer ${cm.extension} mm: si recorren menos, la cama abierta queda más angosta que ${(cm.ancho + cm.extension) / 10} cm.`,
      'Abiertas, las varillas quedan en voladizo (solo las sostienen las correderas): probalas con el peso de dos personas sentadas en el borde. Si flexionan, sumá una pata plegable o una traba en el borde del pasillo.',
    ],
  });

  pasos.push({
    id: 'cam-9',
    titulo: 'Unir al mueble trasero y revisar',
    intro: 'La cama termina contra el frente del módulo eléctrico del mueble trasero.',
    hacer: [
      'Atornillá la guía de la cabecera al montante y al travesaño del frente del mueble trasero con tornillos 4x50, no a las puertas ni al frente fijo.',
      'Escuadras L en el listón de pared del pie, a la pared izquierda (2 tornillos autoperforantes o remaches).',
      'Probá las dos puertas y las dos extensiones abiertas y cerradas. Revisá que las varillas abiertas no choquen con el mueble derecho.',
      'Sentate y acostate con peso, con la cama cerrada y abierta: nada tiene que crujir.',
    ],
    piezas: [],
  });

  return {
    grupo: G,
    titulo: 'Cama',
    resumen: [
      `Cama de ${cm.largo / 10} cm de largo y ${cm.ancho / 10} cm de ancho, a ${cm.plataforma / 10} cm del piso, que se agranda a ${(cm.ancho + cm.extension) / 10} cm con las varillas.`,
      `Son dos módulos: el del pie (${cm.largo / 10 - cm.largoCabecera / 10} cm) y el de la cabecera (${cm.largoCabecera / 10} cm). Cada placa es un peine y sus varillas salen de las ranuras. Cada módulo tiene una puerta que baja en la ventana del costado fijo.`,
      'Los costados del pasillo con sus puertas son fijos. Los portales (una U invertida por módulo) salen junto con las varillas y los listones de las correderas y son la base de la extensión.',
      'Se apoya en el piso (refuerzos), en la pared izquierda (listones) y en el frente del mueble trasero.',
      base
        ? 'El peso baja por la placa y los largueros a los postes, de ahí a los marcos de piso y al piso; por el lado de la pared apoya además en el pasarruedas.'
        : 'El peso baja por la placa al panel central, la guía y el frente, a los listones de pared y al pasarruedas; los largueros cuelgan de la placa y no llegan al piso solos.',
      ...(base ? ['Base reforzada: cada módulo se arma sobre un marco de piso de listones de 45 x 45 y de ahí salen postes verticales hasta los listones de pared y los largueros, así la cama se sostiene sola.'] : []),
      'Se arma entera afuera, módulo por módulo, y se lleva a la van: lo único que se ajusta a la van son los listones de pared.',
    ],
    lista: listaDe(data, G),
    pasos,
    esperar: [
      'Medidas reales de la van (pared, piso, pasarruedas y puerta de entrada): se toman en el primer paso, antes de cortar.',
      'Altura del listón del piso (largo de los tornillos de los refuerzos).',
      `Correderas de carga de 500 mm de bajo perfil (máximo ${cm.alturaCorredera} mm de alto) y comprobadas contra el recorrido (${cm.extension} mm).`,
      'Prueba de flexión de las varillas abiertas con peso real, antes de cortar las placas definitivas.',
      'Fresadora o plantilla para las curvas, y una prueba con un recorte antes de cortar las placas.',
    ],
  };
}

// ---------- Tutorial del mueble derecho ----------
function derecho(data, plan, cfg, e3, cortes) {
  const G = 'Mueble derecho';
  const t = cfg.materiales.estructura.t;
  const por = (re) => data.partes.filter((p) => p.grupo === G && re.test(p.nombre));
  const f = (re) => filas(por(re), cortes);
  const cajones = cajonesDe(data, G);
  const de = cfg.derecho;
  // Sin la sección de la mesa el mueble termina en la división: no hay segunda puerta ni mesa plegable
  const conMesa = de.moduloMesa !== false;
  const pasos = [];

  pasos.push({
    id: 'der-1',
    titulo: 'Cortar y rotular',
    intro: `Todo sale del contrachapado de ${t} mm, salvo el fondo de la alacena y los pisos de los cajones, que son de ${cfg.materiales.fondo.t} mm.`,
    hacer: [
      'Cortá y rotulá cada pieza con su id (DER-xx).',
      conMesa ? 'Las tres piezas del costado de pared van por separado porque esquivan el pasarruedas: no las unas.' : 'Las dos piezas del costado de pared van por separado porque esquivan el pasarruedas: no las unas.',
    ],
    piezas: [],
    tablas: [tablaCortes(G, 'DER-', plan, cfg)],
  });

  pasos.push({
    id: 'der-2',
    titulo: 'Caja baja: panel trasero, costados y bases',
    intro: `El mueble mide ${de.profundidad} mm de profundidad y ${de.largo} mm de largo. Se apoya sobre el pasarruedas derecho y contra la pared.`,
    hacer: [
      'Parate el panel trasero alto contra el cierre trasero de la van, a escuadra.',
      conMesa ? 'Pegá los tres tramos del costado de pared contra la pared derecha (trasero, sobre el pasarruedas y delantero) y fijalos con escuadras L.' : 'Pegá los dos tramos del costado de pared contra la pared derecha (trasero y sobre el pasarruedas) y fijalos con escuadras L.',
      conMesa ? 'Bases: una grande hasta el pasarruedas y dos tramos chicos detrás de él. El piso de los cajones apoya sobre el pasarruedas, con fieltro de 5 mm.' : 'Bases: una grande hasta la división y un tramo chico detrás del pasarruedas. El piso de los cajones apoya sobre el pasarruedas, con fieltro de 5 mm.',
      conMesa ? 'División entre módulos (la que separa cajones de la puerta) y el estante del módulo de la puerta. Todo con cola y 4x40 por los cantos.' : 'División de adelante (cierra el mueble del lado del pasillo, sin segundo módulo). Va con cola y 4x40 por los cantos.',
    ],
    piezas: [...f(/^Panel trasero alto/), ...f(/^Costado/), ...f(/^Base/), ...f(/^Piso de los cajones/), ...f(/^División/), ...f(/^Estante del módulo/)],
    ojo: ['La base queda a 80 mm del piso: apoyala en dos listones de recorte (de unos 80 mm de alto) y fijala con escuadras a los costados.'],
  });

  pasos.push({
    id: 'der-3',
    titulo: conMesa ? 'Mesadas' : 'Mesada',
    intro: conMesa ? 'La mesada de cajones y la tapa del módulo de la mesa cierran arriba. La mesa plegable se agrega más abajo.' : 'La mesada de cajones cierra el mueble arriba.',
    hacer: [
      'Mesada de cajones: sobre los costados y la división, atornillada desde arriba.',
      ...(conMesa ? ['Tapa del módulo de la mesa: al nivel de la mesada de la puerta, cola y 4x40 a los cantos.'] : []),
    ],
    piezas: [...f(/^Mesada de cajones/), ...f(/^Tapa del módulo de la mesa/)],
  });

  pasos.push({
    id: 'der-4',
    titulo: 'Marcos de los frentes',
    intro: conMesa ? 'Dos marcos: el de los cajones (con un frente ciego abajo que tapa el pasarruedas) y el del módulo de la puerta.' : 'Un solo marco: el de los cajones, con un frente ciego abajo que tapa el pasarruedas.',
    hacer: [
      'Montantes y travesaños con cola y 4x25 (los 4x40 atraviesan 15 mm).',
      'El frente ciego bajo los cajones tapa el pasarruedas: va fijo, sin botón.',
      conMesa ? 'Pegá cada marco a los cantos del mueble y atornillá desde adentro.' : 'Pegá el marco a los cantos del mueble y atornillalo desde adentro.',
    ],
    piezas: [...f(/^Frente de cajones - /), ...f(/^Frente ciego/), ...f(/^Frente del módulo de la mesa - /)],
  });

  pasos.push({
    id: 'der-5',
    titulo: 'Cajones y correderas',
    intro: 'Dos cajones, uno sobre otro, que se tiran hacia el pasillo.',
    hacer: [
      'Cada caja: laterales, trasera, piso de 9 mm y una delantera de 15 mm.',
      'Correderas de 350 mm a ras del borde de adelante, a la altura de la tabla.',
      'Frente: ponelo con 2 mm de luz y atornillalo a la delantera desde adentro, cuatro tornillos 4x25.',
    ],
    piezas: cajones.flatMap((c) => filas(c.piezas, cortes)),
    tablas: [tablaCajones(cajones)],
  });

  pasos.push({
    id: 'der-6',
    titulo: 'Alacena',
    intro: 'Una alacena arriba de los cajones, contra la pared, con una puerta hacia el pasillo.',
    hacer: [
      'Fondo de 9 mm contra la pared derecha, base, tapa y lateral delantero con cola y 4x40.',
      'Estante a media altura sobre dos soportes.',
      'Atornillá la alacena a la pared con escuadras L (remaches o autoperforantes).',
    ],
    piezas: f(/^Alacena - /),
  });

  pasos.push({
    id: 'der-7',
    titulo: conMesa ? 'Puertas, bisagras y botones' : 'Puerta, bisagras y botones',
    intro: conMesa ? 'La puerta del módulo de la mesa y la de la alacena llevan dos bisagras cada una, más un botón push.' : 'La puerta de la alacena lleva dos bisagras y un botón push.',
    hacer: [
      'Cazoleta 35 mm, 12 mm de profundidad, centro a 22,5 mm del canto.',
      conMesa ? 'Dos bisagras por puerta, a 100 mm de cada punta (60 mm en la alacena, que es baja).' : 'Dos bisagras, a 60 mm de cada punta (la alacena es baja).',
      'Botones push del diámetro de la ficha. Las medidas van en la tabla.',
    ],
    piezas: [...f(/^Puerta del módulo/), ...f(/^Alacena - puerta/)],
    tablas: [tablaBotones(data, G)],
    ojo: ['Los montantes de 15 mm son muy angostos para la placa de la bisagra. Probá una antes de comprar todas.'],
  });

  if (conMesa) pasos.push({
    id: 'der-8',
    titulo: 'Mesa plegable',
    intro: 'La tapa de la mesa se abre hacia el centro de la van y queda al nivel de la tapa del módulo.',
    hacer: [
      'Bisagra de piano de 1000 mm entre la tapa y el frente del módulo.',
      'Par de soportes plegables: sostienen la tapa abierta.',
      'Pasador o cierre para la mesa plegada.',
    ],
    piezas: f(/^Tapa de la mesa/),
  });

  pasos.push({
    id: 'der-9',
    titulo: 'Fijar a la van y revisar',
    intro: 'Todo el mueble queda fijo al piso, a la pared derecha y al cierre trasero.',
    hacer: [
      'Escuadras L entre la base y el piso (tornillos a los listones del piso, con butilo).',
      'Escuadras L al costado de pared y al fondo de la alacena, con remaches o autoperforantes.',
      conMesa ? 'Probá cajones, puertas y la mesa abierta y cerrada.' : 'Probá los cajones y la puerta de la alacena.',
      conMesa ? 'Revisá que la cama abierta no choque con la mesa abierta.' : 'Dejá libre el hueco de adelante: ahí van las piernas de quien use la caja del inodoro.',
    ],
    piezas: [],
  });

  return {
    grupo: G,
    titulo: 'Mueble derecho',
    resumen: [
      conMesa
        ? `Mueble contra la pared derecha: ${de.largo} mm de largo y ${de.profundidad} mm de profundidad, con dos cajones, un módulo con puerta, alacena arriba y una mesa plegable.`
        : `Mueble contra la pared derecha: ${data.layout.derecho.zZ - data.layout.derecho.zA} mm de largo y ${de.profundidad} mm de profundidad, con dos cajones y una alacena arriba. Sin la sección de la mesa: ese hueco queda libre delante de la caja del inodoro.`,
      'Apoya sobre el pasarruedas derecho y esquiva el arco.',
    ],
    lista: listaDe(data, G),
    pasos,
    esperar: ['Altura del listón del piso.', 'Bisagras compradas y probadas contra el contrachapado.'],
  };
}

// ---------- Tutorial de la caja del inodoro ----------
function cajaInodoro(data, plan, cfg, e3, cortes) {
  const G = 'Caja del inodoro';
  const t = cfg.materiales.estructura.t;
  const por = (re) => data.partes.filter((p) => p.grupo === G && re.test(p.nombre));
  const f = (re) => filas(por(re), cortes);
  const ly = data.layout.inodoro;
  const ino = cfg.inodoro;
  const q = cfg.equipos.inodoro;
  const pasos = [];

  pasos.push({
    id: 'ino-1',
    titulo: 'Cortar y rotular',
    intro: `La caja es de contrachapado de ${t} mm: una base, cuatro paredes y la tapa del asiento. Por fuera mide ${fmt(ly.sx)} x ${fmt(ly.sz)} mm y ${fmt(ly.alto)} mm de alto.`,
    hacer: [
      'Cortá y rotulá cada pieza con su id (INO-xx).',
      `Antes de cortar medí el inodoro real: la caja da ${ino.luz} mm de aire por lado y ${q.x} x ${q.z} mm de base. Si el tuyo mide distinto, cambiá las medidas en la configuración.`,
    ],
    piezas: [],
    tablas: [tablaCortes(G, 'INO-', plan, cfg)],
  });

  pasos.push({
    id: 'ino-2',
    titulo: 'Base y paredes',
    intro: `Las cuatro paredes apoyan sobre la base y el inodoro entra por arriba: adentro quedan ${fmt(ly.sx - 2 * t)} x ${fmt(ly.sz - 2 * t)} mm y ${fmt(ly.altoInt)} mm de alto.`,
    hacer: [
      'Base apoyada en el piso. Los dos costados van a los lados y la pared de adelante y la de atrás entre ellos.',
      'Todo con cola y tornillos 4x40 por los cantos: la pieza de cara de 15 mm la atraviesa y entra 25 mm en el canto.',
      'Escuadrá con las diagonales antes de que seque la cola.',
      `Probá el inodoro adentro: tiene que entrar sin forzar y sobrar ${ino.luz} mm por lado.`,
    ],
    piezas: [...f(/^Base/), ...f(/^Costado/), ...f(/^Frente/)],
    ojo: ['La pared de adelante (la que mira al hueco del mueble derecho) y la de atrás son más cortas que la base: van entre los dos costados.'],
  });

  pasos.push({
    id: 'ino-3',
    titulo: 'Tapa del asiento, bisagra y almohadón',
    intro: 'La tapa es el asiento: cerrada se sienta uno encima, abierta queda parada contra el mueble trasero y se usa el inodoro sentado dentro de la caja.',
    hacer: [
      `Bisagra de piano cortada a ${fmt(ly.sx)} mm en el borde de atrás, sobre la cara de arriba de la tapa: así la tapa gira hacia atrás y sube más de 90 grados.`,
      'Brazo limitador (compás) entre la tapa y la pared de atrás: la traba abierta. Sin él se cierra sobre quien está sentado.',
      `Almohadón de ${ino.almohadon} mm con funda, a medida de la tapa: se pega o se ata. Con él el asiento queda a unos ${fmt(ly.yAsiento)} mm del piso.`,
      'Tira de goma antideslizante bajo el inodoro, para que no resbale ni haga ruido en la ruta.',
    ],
    piezas: f(/^Tapa del asiento/),
    ojo: ['La bisagra de piano va a la vista en la tapa: pasá los tornillos de ambos lados por pretaladro de 3 mm para que no se abra el contrachapado.'],
  });

  pasos.push({
    id: 'ino-4',
    titulo: 'Fijar a la van y probar',
    intro: 'La caja es un asiento: tiene que quedar fija al piso y a la pared derecha, justo donde termina el pasarruedas.',
    hacer: [
      'Escuadras L entre la base y el piso de la van, con tornillos a los listones del piso y butilo en los agujeros.',
      'Escuadras L entre el costado derecho y la pared derecha (remaches o autoperforantes).',
      'Probá sentado con la tapa cerrada, y con la tapa abierta y trabada con el inodoro adentro.',
      'Probá con la cama extendida: tiene que pasar sin tocar la caja.',
      'Probá la puerta de servicio del mueble trasero abierta: queda cerca de la caja.',
    ],
    piezas: [],
  });

  return {
    grupo: G,
    titulo: 'Caja del inodoro',
    resumen: [
      `Caja de madera contra la pared derecha, pegada al final del pasarruedas derecho: ${fmt(ly.sx)} x ${fmt(ly.sz)} mm por fuera, con el inodoro portátil adentro y la tapa como asiento.`,
      'Va aparte de los muebles: se arma sola y se fija al piso y a la pared. Mira hacia el hueco que deja el mueble derecho.',
    ],
    lista: listaDe(data, G),
    pasos,
    esperar: ['Medidas reales del inodoro con el producto en la mano.', 'Comprobar en la van el lugar elegido (si molesta, se cambia en la configuración).'],
  };
}

// ---------- Tornillos y cola de cada paso ----------
// Cada unión entre dos maderas se hace en el paso donde llega la segunda: ahí figura qué lleva y desde dónde se atornilla
function tornillosPorPaso(pasos, data, grupo) {
  const primero = new Map();
  pasos.forEach((p, i) => {
    for (const r of p.piezas || []) if (!primero.has(r.id)) primero.set(r.id, i);
  });
  const porPaso = new Map();
  for (const j of data.juntas) {
    if (j.grupo !== grupo) continue;
    const a = primero.get(j.cara);
    const b = primero.get(j.canto);
    if (a === undefined || b === undefined) continue;
    const i = Math.max(a, b);
    if (!porPaso.has(i)) porPaso.set(i, []);
    porPaso.get(i).push(j);
  }
  const nombre = new Map(data.partes.map((q) => [q.id, q.nombre.replace(/\s*\(.*$/, '')]));
  const corto = (id) => `${id} ${nombre.get(id)}`.slice(0, 44);
  for (const [i, js] of porPaso) {
    const filasT = js.map((j) => {
      const d = describirUnion(j);
      const pret = j.cantidad ? `Ø${String(j.pretaladro.pasante).replace('.', ',')} pasante y avellanado en ${j.cara}; guía Ø${String(j.pretaladro.guia).replace('.', ',')} x ${j.pretaladro.prof} mm en ${j.canto}` : 'Sin pretaladro';
      const desde = j.cantidad ? `${j.cara}, por ${d.lado}${j.tapadaPor ? ` (antes de poner ${j.tapadaPor})` : ''}` : '';
      return [`${corto(j.cara)} con ${corto(j.canto)}`, d.texto + (j.desmontable ? ' (sin cola: se puede levantar)' : ''), desde, pret];
    });
    pasos[i].tablas = [
      ...(pasos[i].tablas || []),
      { titulo: 'Cola y tornillos de este paso (cada tornillo en su lugar: botón «Ver tornillos» en el 3D)', cabecera: ['Unión', 'Qué lleva', 'Se atornilla desde', 'Pretaladro'], filas: filasT },
    ];
  }
}

export function armarTutorial(data, plan, cfg, e3) {
  cfgDelTutorial = cfg;
  const cortes = indiceCortes(plan, cfg);
  const muebles = [trasero(data, plan, cfg, e3, cortes), cama(data, plan, cfg, e3, cortes), derecho(data, plan, cfg, e3, cortes), cajaInodoro(data, plan, cfg, e3, cortes)];
  for (const m of muebles) tornillosPorPaso(m.pasos, data, m.grupo);
  // Datos para la portada de cada mueble: cuántas maderas lleva y cuántos herrajes hay que comprar
  for (const m of muebles) {
    m.cantidadPiezas = data.partes.filter((x) => x.grupo === m.grupo).length;
    m.cantidadHerrajes = m.lista.herrajes.reduce((t, h) => t + (h.cantidad || 0), 0);
  }
  return { generales: generales(cfg), muebles };
}

export const MUEBLES_TUTORIAL = GRUPOS;
