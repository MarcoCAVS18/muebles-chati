// Instalación eléctrica paso a paso, con cada acción de las manos: fijar los equipos, tender cada cable, pelarlo, pasar el
// termocontraíble, calzar el terminal, crimparlo, contraerlo, montarlo en su espárrago y apretarlo, los WAGO, los empalmes,
// los precintos y la puesta en marcha. Sale del recorrido de los cables del 3D (electrico3d.js) y de las secciones calculadas
// (electrica.js): si cambia un recorrido o un calibre, cambian solos los terminales, las herramientas, el largo de pelado y la
// animación.
//
// Lo que no estaba en el modelo y se agrega acá (posiciones PROPUESTAS: confirmarlas en la van):
//   - la barra colectora negativa, atornillada a la cara izquierda del divisor 2, en la bahía, sobre los disyuntores
//   - el recorrido de cada negativo (en el 3D general el negativo es una copia corrida del positivo)
//   - los bornes de cada equipo: posición y rosca ESTIMADAS, hay que medirlas con el equipo en la mano
//   - los WAGO del tablero y de los consumos que traen cables propios (tiras LED, lámpara, heladera y almohadilla)
//
// Ejes: los de la van (x desde la pared izquierda, y desde el piso, z desde la puerta trasera), en mm.

import { disposicionTrasero } from './disposicion.js';

export const GRUPO_CABLEADO = 'Eléctrico';

// ---------- Vectores ----------
const sum = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const res = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const esc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lon = (a) => Math.hypot(a[0], a[1], a[2]);
const uni = (a) => {
  const l = lon(a);
  return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0];
};
const mezcla = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
// Proyección de d sobre el plano perpendicular a n (normalizada)
const plano = (d, n) => uni(res(d, esc(n, dot(d, n))));
export const vec = { sum, res, esc, dot, cruz, lon, uni, mezcla, plano };

const fmt = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
const r0 = Math.round;
const largoDe = (pts) => pts.slice(1).reduce((s, p, i) => s + lon(res(p, pts[i])), 0);

// ---------- Cables, terminales y herramientas ----------
// Radio exterior del cable flexible con su aislación (mm). Cable de cobre flexible clase 5, valores típicos de catálogo
const RADIO_AISL = { 0.5: 1.1, 0.75: 1.25, 1: 1.4, 1.5: 1.55, 2.5: 1.85, 4: 2.2, 6: 2.5, 10: 3.5, 16: 4.1, 25: 5.0, 35: 5.75, 50: 6.6, 70: 7.6, 95: 8.8 };
export const radioCable = (s) => RADIO_AISL[s] ?? 0.8 + Math.sqrt(s);
export const radioCobre = (s) => Math.sqrt(s / Math.PI) * 1.12; // el cobre trenzado ocupa algo más que la sección
// Separación entre el positivo y el negativo que corren juntos (centro a centro)
const separacion = (s) => 2 * radioCable(s) + 3;
const corrimiento = (s) => {
  const k = separacion(s) / Math.SQRT2;
  return [k, 0, k];
};

// Terminales preaislados: el color dice la sección (norma de colores de los terminales de crimpar)
const AISLADOS = [
  { max: 1.5, color: 'rojo', hex: '#d32f2f', rango: '0,5 a 1,5 mm²', pelado: 6 },
  { max: 2.5, color: 'azul', hex: '#1e5bc6', rango: '1,5 a 2,5 mm²', pelado: 7 },
  { max: 6, color: 'amarillo', hex: '#f2c200', rango: '4 a 6 mm²', pelado: 8 },
];
const aisladoDe = (s) => AISLADOS.find((a) => s <= a.max + 1e-9) || AISLADOS[2];
// Terminales de tubo (sin aislar) para 10 mm² o más: lo que se pela es lo que entra en el barril; el termocontraíble con
// adhesivo (3:1) tiene que entrar sobre el cable y contraerse sobre el barril
const TUBO = { 10: { pelado: 12, termo: 12 }, 16: { pelado: 14, termo: 12 }, 25: { pelado: 16, termo: 19 }, 35: { pelado: 18, termo: 19 }, 50: { pelado: 20, termo: 24 }, 70: { pelado: 22, termo: 24 }, 95: { pelado: 24, termo: 32 } };
// Colores de las punteras (DIN 46228-4)
const COLOR_PUNTERA = { 0.5: '#f2f2f2', 0.75: '#9e9e9e', 1: '#d32f2f', 1.5: '#222222', 2.5: '#1e5bc6', 4: '#9e9e9e', 6: '#f2c200', 10: '#d32f2f', 16: '#1e5bc6', 25: '#f2c200', 35: '#d32f2f' };
// Tornillo o espárrago de cada borne: radio del agujero del terminal, radio de la tuerca, par orientativo y llave
export const PERNOS = {
  M4: { ri: 2.15, re: 4.6, tuerca: 3.6, alto: 3.2, par: '1,2 a 1,5 N·m', llave: 7 },
  M5: { ri: 2.65, re: 5.4, tuerca: 4.4, alto: 4, par: '2 a 3 N·m', llave: 8 },
  M6: { ri: 3.2, re: 6.6, tuerca: 5.6, alto: 5, par: '4 a 5 N·m', llave: 10 },
  M8: { ri: 4.25, re: 8.8, tuerca: 7.4, alto: 6.5, par: '8 a 10 N·m', llave: 13 },
};
export const HERRAMIENTA = {
  trinquete: 'la crimpadora de trinquete para terminales aislados',
  hexagonal: 'la crimpadora hexagonal de palanca larga',
  hidraulica: 'la crimpadora hidráulica',
  punteras: 'la crimpadora de punteras',
};
// WAGO 221 (palanca): 0,2 a 4 mm², 32 A, se pelan 11 mm. Medidas del cuerpo
export const WAGO = { paso: 6.2, prof: 18.4, alto: 8.3, pelado: 11, maxS: 4 };
const MODELO_WAGO = { 2: '221-412', 3: '221-413', 5: '221-415' };

export function terminalDe(tipo, s, perno = 'M8', polo = '+') {
  const S = fmt(s);
  const a = aisladoDe(s);
  const pr = PERNOS[perno] || PERNOS.M8;
  const negro = polo === '-';
  if (tipo === 'ojal') {
    if (s <= 6) {
      return {
        tipo,
        aislado: true,
        nombre: `Terminal de ojal termocontraíble ${a.color} ${perno} (${a.rango})`,
        compra: `Terminal de ojal termocontraíble ${a.color} para ${perno} (${a.rango})`,
        pelado: a.pelado,
        herramienta: 'trinquete',
        matriz: `matriz ${a.color}`,
        manga: a.hex,
        termo: null,
        re: pr.re,
        ri: pr.ri,
        grosor: 0.9,
        barril: a.pelado + 1,
      };
    }
    const tb = TUBO[s] || TUBO[35];
    return {
      tipo,
      aislado: false,
      nombre: `Terminal de tubo de cobre estañado ${S}-${perno}`,
      compra: `Terminal de tubo de cobre estañado ${S} mm² para ${perno}`,
      pelado: tb.pelado,
      herramienta: s >= 25 ? 'hidraulica' : 'hexagonal',
      matriz: `matriz hexagonal de ${S} mm²`,
      manga: null,
      termo: { d: tb.termo, color: negro ? '#1b1b1b' : '#c62828', nombre: `Termocontraíble con adhesivo 3:1 de ${tb.termo} mm ${negro ? 'negro' : 'rojo'}`, largo: tb.pelado + 24 },
      re: Math.max(pr.re, radioCobre(s) * 2 + 2.5),
      ri: pr.ri,
      grosor: s >= 25 ? 2.6 : 1.8,
      barril: tb.pelado + 2,
    };
  }
  if (tipo === 'faston') {
    return {
      tipo,
      aislado: true,
      nombre: `Faston hembra 6,3 mm aislado ${a.color} (${a.rango})`,
      compra: `Terminal faston hembra 6,3 mm aislado ${a.color} (${a.rango})`,
      pelado: a.pelado,
      herramienta: 'trinquete',
      matriz: `matriz ${a.color}`,
      manga: a.hex,
      termo: null,
      barril: a.pelado + 1,
    };
  }
  if (tipo === 'puntera' || tipo === 'puntera3') {
    const pin = s <= 2.5 ? 8 : s <= 6 ? 10 : 12;
    return {
      tipo,
      nombre: `Puntera aislada de ${S} mm² (${pin} mm)`,
      compra: `Puntera aislada de ${S} mm², ${pin} mm de largo`,
      pelado: pin,
      herramienta: 'punteras',
      matriz: 'cuadrada o trapezoidal',
      collar: COLOR_PUNTERA[s] || '#9e9e9e',
      termo: null,
    };
  }
  if (tipo === 'wago') return { tipo, nombre: 'Conector WAGO 221 de palanca', compra: null, pelado: WAGO.pelado, herramienta: null };
  if (tipo === 'empalme') {
    return {
      tipo,
      nombre: `Empalme a tope termocontraíble ${a.color} (${a.rango})`,
      compra: `Empalme a tope termocontraíble con adhesivo ${a.color} (${a.rango})`,
      pelado: a.pelado,
      herramienta: 'trinquete',
      matriz: `matriz ${a.color}`,
      manga: a.hex,
      termo: null,
    };
  }
  if (tipo === 'rj45') return { tipo, nombre: 'Ficha RJ45 del cable del mando (viene armada)', compra: null, pelado: 0, herramienta: null };
  if (tipo === 'sonda') return { tipo, nombre: 'Sonda pegada con cinta de aluminio', compra: null, pelado: 0, herramienta: null };
  return { tipo: 'fijo', nombre: 'Sale del equipo', compra: null, pelado: 0, herramienta: null };
}

// Pasos de cada tipo de extremo y en qué etapa queda el extremo después de cada uno
//   0 cortado, 1 funda pelada (230 V), 2 pelado, 3 termocontraíble puesto, 4 terminal puesto, 5 crimpado, 6 contraído,
//   7 montado (en el espárrago, la bornera, el faston, el WAGO o el empalme), 8 apretado o cerrado
export const ETAPA = { pelaFunda: 1, pela: 2, termo: 3, terminal: 4, crimpa: 5, calor: 6, tiron: 6, monta: 7, inserta: 7, enchufa: 7, wago: 8, empalme: 7, aprieta: 8, atornilla: 8, cinta: 7 };
const OPS = {
  ojalTubo: ['pela', 'termo', 'terminal', 'crimpa', 'calor', 'tiron', 'monta', 'aprieta'],
  ojalAislado: ['pela', 'terminal', 'crimpa', 'calor', 'tiron', 'monta', 'aprieta'],
  faston: ['pela', 'terminal', 'crimpa', 'tiron', 'enchufa'],
  puntera: ['pela', 'terminal', 'crimpa', 'tiron', 'inserta', 'atornilla'],
  puntera3: ['pelaFunda', 'pela', 'terminal', 'crimpa', 'inserta', 'atornilla'],
  wago: ['pela', 'wago'],
  empalme: ['pela', 'empalme', 'crimpa'],
  rj45: ['enchufa'],
  sonda: ['cinta'],
  fijo: [],
};
// Duración de cada acción, en segundos a velocidad 1
export const DUR = {
  pelaFunda: 1.5,
  pela: 1.35,
  termo: 0.85,
  terminal: 0.85,
  crimpa: 1.35,
  crimpaHex: 1.7,
  crimpaHidraulica: 2.5,
  calor: 1.6,
  tiron: 0.7,
  monta: 1.05,
  aprieta: 1.7,
  inserta: 0.9,
  atornilla: 1.2,
  enchufa: 0.85,
  wago: 2.1,
  empalme: 0.95,
  cinta: 1.2,
  fija: 1.4,
  tornillo: 0.42,
  interruptor: 0.9,
  fusible: 0.95,
  fusibleANL: 1.4,
  abrazadera: 1.8,
  multimetro: 2.3,
  nota: 2.4,
  pausaPaso: 0.7,
};

// ---------- Modelo: equipos, bornes, juntas (WAGO y empalmes) y cables con sus extremos ----------
export function modeloCableado(cfg, e3, resElec) {
  const L = disposicionTrasero(cfg);
  const E = L.E;
  const van = cfg.van;
  const eq = cfg.equipos;
  const Q = Object.fromEntries(e3.equipos.map((e) => [e.id, e]));
  const cab = Object.fromEntries(e3.cables.map((c) => [c.id, c]));
  const tramos = Object.fromEntries(((resElec && resElec.tramos) || []).map((t) => [t.id, t]));
  const secc = (id) => (tramos[id] ? tramos[id].seccion : 1.5);
  const fusibleDe = (id) => (tramos[id] ? tramos[id].fusible : null);
  const ini = (id) => cab[id].puntos[0];
  const fin = (id) => cab[id].puntos[cab[id].puntos.length - 1];

  // Equipos que no están en el eléctrico 3D pero reciben cables
  const nevera = { id: 'nevera', nombre: 'Heladera de 25 L', x: E.xNevera, y: E.yNevera, z: E.zNevera, sx: eq.nevera.x, sy: eq.nevera.y, sz: eq.nevera.z, color: '#5b8fd6' };
  const bomba = { id: 'bomba', nombre: 'Bomba de agua 12 V', ...L.W.bomba, color: '#0277bd' };
  // Barra colectora negativa: contra la cara izquierda del divisor 2, sobre la columna de disyuntores (espárragos hacia la izquierda)
  const yBarra = E.cb3.y + E.cb3.sy + 19;
  const barra = { id: 'barraNeg', nombre: 'Barra colectora negativa 250 A (4 espárragos M8)', x: L.sec.K.x1 - 18, y: yBarra, z: E.cb3.z + 70, sx: 18, sy: 36, sz: 160, color: '#37474f', propuesta: true };
  const equipos = [...e3.equipos.map((e) => ({ ...e })), nevera, bomba, barra];
  const porId = Object.fromEntries(equipos.map((e) => [e.id, e]));

  // Acceso: desde dónde llegan las manos y la cámara a cada lugar
  const acceso = (p) => {
    if (p[2] > L.zB + 40) return uni([0.55, 1, 0.15]); // bajo el asiento del acompañante: desde arriba y desde la puerta lateral
    if (p[1] > van.alto - 160) return uni([0, -1, -0.4]); // techo: desde abajo
    if (p[0] < 60 && p[1] > 500) return uni([1, 0.2, -0.45]); // pared izquierda (lámpara)
    return uni([0, 0.55, -1]); // dentro del mueble: desde el frente y un poco desde arriba
  };

  // ----- Bornes -----
  const bornes = new Map();
  const caraDe = (p, b) => {
    const c = [
      [Math.abs(p[0] - b.x), [-1, 0, 0], 0, b.x],
      [Math.abs(p[0] - (b.x + b.sx)), [1, 0, 0], 0, b.x + b.sx],
      [Math.abs(p[1] - b.y), [0, -1, 0], 1, b.y],
      [Math.abs(p[1] - (b.y + b.sy)), [0, 1, 0], 1, b.y + b.sy],
      [Math.abs(p[2] - b.z), [0, 0, -1], 2, b.z],
      [Math.abs(p[2] - (b.z + b.sz)), [0, 0, 1], 2, b.z + b.sz],
    ].sort((u, v) => u[0] - v[0])[0];
    const q = [...p];
    q[c[2]] = c[3];
    const lo = [b.x, b.y, b.z];
    const ta = [b.sx, b.sy, b.sz];
    for (let k = 0; k < 3; k++) if (k !== c[2]) q[k] = Math.min(lo[k] + ta[k] - 3, Math.max(lo[k] + 3, q[k]));
    return { p: q, n: c[1] };
  };
  const B = (id, equipo, polo, punto, tipo, perno, extra = {}) => {
    const { p, n } = caraDe(punto, porId[equipo]);
    bornes.set(id, { id, equipo, polo, p, n, tipo, perno, base: 0, nombre: '', extremos: [], ...extra });
  };

  const ba = Q.bateriaAuto;
  const zAuto = ba.z + ba.sz / 2;
  B('auto+', 'bateriaAuto', '+', [ba.x + 20, ba.y + ba.sy, zAuto], 'perno', 'M8', { nombre: 'positivo de la batería del auto (tornillo de la abrazadera)' });
  B('auto-', 'bateriaAuto', '-', [ba.x + ba.sx - 20, ba.y + ba.sy, zAuto], 'perno', 'M8', { nombre: 'negativo de la batería del auto (tornillo de la abrazadera)', abrazadera: true });
  const an = Q.anl;
  B('anl:in', 'anl', '+', [an.x + an.sx - 12, an.y + an.sy, an.z + an.sz / 2], 'perno', 'M8', { nombre: 'entrada del portafusible ANL', base: 2.5 });
  B('anl:out', 'anl', '+', [an.x + 12, an.y + an.sy, an.z + an.sz / 2], 'perno', 'M8', { nombre: 'salida del portafusible ANL', base: 2.5 });
  const fp = Q.fusiblePrincipal;
  B('fp:in', 'fusiblePrincipal', '+', [fp.x + 10, fp.y + fp.sy, fp.z + fp.sz / 2], 'perno', 'M8', { nombre: 'entrada del portafusible ANL de 125 A', base: 2.5 });
  B('fp:out', 'fusiblePrincipal', '+', [fp.x + fp.sx - 10, fp.y + fp.sy, fp.z + fp.sz / 2], 'perno', 'M8', { nombre: 'salida del portafusible ANL de 125 A', base: 2.5 });
  B('cb1:a', 'cortacircuitos1', '+', fin('c_dcdc_cb1'), 'perno', 'M8', { nombre: 'disyuntor 1, borne del lado del DC-DC' });
  B('cb1:b', 'cortacircuitos1', '+', ini('c_cb1_bat'), 'perno', 'M8', { nombre: 'disyuntor 1, borne del lado de la batería' });
  B('cb3:b', 'cortacircuitos3', '+', fin('c_fusp_cb3'), 'perno', 'M8', { nombre: 'disyuntor 3, borne del lado de la batería' });
  B('cb3:a', 'cortacircuitos3', '+', ini('c_cb3_inv'), 'perno', 'M8', { nombre: 'disyuntor 3, borne del lado del inversor' });
  B('cb2:b', 'cortacircuitos2', '+', fin('c_bat_cb2'), 'perno', 'M8', { nombre: 'disyuntor 2, borne del lado de la batería' });
  B('cb2:a', 'cortacircuitos2', '+', ini('c_cb2_caja'), 'perno', 'M8', { nombre: 'disyuntor 2, borne del lado de la caja de fusibles' });
  B('bat+', 'bateria', '+', [E.borne.x, E.borne.y, E.borne.z], 'perno', 'M8', { nombre: 'positivo de la batería de litio' });
  B('bat-', 'bateria', '-', [E.borneNegativo.x, E.borneNegativo.y, E.borneNegativo.z], 'perno', 'M8', { nombre: 'negativo de la batería de litio' });
  const usos = ['inv', 'dcdc', 'caja', 'bat']; // adelante los que van al inversor y al DC-DC, atrás los que llegan desde abajo
  usos.forEach((k, i) =>
    B(`barra:${k}`, 'barraNeg', '-', [barra.x, barra.y + barra.sy / 2, barra.z + 20 + 40 * i], 'perno', 'M8', { nombre: `espárrago ${i + 1} de la barra negativa` })
  );
  const iv = Q.inversor;
  const pInv = fin('c_cb3_inv');
  B('inv+', 'inversor', '+', pInv, 'perno', 'M8', { nombre: 'positivo del inversor' });
  B('inv-', 'inversor', '-', [pInv[0], pInv[1], Math.min(iv.z + iv.sz - 10, pInv[2] + 27)], 'perno', 'M8', { nombre: 'negativo del inversor' });
  B('inv:ac', 'inversor', 'ac', ini('c_inv_ench1'), 'bornera', null, { nombre: 'bornera de salida de 230 V del inversor' });
  B('inv:rj', 'inversor', 'senal', fin('c_panel_mando'), 'rj45', null, { nombre: 'puerto del mando del inversor' });
  const pIn = fin('c_largo');
  B('dc:vin+', 'dcdc', '+', pIn, 'bornera', null, { nombre: 'Vin + del DC-DC (entrada, batería del auto)' });
  B('dc:vin-', 'dcdc', '-', [pIn[0] - 22, pIn[1] - 10, pIn[2]], 'bornera', null, { nombre: 'Vin − del DC-DC' });
  const pOut = ini('c_dcdc_cb1');
  B('dc:vout+', 'dcdc', '+', pOut, 'bornera', null, { nombre: 'Vout + del DC-DC (salida, batería de litio)' });
  B('dc:vout-', 'dcdc', '-', [pOut[0] - 25, pOut[1], pOut[2] + 14], 'bornera', null, { nombre: 'Vout − del DC-DC' });
  const pCaja = fin('c_cb2_caja');
  B('caja:+', 'fusibles', '+', pCaja, 'perno', 'M6', { nombre: 'entrada (+) de la caja de fusibles' });
  B('caja:-', 'fusibles', '-', [pCaja[0] + 25, pCaja[1], pCaja[2] - 40], 'perno', 'M6', { nombre: 'negativo común de la caja de fusibles' });
  const SALIDAS = [
    ['o1', 'c_caja_nevera', 'heladera'],
    ['o2', 'c_caja_panel', 'tablero'],
    ['o3', 'c_caja_calef', 'calefactor de la batería'],
  ];
  for (const [o, c, quien] of SALIDAS) {
    const p = ini(c);
    const d = corrimiento(secc(c));
    B(`caja:${o}+`, 'fusibles', '+', p, 'perno', 'M5', { nombre: `salida de la caja de fusibles (${quien}, +)` });
    B(`caja:${o}-`, 'fusibles', '-', [p[0] + d[0], p[1], p[2] + d[2]], 'perno', 'M5', { nombre: `negativo de la caja de fusibles (${quien})` });
  }
  const ps = Q.panelSwitches;
  const zP = ps.z + ps.sz;
  const xs = (k) => ps.x + 16.5 + 33 * (k - 1);
  B('pan:com', 'panelSwitches', '+', [xs(1), ps.y + 30, zP], 'faston', null, { nombre: 'entrada común (+) del panel' });
  for (let k = 1; k <= 5; k++) B(`pan:s${k}`, 'panelSwitches', '+', [xs(k), ps.y + 12, zP], 'faston', null, { nombre: `salida del interruptor ${k}` });
  B('pan:-', 'panelSwitches', '-', [ps.x + ps.sx - 12, ps.y + 21, zP], 'faston', null, { nombre: 'negativo de las lucecitas del panel' });
  B('pan:rj', 'panelSwitches', 'senal', [ini('c_panel_mando')[0], ps.y + 25, zP], 'rj45', null, { nombre: 'mando con pantalla (junto al panel)' });
  const pTi = fin('c_caja_calef');
  const pTo = ini('c_termo_calef');
  B('ter:in+', 'termostato', '+', pTi, 'bornera', null, { nombre: 'entrada + del termostato' });
  B('ter:in-', 'termostato', '-', [pTi[0], pTi[1], pTi[2] + 14], 'bornera', null, { nombre: 'entrada − del termostato' });
  B('ter:out+', 'termostato', '+', pTo, 'bornera', null, { nombre: 'salida + del termostato (a la almohadilla)' });
  B('ter:out-', 'termostato', '-', [pTo[0], pTo[1], pTo[2] + 14], 'bornera', null, { nombre: 'salida − del termostato' });
  B('ter:sonda', 'termostato', 'senal', ini('c_termo_sonda'), 'salida', null, { nombre: 'salida de la sonda del termostato' });
  B('bat:sonda', 'bateria', 'senal', fin('c_termo_sonda'), 'sonda', null, { nombre: 'costado de la batería' });
  for (const k of ['enchufe1', 'enchufe2']) {
    const e = Q[k];
    B(`${k}:ac`, k, 'ac', [e.x + e.sx / 2, e.y + e.sy / 2, e.z + e.sz], 'bornera', null, { nombre: `bornes del ${k === 'enchufe1' ? 'enchufe 1' : 'enchufe 2'} (L, N y tierra)` });
  }

  // ----- Juntas: WAGO 221 y empalmes a tope -----
  const juntas = new Map();
  const J = (id, tipo, S, e, up, puertos, extra = {}) => juntas.set(id, { id, tipo, S, e: uni(e), up: uni(up), puertos, modelo: tipo === 'wago' ? MODELO_WAGO[puertos] : null, ocupantes: [], ...extra });
  // WAGO del tablero: acostados sobre el estante del eléctrico, detrás del panel (palancas hacia arriba, bocas hacia el frente)
  const yW = E.yEstante + L.t + WAGO.alto / 2;
  const zWent = E.zIn + 40; // boca de entrada
  const zW = zWent + WAGO.prof / 2;
  J('W1', 'wago', [ps.x + 12, yW, zW], [0, 0, 1], [0, 1, 0], 3, { nombre: 'WAGO del interruptor 1 (reparte a las tiras 1 y 2)' });
  J('W2', 'wago', [ps.x + 36, yW, zW], [0, 0, 1], [0, 1, 0], 3, { nombre: 'WAGO del interruptor 2 (reparte a las tiras 3 y 4)' });
  J('N1', 'wago', [ps.x + 70, yW, zW], [0, 0, 1], [0, 1, 0], 5, { nombre: 'WAGO de negativos 1 (retorno a la caja, puente y tiras 1 a 3)' });
  J('N2', 'wago', [ps.x + 108, yW, zW], [0, 0, 1], [0, 1, 0], 5, { nombre: 'WAGO de negativos 2 (puente, tira 4, lámpara, bomba y panel)' });
  // Tiras LED: dos WAGO pegados al techo junto al final de cada tira, con las bocas hacia el lado de donde llega el cable
  const led = cfg.led;
  const zFinLed = 250 + led.largoM * 1000;
  const xSubeDe = (id) => cab[id].puntos[2][0];
  const LEDS = [
    ['ledA', 'c_panel_ledA', led.x1, 1],
    ['ledB', 'c_panel_ledB', led.x2, 2],
    ['ledC', 'c_panel_ledC', led.x3, 3],
    ['ledD', 'c_panel_ledD', led.x4, 4],
  ];
  const sgnLed = {};
  for (const [id, c, x] of LEDS) {
    const sg = x >= xSubeDe(c) ? 1 : -1;
    sgnLed[id] = sg;
    const xc = x + sg * (10 + WAGO.prof / 2);
    J(`${id}+`, 'wago', [xc, van.alto - WAGO.alto / 2, zFinLed - 8], [sg, 0, 0], [0, -1, 0], 2, { nombre: `WAGO + de la tira ${id.slice(3)}` });
    J(`${id}-`, 'wago', [xc, van.alto - WAGO.alto / 2, zFinLed + 8], [sg, 0, 0], [0, -1, 0], 2, { nombre: `WAGO − de la tira ${id.slice(3)}` });
  }
  // Lámpara: sobre la viga, encima de la lámpara, con las bocas hacia arriba (el cable baja por la viga)
  const lm = Q.lampara;
  const zLc = fin('c_panel_lampara')[2];
  const yLw = lm.y + lm.sy + 48;
  J('lamp+', 'wago', [22 + WAGO.alto / 2, yLw, zLc - 8], [0, -1, 0], [1, 0, 0], 2, { nombre: 'WAGO + de la lámpara' });
  J('lamp-', 'wago', [22 + WAGO.alto / 2, yLw, zLc + 8], [0, -1, 0], [1, 0, 0], 2, { nombre: 'WAGO − de la lámpara' });
  // Heladera: en la franja entre su costado y el divisor, con las bocas hacia abajo (el cable sube por la franja)
  const xFr = (E.xNevera + eq.nevera.x + L.sec.E.x1) / 2;
  const zNv = fin('c_caja_nevera')[2];
  J('nev+', 'wago', [xFr, nevera.y + 14, zNv - 9], [0, 1, 0], [0, 0, -1], 2, { nombre: 'WAGO + de la heladera' });
  J('nev-', 'wago', [xFr, nevera.y + 14, zNv + 9], [0, 1, 0], [0, 0, -1], 2, { nombre: 'WAGO − de la heladera' });
  // Almohadilla calefactora: al piso, en el pasillo entre la batería y el divisor, con las bocas hacia el divisor
  const ca = Q.calefactor;
  const xCal = L.sec.E.x1 - 30;
  J('cal+', 'wago', [xCal, E.yPiso + WAGO.alto / 2, ca.z + 22], [-1, 0, 0], [0, 1, 0], 2, { nombre: 'WAGO + de la almohadilla' });
  J('cal-', 'wago', [xCal, E.yPiso + WAGO.alto / 2, ca.z + 40], [-1, 0, 0], [0, 1, 0], 2, { nombre: 'WAGO − de la almohadilla' });
  // Bomba: empalmes a tope detrás de la bomba (cerca del agua no van WAGO)
  const bo = bomba;
  const yBo = bo.y + bo.sy / 2;
  J('bom+', 'empalme', [bo.x + bo.sx / 2 - 7, yBo, bo.z + bo.sz + 36], [0, 0, -1], [0, 1, 0], 2, { nombre: 'Empalme + de la bomba' });
  J('bom-', 'empalme', [bo.x + bo.sx / 2 + 7, yBo, bo.z + bo.sz + 36], [0, 0, -1], [0, 1, 0], 2, { nombre: 'Empalme − de la bomba' });

  const lateral = (j) => uni(cruz(j.up, j.e));
  // Boca de entrada de cada puerto del WAGO, o de cada lado del empalme (0: entra en el sentido de e; 1: en el contrario)
  const puertoDe = (j, i) => {
    if (j.tipo === 'empalme') return sum(j.S, esc(j.e, i === 0 ? -13 : 13));
    const off = (i - (j.puertos - 1) / 2) * WAGO.paso;
    return sum(sum(j.S, esc(j.e, -WAGO.prof / 2)), esc(lateral(j), off));
  };

  // ----- Cables -----
  const cables = [];
  const C = (def) => {
    cables.push(def);
    return def;
  };
  const conPar = (id, s) => corrimiento(s);
  // Positivos de 12 V del modelo (y su negativo, si corre al lado)
  const dc = (id, base, desde, hasta, extra = {}) =>
    C({ id, base, nombre: cab[base].nombre, tipo: 'dc', polo: '+', s: secc(base), fusible: fusibleDe(base), ext: [desde, hasta], interior: cab[base].puntos.slice(1, -1), nota: cab[base].nota, ...extra });
  const neg = (id, base, desde, hasta, interior, extra = {}) =>
    C({ id, base, nombre: `Negativo: ${extra.nombreNeg || (cab[base] ? cab[base].nombre : id)}`, tipo: 'dc', polo: '-', s: extra.s ?? secc(base), ext: [desde, hasta], interior, ...extra });
  const corrido = (pts, s) => pts.map((p) => sum(p, conPar(null, s)));
  const pb = (borne, tipo) => ({ borne, tipo });
  const pw = (junta, puerto) => ({ junta, puerto, tipo: juntas.get(junta).tipo });

  // Paso 3: el cable largo desde la batería del auto
  const pa = bornes.get('auto+').p;
  const pAnl = bornes.get('anl:in').p;
  dc('c_auto_anl', 'c_auto_anl', pb('auto+', 'ojal'), pb('anl:in', 'ojal'), { interior: [[(pa[0] + pAnl[0]) / 2, pa[1] + 24, pa[2]]] });
  dc('c_largo', 'c_largo', pb('anl:out', 'ojal'), pb('dc:vin+', 'puntera'), { pareja: 'n_largo' });
  const pl = cab.c_largo.puntos;
  const xE = pl[pl.length - 1][0] - 10; // el negativo entra 12 mm a la izquierda del positivo, por el mismo pasacables
  const zDetras = pl[5][2];
  const zDentro = pl[7][2];
  const pan = bornes.get('auto-').p;
  neg('n_largo', 'c_largo', pb('auto-', 'ojal'), pb('dc:vin-', 'puntera'), [
    [pan[0] - 30, pan[1] + 26, pan[2] + 14],
    [pl[1][0] - 12, pan[1] + 26, pan[2] + 14],
    [pl[1][0] - 12, 30, pan[2] + 14],
    [pl[1][0] - 12, 30, pl[3][2] + 12],
    [xE, 30, pl[3][2] + 12],
    [xE, 30, zDetras],
    [xE, pl[6][1], zDetras],
    [xE, pl[6][1], zDentro],
    [xE, pl[8][1] - 10, zDentro],
  ], { nombreNeg: 'batería del auto al Vin − del DC-DC (corre junto al cable largo)' });

  // Paso 4: línea del inversor (el 35 mm² entra primero en el borne + de la batería)
  dc('c_bat_fusp', 'c_bat_fusp', pb('bat+', 'ojal'), pb('fp:in', 'ojal'), { primero: 1 });
  dc('c_fusp_cb3', 'c_fusp_cb3', pb('fp:out', 'ojal'), pb('cb3:b', 'ojal'));
  const cI = cab.c_cb3_inv.puntos;
  const pIpos = bornes.get('inv+').p;
  dc('c_cb3_inv', 'c_cb3_inv', pb('cb3:a', 'ojal'), pb('inv+', 'ojal'), { pareja: 'n_inv', interior: [...cI.slice(1, -1), [pIpos[0] + 24, cI[1][1] + 20, pIpos[2]]] });
  const bI = bornes.get('barra:inv').p;
  const cInv = cab.c_cb3_inv.puntos;
  const yInv = cInv[1][1];
  const pIneg = bornes.get('inv-').p;
  neg('n_inv', 'c_cb3_inv', pb('barra:inv', 'ojal'), pb('inv-', 'ojal'), [
    [bI[0] - 4, yInv, bI[2]],
    [bI[0] - 4, yInv, cInv[1][2] + 14],
    [pIneg[0] + 40, yInv, cInv[1][2] + 14],
    [pIneg[0] + 24, yInv + 20, pIneg[2]],
  ], { nombreNeg: 'inversor a la barra negativa' });

  // Paso 5: línea de carga del DC-DC
  dc('c_dcdc_cb1', 'c_dcdc_cb1', pb('dc:vout+', 'puntera'), pb('cb1:a', 'ojal'), { pareja: 'n_dcdc' });
  dc('c_cb1_bat', 'c_cb1_bat', pb('cb1:b', 'ojal'), pb('bat+', 'ojal'), { primero: 0 });
  const bD = bornes.get('barra:dcdc').p;
  const pDo = bornes.get('dc:vout-').p;
  const yDcc = cab.c_dcdc_cb1.puntos[1][1] + 8;
  neg('n_dcdc', 'c_dcdc_cb1', pb('dc:vout-', 'puntera'), pb('barra:dcdc', 'ojal'), [
    [pDo[0], yDcc, pDo[2]],
    [bD[0] - 14, yDcc, pDo[2]],
    [bD[0] - 14, yDcc, bD[2]],
  ], { nombreNeg: 'Vout − del DC-DC a la barra negativa' });

  // Paso 6: línea de 12 V a la caja de fusibles
  dc('c_bat_cb2', 'c_bat_cb2', pb('bat+', 'ojal'), pb('cb2:b', 'ojal'), { primero: 1 });
  dc('c_cb2_caja', 'c_cb2_caja', pb('cb2:a', 'ojal'), pb('caja:+', 'ojal'));
  const bC = bornes.get('barra:caja').p;
  const pCn = bornes.get('caja:-').p;
  neg('n_caja', 'c_bat_cb2', pb('caja:-', 'ojal'), pb('barra:caja', 'ojal'), [
    [pCn[0] + 20, pCn[1] + 14, pCn[2]],
    [bC[0] - 26, pCn[1] + 14, bC[2]],
    [bC[0] - 4, bC[1] - 30, bC[2]],
  ], { s: Math.max(secc('c_bat_cb2'), secc('c_cb2_caja')), nombreNeg: 'caja de fusibles a la barra negativa' });

  // Paso 7: negativo de la batería (se prepara y queda aislado: se conecta en la puesta en marcha)
  const pBn = bornes.get('bat-').p;
  const bB = bornes.get('barra:bat').p;
  const hr = E.huecosDivisor[0];
  const yRan = Math.min(hr.y1 - 12, pBn[1] + 42);
  const sBat = Math.max(...['c_bat_fusp', 'c_cb1_bat', 'c_bat_cb2'].map(secc));
  neg('n_bat', null, pb('bat-', 'ojal'), pb('barra:bat', 'ojal'), [
    [pBn[0] + 6, yRan, pBn[2]],
    [L.sec.K.x0 + 50, yRan, pBn[2]],
    [L.sec.K.x0 + 50, bB[1] - 45, pBn[2]],
    [bB[0] - 4, bB[1] - 45, pBn[2]],
    [bB[0] - 4, bB[1] - 45, bB[2]],
  ], { s: sBat, nombre: 'Negativo de la batería a la barra negativa', ultimo: 0 });

  // Paso 8: heladera
  dc('c_caja_nevera', 'c_caja_nevera', pb('caja:o1+', 'ojal'), pw('nev+', 0), { pareja: 'n_nevera', interior: cab.c_caja_nevera.puntos.slice(1, -2) });
  neg('n_nevera', 'c_caja_nevera', pb('caja:o1-', 'ojal'), pw('nev-', 0), corrido(cab.c_caja_nevera.puntos.slice(1, -2), secc('c_caja_nevera')), { nombreNeg: 'caja de fusibles a la heladera' });
  // Cables propios de la heladera
  const nv = nevera;
  const lead = (id, nombre, polo, desde, junta, s, interior) =>
    C({ id, nombre, tipo: 'lead', polo, s, ext: [{ tipo: 'fijo', p: desde.p, u: desde.u }, pw(junta, 1)], interior });
  const pnp = puertoDe(juntas.get('nev+'), 1);
  const pnn = puertoDe(juntas.get('nev-'), 1);
  lead('l_nev+', 'Cable + de la heladera', '+', { p: [nv.x + nv.sx, nv.y + 24, pnp[2] + 30], u: [-1, 0, 0] }, 'nev+', 2.5, [[pnp[0] - 2, pnp[1] - 32, pnp[2] + 30]]);
  lead('l_nev-', 'Cable − de la heladera', '-', { p: [nv.x + nv.sx, nv.y + 24, pnn[2] + 30], u: [-1, 0, 0] }, 'nev-', 2.5, [[pnn[0] + 2, pnn[1] - 32, pnn[2] + 30]]);

  // Paso 9: calefactor de la batería
  dc('c_caja_calef', 'c_caja_calef', pb('caja:o3+', 'ojal'), pb('ter:in+', 'puntera'), { pareja: 'n_calef' });
  neg('n_calef', 'c_caja_calef', pb('caja:o3-', 'ojal'), pb('ter:in-', 'puntera'), corrido(cab.c_caja_calef.puntos.slice(1, -1), secc('c_caja_calef')), { nombreNeg: 'caja de fusibles al termostato' });
  const jcp = juntas.get('cal+');
  const jcn = juntas.get('cal-');
  const pcp = puertoDe(jcp, 0);
  const pcn = puertoDe(jcn, 0);
  dc('c_termo_calef', 'c_termo_calef', pb('ter:out+', 'puntera'), pw('cal+', 0), { pareja: 'n_termo_calef', interior: [[pTo[0], pcp[1] + 30, pcp[2]], [pcp[0] + 30, pcp[1], pcp[2]]] });
  neg('n_termo_calef', 'c_termo_calef', pb('ter:out-', 'puntera'), pw('cal-', 0), [[pTo[0], pcn[1] + 30, pcn[2]], [pcn[0] + 30, pcn[1], pcn[2]]], { nombreNeg: 'termostato a la almohadilla' });
  const pcp1 = puertoDe(jcp, 1);
  const pcn1 = puertoDe(jcn, 1);
  const zFrCal = ca.z - 6;
  lead('l_cal+', 'Cable + de la almohadilla', '+', { p: [ca.x + ca.sx, ca.y + 1.5, ca.z + 20], u: [-1, 0, 0] }, 'cal+', 0.75, [[pcp1[0] - 12, E.yPiso + 3, zFrCal], [pcp1[0] + 16, pcp1[1], zFrCal], [pcp1[0] + 16, pcp1[1], pcp1[2]]]);
  lead('l_cal-', 'Cable − de la almohadilla', '-', { p: [ca.x + ca.sx, ca.y + 1.5, ca.z + 34], u: [-1, 0, 0] }, 'cal-', 0.75, [[pcn1[0] - 12, E.yPiso + 3, zFrCal - 6], [pcn1[0] + 19, pcn1[1], zFrCal - 6], [pcn1[0] + 19, pcn1[1], pcn1[2]]]);
  C({ id: 'c_termo_sonda', base: 'c_termo_sonda', nombre: cab.c_termo_sonda.nombre, tipo: 'senal', polo: 's', s: 0.5, ext: [{ tipo: 'fijo', p: bornes.get('ter:sonda').p, u: [1, 0, 0] }, pb('bat:sonda', 'sonda')], interior: [], nota: cab.c_termo_sonda.nota });

  // Paso 10: tablero (panel de interruptores, WAGO y mando)
  const cp = cab.c_caja_panel.puntos;
  dc('c_caja_panel', 'c_caja_panel', pb('caja:o2+', 'ojal'), pb('pan:com', 'faston'), { pareja: 'n_caja_panel', interior: [...cp.slice(1, -3), [cp[cp.length - 3][0], bornes.get('pan:com').p[1], cp[cp.length - 3][2]]] });
  neg('n_caja_panel', 'c_caja_panel', pb('caja:o2-', 'ojal'), pw('N1', 0), corrido(cp.slice(1, cp.length - 4), secc('c_caja_panel')), { nombreNeg: 'retorno de los negativos del tablero a la caja de fusibles' });
  const zAp = zWent - 22; // los cables del tablero corren por el hueco entre estantes, delante de los WAGO
  const pigtail = (id, nombre, desde, junta, s, interior) => C({ id, nombre, tipo: 'dc', polo: desde.polo, s, ext: [desde.ext, pw(junta.id, junta.puerto)], interior, puente: true });
  const ws1 = puertoDe(juntas.get('W1'), 0);
  const ws2 = puertoDe(juntas.get('W2'), 0);
  const sLuces = Math.max(secc('c_panel_ledA'), secc('c_panel_ledB'));
  pigtail('p_s1', 'Puente del interruptor 1 al WAGO de las tiras 1 y 2', { polo: '+', ext: pb('pan:s1', 'faston') }, { id: 'W1', puerto: 0 }, sLuces, [[ws1[0], ws1[1] + 12, zAp]]);
  pigtail('p_s2', 'Puente del interruptor 2 al WAGO de las tiras 3 y 4', { polo: '+', ext: pb('pan:s2', 'faston') }, { id: 'W2', puerto: 0 }, sLuces, [[ws2[0], ws2[1] + 12, zAp]]);
  const n2a = puertoDe(juntas.get('N2'), 0);
  const n1b = puertoDe(juntas.get('N1'), 1);
  pigtail('p_puente', 'Puente entre los dos WAGO de negativos', { polo: '-', ext: pw('N1', 1) }, { id: 'N2', puerto: 0 }, secc('c_caja_panel'), [[n1b[0], n1b[1] + 6, zAp + 4], [n2a[0], n2a[1] + 6, zAp + 4]]);
  const n2p = puertoDe(juntas.get('N2'), 4);
  pigtail('p_pan-', 'Negativo de las lucecitas del panel', { polo: '-', ext: pb('pan:-', 'faston') }, { id: 'N2', puerto: 4 }, 0.75, [[n2p[0], n2p[1] + 14, zAp - 6]]);
  C({
    id: 'c_panel_mando',
    base: 'c_panel_mando',
    nombre: cab.c_panel_mando.nombre,
    tipo: 'senal',
    polo: 's',
    s: 0.5,
    ext: [pb('pan:rj', 'rj45'), pb('inv:rj', 'rj45')],
    interior: cab.c_panel_mando.puntos.slice(1, -1),
    nota: cab.c_panel_mando.nota,
  });

  // Paso 11: luces del techo. Los positivos salen de los WAGO de los interruptores 1 y 2 y los negativos de los de negativos
  const PUERTOS_LED = { ledA: ['W1', 1, 'N1', 2], ledB: ['W1', 2, 'N1', 3], ledC: ['W2', 1, 'N1', 4], ledD: ['W2', 2, 'N2', 1] };
  for (const [id, c, x] of LEDS) {
    const [wp, ip, wn, ineg] = PUERTOS_LED[id];
    const pts = cab[c].puntos;
    const sg = sgnLed[id];
    const jp = juntas.get(`${id}+`);
    const pp0 = puertoDe(jp, 0);
    const salida = puertoDe(juntas.get(wp), ip);
    const s = secc(c);
    const k = corrimiento(s)[0];
    const yCan = pts[4][1];
    const inter = [
      [pts[2][0], salida[1] + 1, zAp - ip * 2],
      [pts[2][0], salida[1] + 1, pts[3][2]],
      pts[4],
      [pts[5][0], pts[5][1], pp0[2] - 3 * k],
      [pp0[0] - sg * 40, yCan, pp0[2] - 3 * k],
    ];
    dc(c, c, pw(wp, ip), pw(`${id}+`, 0), { pareja: `n_${id}`, interior: inter, techo: true });
    const pn0 = puertoDe(juntas.get(`${id}-`), 0);
    const sN = puertoDe(juntas.get(wn), ineg);
    const interN = [
      [pts[2][0] + k, sN[1] + 1, zAp - ineg * 2 + 3],
      [pts[2][0] + k, sN[1] + 1, pts[3][2] + k],
      sum(pts[4], [k, 0, k]),
      [pts[5][0] + k, pts[5][1], pn0[2] + 2 * k],
      [pn0[0] - sg * 30, yCan, pn0[2] + 2 * k],
    ];
    neg(`n_${id}`, c, pw(wn, ineg), pw(`${id}-`, 0), interN, { techo: true });
    // Cables propios de la tira, ya soldados
    const lp = puertoDe(jp, 1);
    const ln = puertoDe(juntas.get(`${id}-`), 1);
    lead(`l_${id}+`, `Cable + de la tira ${id.slice(3)}`, '+', { p: [x, van.alto - 5, zFinLed - 3], u: [0, 0, -1] }, `${id}+`, 0.5, [[x, van.alto - 6, lp[2]]]);
    lead(`l_${id}-`, `Cable − de la tira ${id.slice(3)}`, '-', { p: [x, van.alto - 5, zFinLed + 3], u: [0, 0, 1] }, `${id}-`, 0.5, [[x, van.alto - 6, ln[2]]]);
  }

  // Paso 12: lámpara flexible (el cable va dentro de una funda corrugada sobre la viga)
  const pLm = cab.c_panel_lampara.puntos;
  const sL = secc('c_panel_lampara');
  const kL = corrimiento(sL)[0];
  const lmp = puertoDe(juntas.get('lamp+'), 0);
  const lmn = puertoDe(juntas.get('lamp-'), 0);
  dc('c_panel_lampara', 'c_panel_lampara', pb('pan:s3', 'faston'), pw('lamp+', 0), {
    pareja: 'n_lampara',
    interior: [...pLm.slice(1, -2), [lmp[0], pLm[pLm.length - 2][1], lmp[2]]],
    funda: true,
  });
  const n2l = puertoDe(juntas.get('N2'), 2);
  neg('n_lampara', 'c_panel_lampara', pw('N2', 2), pw('lamp-', 0), [
    [pLm[2][0] + kL, n2l[1] + 1, zAp + 2],
    ...corrido(pLm.slice(2, -2), sL),
    [lmn[0], pLm[pLm.length - 2][1], lmn[2]],
  ]);
  const lmp1 = puertoDe(juntas.get('lamp+'), 1);
  const lmn1 = puertoDe(juntas.get('lamp-'), 1);
  const yLt = lm.y + lm.sy;
  lead('l_lamp+', 'Cable + de la lámpara', '+', { p: [lm.x + lm.sx / 2, yLt, lmp1[2] - 4], u: [0, -1, 0] }, 'lamp+', 0.75, [[lm.x + lm.sx + 8, lmp1[1] + 24, lmp1[2] - 4], [lmp1[0], lmp1[1] + 24, lmp1[2]]]);
  lead('l_lamp-', 'Cable − de la lámpara', '-', { p: [lm.x + lm.sx / 2, yLt, lmn1[2] + 4], u: [0, -1, 0] }, 'lamp-', 0.75, [[lm.x + lm.sx + 8, lmn1[1] + 24, lmn1[2] + 4], [lmn1[0], lmn1[1] + 24, lmn1[2]]]);

  // Paso 13: bomba de agua (empalmes a tope con adhesivo, dentro de la funda)
  const pBm = cab.c_panel_bomba.puntos;
  const sB = secc('c_panel_bomba');
  const kB = corrimiento(sB)[0];
  dc('c_panel_bomba', 'c_panel_bomba', pb('pan:s4', 'faston'), pw('bom+', 0), { pareja: 'n_bomba', interior: pBm.slice(1, -1).map((p, i, a) => (i === a.length - 1 ? [puertoDe(juntas.get('bom+'), 0)[0], p[1], p[2]] : p)), funda: true });
  const n2b = puertoDe(juntas.get('N2'), 3);
  const bomN = puertoDe(juntas.get('bom-'), 0);
  neg('n_bomba', 'c_panel_bomba', pw('N2', 3), pw('bom-', 0), [
    [pBm[2][0] + kB, n2b[1] + 1, zAp + 4],
    ...corrido(pBm.slice(2, -2), sB),
    [bomN[0], pBm[pBm.length - 2][1], pBm[pBm.length - 2][2] + kB],
  ]);
  const bp1 = puertoDe(juntas.get('bom+'), 1);
  const bn1 = puertoDe(juntas.get('bom-'), 1);
  lead('l_bom+', 'Cable + de la bomba', '+', { p: [bp1[0], bp1[1], bo.z + bo.sz], u: [0, 0, -1] }, 'bom+', 1.5, []);
  lead('l_bom-', 'Cable − de la bomba', '-', { p: [bn1[0], bn1[1], bo.z + bo.sz], u: [0, 0, -1] }, 'bom-', 1.5, []);

  // Paso 14: 230 V
  C({ id: 'c_inv_ench1', base: 'c_inv_ench1', nombre: cab.c_inv_ench1.nombre, tipo: 'ac', polo: 'ac', s: secc('c_inv_ench1'), ext: [pb('inv:ac', 'puntera3'), pb('enchufe1:ac', 'puntera3')], interior: cab.c_inv_ench1.puntos.slice(1, -1), nota: cab.c_inv_ench1.nota });
  C({ id: 'c_ench1_ench2', base: 'c_ench1_ench2', nombre: cab.c_ench1_ench2.nombre, tipo: 'ac', polo: 'ac', s: secc('c_ench1_ench2'), ext: [pb('enchufe1:ac', 'puntera3'), pb('enchufe2:ac', 'puntera3')], interior: cab.c_ench1_ench2.puntos.slice(1, -1), doble: 0, nota: cab.c_ench1_ench2.nota });

  // ----- Extremos: dónde queda cada punta montada, su terminal y cómo se llega -----
  const porCable = Object.fromEntries(cables.map((c) => [c.id, c]));
  const extremos = new Map();
  for (const c of cables) {
    c.ext.forEach((spec, i) => {
      const key = `${c.id}:${i}`;
      const vecino = i === 0 ? c.interior[0] : c.interior[c.interior.length - 1];
      const polo = c.polo;
      const x = { key, cable: c.id, i, s: c.s, polo, spec, tipo: spec.tipo };
      if (spec.borne) {
        const b = bornes.get(spec.borne);
        if (!b) throw new Error(`Falta el borne ${spec.borne}`);
        x.borne = b.id;
        x.n = b.n;
        x.P = b.p;
        b.extremos.push(key);
      } else if (spec.junta) {
        const j = juntas.get(spec.junta);
        x.junta = j.id;
        x.puerto = spec.puerto;
        x.P = puertoDe(j, spec.puerto);
        x.n = j.up;
        j.ocupantes.push(key);
      } else {
        x.P = spec.p;
        x.n = [0, 1, 0];
      }
      x.a = acceso(x.P);
      extremos.set(key, x);
    });
  }

  // Orden de los terminales en cada perno (el más grueso abajo): lo da el orden de los pasos, que ya va del más grueso al más fino
  // en el borne + de la batería. Se completa después de armar la secuencia (ver ordenarPernos)
  const geometria = (x, base = 0) => {
    const c = porCable[x.cable];
    const lado = () => {
      // V: hacia quien mira, perpendicular al cable; L: de costado (en el plano de la imagen). Las herramientas llegan por L
      let V = plano(x.a, x.u);
      if (lon(V) < 0.5) V = plano([0, 1, 0], x.u);
      x.V = V;
      x.L = uni(cruz(x.u, V));
    };
    const vecino = x.i === 0 ? c.interior[0] : c.interior[c.interior.length - 1];
    const term = terminalDe(x.tipo === 'puntera3' ? 'puntera' : x.tipo, x.s, x.borne ? bornes.get(x.borne).perno || 'M8' : 'M8', x.polo);
    x.term = term;
    x.pelado = term.pelado;
    const t = x.tipo;
    if (t === 'ojal') {
      const b = bornes.get(x.borne);
      // El barril sale hacia donde viene el cable; si el cable llega en el eje del perno, hacia el lado contrario a quien mira
      let w = vecino ? plano(res(vecino, b.p), b.n) : [0, 0, 0];
      if (lon(w) < 0.5) w = plano(esc(x.a, -1), b.n);
      if (lon(w) < 0.5) w = plano([1, 0, 0], b.n);
      x.w = w;
      x.u = esc(w, -1);
      x.C = sum(b.p, esc(b.n, (b.base || 0) + base + term.grosor / 2)); // centro del ojal
      x.tip = sum(x.C, esc(w, term.re + 3));
    } else if (t === 'faston') {
      x.u = esc(x.n, -1);
      x.tip = sum(x.P, esc(x.n, 10));
    } else if (t === 'puntera' || t === 'puntera3') {
      x.u = esc(x.n, -1);
      x.tip = sum(x.P, esc(x.n, 10 - term.pelado));
      // El tornillo de la bornera se ve de costado, del lado de quien mira
      // El tornillo de la bornera mira de costado (no hacia la cámara), así el destornillador no tapa la punta
      let s = plano(uni(cruz(x.n, x.a)), x.n);
      if (lon(s) < 0.5) s = plano([0, 1, 0], x.n);
      if (lon(s) < 0.5) s = plano([0, 0, -1], x.n);
      x.tornillo = s;
    } else if (t === 'wago') {
      const j = juntas.get(x.junta);
      x.u = j.e;
      x.tip = sum(x.P, esc(j.e, WAGO.pelado));
    } else if (t === 'empalme') {
      const j = juntas.get(x.junta);
      x.u = x.puerto === 0 ? j.e : esc(j.e, -1);
      x.tip = sum(j.S, esc(x.u, -1.5));
    } else if (t === 'rj45') {
      x.u = esc(x.n, -1);
      x.tip = x.P;
      x.pelado = 20; // el cuerpo de la ficha
    } else if (t === 'sonda') {
      x.u = esc(x.n, -1);
      x.tip = sum(x.P, esc(x.n, 2));
      x.pelado = 14; // la punta metálica de la sonda
    } else {
      x.u = uni(x.spec.u);
      x.tip = x.P;
      x.pelado = 0;
    }
    lado();
    x.ie = sum(x.tip, esc(x.u, -x.pelado)); // donde termina la aislación
    x.aprox = sum(x.ie, esc(x.u, t === 'fijo' ? -4 : -16)); // el cable sale derecho del terminal antes de doblar
    // Posición de trabajo: la punta sale 70 mm hacia quien trabaja (en el aire, fuera del equipo) antes de montarla
    x.trabajo = t === 'fijo' ? [0, 0, 0] : esc(x.a, t === 'wago' || t === 'empalme' ? 55 : 70);
  };
  for (const x of extremos.values()) geometria(x);

  const esparrago = Object.fromEntries(usos.map((k, i) => [k, i + 1])); // número de espárrago de la barra para cada negativo
  return { L, cfg, equipos, porId, bornes, juntas, cables, porCable, extremos, puertoDe, lateral, geometria, acceso, secc, fusibleDe, tramos, barra, esparrago };
}

// ---------- Precintos ----------
// Uno a 40 mm de cada curva y uno cada 250 mm en los tramos rectos; nada a menos de 60 mm de las puntas
function precintosDe(pts) {
  const out = [];
  const total = largoDe(pts);
  let acum = 0;
  const lejos = (s) => s > 60 && s < total - 60;
  const ultimo = () => (out.length ? out[out.length - 1].s : -1e9);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const l = lon(res(b, a));
    if (l < 1e-6) continue;
    const d = esc(res(b, a), 1 / l);
    const marcas = [];
    if (i > 1) marcas.push(Math.min(40, l / 2)); // después de la curva
    for (let s = 250; s < l - 60; s += 250) marcas.push(s);
    for (const s of marcas) {
      const sg = acum + s;
      if (lejos(sg) && sg - ultimo() > 70) out.push({ s: sg, p: sum(a, esc(d, s)), d });
    }
    acum += l;
  }
  return out;
}

// ---------- Textos de cada acción ----------
const POLO = { '+': 'positivo', '-': 'negativo', ac: '230 V', s: 'señal' };
function lugarDe(M, x) {
  if (x.borne) return M.bornes.get(x.borne).nombre;
  if (x.junta) {
    const j = M.juntas.get(x.junta);
    return `${j.nombre} (${j.tipo === 'wago' ? `boca ${x.puerto + 1}` : x.puerto === 0 ? 'lado del cable' : 'lado de la bomba'})`;
  }
  return 'el equipo';
}

function textoOp(M, op, x, extra = {}) {
  const c = M.porCable[x.cable];
  const tm = x.term;
  const S = fmt(x.s);
  const donde = lugarDe(M, x);
  const b = x.borne ? M.bornes.get(x.borne) : null;
  const pr = b && b.perno ? PERNOS[b.perno] : null;
  switch (op) {
    case 'pelaFunda':
      return [`Punta en ${donde}: pelá 45 mm de la funda exterior con el cuchillo pelacables, girando sin cortar los hilos de adentro.`, 'Marrón: fase (L). Azul: neutro (N). Verde y amarillo: tierra (PE).'];
    case 'pela':
      return x.tipo === 'wago'
        ? [`Punta en ${donde}: pelá ${x.pelado} mm (la medida está marcada en el costado del WAGO).`, 'Pelacables automático. Si se cortan hilos, cortá y volvé a pelar.']
        : x.tipo === 'puntera3'
          ? [`Pelá ${x.pelado} mm de cada uno de los tres hilos.`, 'Que no quede ningún hilo suelto.']
          : [`Punta en ${donde}: cortá a medida y pelá ${x.pelado} mm de ${c.tipo === 'lead' ? 'su cable' : `cable de ${S} mm²`}.`, `${x.s >= 10 ? 'Con el cuchillo pelacables, girando alrededor, sin cortar hilos.' : 'Con el pelacables automático.'} El cobre tiene que llegar al fondo del ${x.tipo === 'empalme' ? 'empalme' : 'barril'} sin que entre aislación.`];
    case 'termo':
      return [`Pasá el termocontraíble antes del terminal: ${tm.termo.nombre}, ${tm.termo.largo} mm.`, 'Si te olvidás, después no entra.'];
    case 'terminal':
      return x.tipo === 'puntera' || x.tipo === 'puntera3'
        ? [`Calzá ${x.tipo === 'puntera3' ? 'una puntera en cada hilo' : 'la puntera'}: ${tm.nombre}.${c.doble !== undefined || x.dobleE ? ' En el enchufe 1 llegan dos cables a cada borne: usá punteras dobles de 2 × 1,5 mm².' : ''}`, 'El cobre asoma 0,5 mm por la punta y la aislación llega al collar.']
        : [`Calzá el terminal: ${tm.nombre}.`, 'El cobre llega al fondo del barril y no queda aislación adentro.'];
    case 'crimpa':
      if (x.tipo === 'empalme') return [`Crimpá esta mitad del empalme con ${HERRAMIENTA.trinquete} (${tm.matriz}).`, 'Un solo apretón: el trinquete suelta solo cuando terminó.'];
      return [
        `Crimpá con ${HERRAMIENTA[tm.herramienta]} (${tm.matriz}).`,
        tm.herramienta === 'hidraulica'
          ? 'Bombeá hasta que la matriz cierre del todo. Queda un hexágono parejo, sin rebabas.'
          : tm.herramienta === 'hexagonal'
            ? 'Cerrá los brazos hasta el tope. El barril queda hexagonal y parejo.'
            : tm.herramienta === 'punteras'
              ? 'Apretá hasta que el trinquete suelte.'
              : 'Un solo apretón hasta que el trinquete suelte, con la costura del barril hacia el diente de la matriz.',
      ];
    case 'calor':
      if (extra.junta) return ['Calentá el empalme desde el centro hacia las puntas hasta que asome un hilito de adhesivo por los dos lados.', 'Pistola de calor, sin quemar el plástico.'];
      return [
        tm.termo ? 'Corré el termocontraíble hasta tapar el barril y calentalo desde el terminal hacia el cable.' : 'Calentá la manga del terminal hasta que se contraiga sobre el cable.',
        'Listo cuando asoma un hilito de adhesivo en el borde. Lejos de la madera y de la batería.',
      ];
    case 'tiron':
      return ['Prueba de tirón: tirá fuerte del cable.', 'El terminal no se mueve. Si se mueve, cortalo y hacelo de nuevo.'];
    case 'monta':
      return [`Poné el terminal en ${donde} (${b && b.perno ? `perno ${b.perno}` : 'borne'}, ${POLO[x.polo]}).`, extra.base > 0 ? `Va encima de ${extra.base} terminal${extra.base > 1 ? 'es' : ''} más grueso${extra.base > 1 ? 's' : ''}: nunca una arandela entre dos terminales.` : 'El terminal apoya plano contra el borne, sin arandela debajo.'];
    case 'aprieta':
      return [
        `Arandela plana, arandela grower y tuerca. Apretá con la llave de ${pr ? pr.llave : 13} mm a ${pr ? pr.par : 'lo que dice la ficha'}.`,
        `${extra.varios ? `Esta tuerca sujeta los ${extra.varios} terminales del perno. ` : ''}Par orientativo: manda el que pide la ficha del equipo.`,
      ];
    case 'inserta':
      return [`Aflojá el tornillo y metela en ${donde} hasta el collar.`, x.tipo === 'puntera3' ? 'Marrón en L, azul en N y verde y amarillo en el borne de tierra.' : 'Sin cobre a la vista fuera de la bornera.'];
    case 'atornilla':
      return ['Apretá el tornillo de la bornera con el destornillador plano.', x.tipo === 'puntera3' ? 'Los tres, firme. Tirá de cada hilo: ninguno se suelta.' : 'Firme, sin pasarte (lo que pide la ficha, en general 0,5 a 2,5 N·m). Tirá suave: no sale.'];
    case 'enchufa':
      return x.tipo === 'rj45'
        ? [`Enchufá la ficha RJ45 en ${donde} hasta que haga clic.`, 'Sin forzar el cable en curvas cerradas.']
        : [`Enchufá el faston en ${donde}.`, 'Entra hasta el fondo y queda firme.'];
    case 'wago':
      return [`Levantá la palanca naranja de ${donde}, metelo hasta el fondo y bajá la palanca.`, 'Por la ventanita se ve el cobre adentro. Tirón suave: no sale.'];
    case 'empalme':
      return [`Meté la punta en ${donde} hasta el tope del medio.`, 'Cada cable llega a la mitad del empalme.'];
    case 'cinta':
      return x.tipo === 'sonda'
        ? ['Pegá la sonda con cinta de aluminio a la cara derecha de la batería, a media altura.', 'Lejos de la almohadilla: tiene que medir la batería, no el calefactor.']
        : ['Aislá el terminal con cinta y dejalo atado lejos del borne.', 'Este negativo se conecta recién en la puesta en marcha.'];
    default:
      return ['', ''];
  }
}

// ---------- Secuencia y tutorial ----------
export function armarCableado(cfg, e3, resElec) {
  const M = modeloCableado(cfg, e3, resElec);
  const { L, bornes, juntas, porCable, extremos } = M;
  const E = L.E;
  const eventos = [];
  const pasos = [];
  let t = 0;
  // Qué se ve al empezar: lo que ya estaba (batería del auto, tiras, lámpara, heladera, bomba, panel, enchufes, extractor)
  const MONTADOS = new Set(['barraNeg', 'anl', 'fusiblePrincipal', 'cortacircuitos1', 'cortacircuitos2', 'cortacircuitos3', 'fusibles', 'dcdc', 'inversor', 'bateria', 'termostato']);
  const visiblesInicio = M.equipos.filter((e) => !MONTADOS.has(e.id)).map((e) => e.id);
  // Lo que ya se montó: los terminales de cada perno, para saber cuál es el último (lleva la tuerca) y a qué altura va cada uno
  const enPerno = new Map(); // borne -> lista de extremos en el orden en que se montan
  const ultimoDePerno = new Map();

  const foco = (c, d, dir) => ({ c, d, dir });
  const centro = (pts) => {
    const lo = [1e9, 1e9, 1e9];
    const hi = [-1e9, -1e9, -1e9];
    for (const p of pts) for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], p[k]);
      hi[k] = Math.max(hi[k], p[k]);
    }
    return { c: mezcla(lo, hi, 0.5), diag: lon(res(hi, lo)) };
  };
  const ev = (tipo, dur, extra) => {
    eventos.push({ tipo, t0: t, dur, paso: pasos.length, ...extra });
    t += dur;
  };

  // Trayecto montado de un cable (con las puntas en su lugar final)
  const trayecto = (c) => {
    const x0 = extremos.get(`${c.id}:0`);
    const x1 = extremos.get(`${c.id}:1`);
    return [x0.ie, x0.aprox, ...c.interior, x1.aprox, x1.ie];
  };
  M.trayecto = trayecto;

  // ---- Acciones ----
  const fija = (id, n, como) => {
    const e = M.porId[id];
    const top = e.y + e.sy;
    // Tornillos: en la barra, contra la pared (eje x); en lo demás, desde arriba en las esquinas de las pestañas
    let tornillos;
    let eje;
    if (id === 'barraNeg') {
      eje = [1, 0, 0];
      tornillos = [[e.x, e.y + e.sy / 2, e.z + 6], [e.x, e.y + e.sy / 2, e.z + e.sz - 6]];
    } else if (id === 'termostato') {
      eje = [1, 0, 0];
      tornillos = [[e.x, e.y + e.sy / 2, e.z + 6], [e.x, e.y + e.sy / 2, e.z + e.sz - 6]];
    } else {
      eje = [0, -1, 0];
      const esq = [[e.x + 7, top, e.z + 7], [e.x + e.sx - 7, top, e.z + e.sz - 7], [e.x + e.sx - 7, top, e.z + 7], [e.x + 7, top, e.z + e.sz - 7]];
      tornillos = esq.slice(0, n);
    }
    const ce = [e.x + e.sx / 2, e.y + e.sy / 2, e.z + e.sz / 2];
    const a = M.acceso(ce);
    ev('fija', DUR.fija + tornillos.length * DUR.tornillo, {
      equipo: id,
      tornillos,
      eje,
      salto: true,
      texto: `${e.nombre}: ${como}`,
      detalle: id === 'bateria' ? 'Topes atornillados al piso y correa con hebilla: no se mueve ni en una frenada.' : `${tornillos.length} tornillo${tornillos.length > 1 ? 's' : ''}, con el equipo apoyado y derecho.`,
      foco: foco(ce, Math.max(560, Math.max(e.sx, e.sy, e.sz) * 3.4), a),
      efecto: { equipo: id },
    });
  };
  const interruptor = (id, estado) => {
    const e = M.porId[id];
    const p = [e.x + e.sx / 2, e.y + e.sy, e.z + e.sz / 2];
    ev('interruptor', DUR.interruptor, {
      equipo: id,
      a: estado,
      texto: `${estado === 'off' ? 'Abrí' : 'Cerrá'} el disyuntor ${id.slice(-1)} (${(e.nombre.match(/\((.*)\)/) || [])[1] || ''}).`,
      detalle: estado === 'off' ? 'Botón rojo apretado: el disyuntor queda abierto.' : 'Bajá la palanca hasta que trabe: el disyuntor queda cerrado.',
      foco: foco(p, 520, M.acceso(p)),
      efecto: { interruptor: [id, estado] },
    });
  };
  const fusibleANL = (id, amp) => {
    const e = M.porId[id];
    const p = [e.x + e.sx / 2, e.y + e.sy, e.z + e.sz / 2];
    ev('fusibleANL', DUR.fusibleANL, {
      equipo: id,
      amp,
      texto: `Poné el fusible ANL de ${amp} A en el portafusible, sobre los dos pernos.`,
      detalle: 'El fusible va abajo y los terminales de los cables encima. Tapa transparente puesta al final.',
      foco: foco(p, 480, M.acceso(p)),
      efecto: { anl: id },
    });
  };
  const nota = (texto, detalle, c, d = 700, dur = DUR.nota) => ev('nota', dur, { texto, detalle, foco: foco(c, d, M.acceso(c)) });
  const abrazadera = (a) => {
    const b = bornes.get('auto-');
    ev('abrazadera', DUR.abrazadera, {
      a,
      borne: 'auto-',
      salto: true,
      texto: a === 'fuera' ? 'Desconectá el negativo de la batería del auto: aflojá la abrazadera (llave de 10 mm) y sacala del borne.' : 'Volvé a poner la abrazadera del negativo en el borne de la batería del auto y apretala.',
      detalle: a === 'fuera' ? 'Primero el negativo, siempre. Dejala apartada para que no toque el borne.' : 'Último paso del lado del auto. Firme: no gira con la mano.',
      foco: foco(b.p, 620, M.acceso(b.p)),
      efecto: { abrazadera: a },
    });
  };

  const tiende = (ids) => {
    const cs = ids.map((id) => porCable[id]);
    const tr = cs.map(trayecto);
    const { c, diag } = centro(tr.flat());
    const largo = Math.max(...tr.map(largoDe));
    const p = cs[0];
    const s = fmt(p.s);
    const m = (largo / 1000) * 1.15;
    const techo = cs.some((x) => x.techo);
    ev('tiende', Math.min(4.4, Math.max(1.4, largo / 380)), {
      cables: ids,
      salto: true,
      texto:
        p.tipo === 'ac'
          ? `Tendé el cable de 230 V (3 × ${s} mm²): ${p.nombre.toLowerCase()}.`
          : p.tipo === 'senal'
            ? `Pasá el cable: ${p.nombre.toLowerCase()}.`
            : `Tendé ${cs.length > 1 ? 'el par rojo y negro' : `el cable ${p.polo === '-' ? 'negro' : 'rojo'}`} de ${s} mm²: ${(p.polo === '-' ? p.nombre.replace(/^Negativo: /, '') : p.nombre).toLowerCase()}.`,
      detalle: `${Math.round(largo / 10)} cm de recorrido: cortá con 15 % de sobra (unos ${fmt(Math.round(m * 10) / 10)} m)${cs.some((x) => x.funda) ? ', dentro de la funda corrugada' : ''}. Por los pasacables de goma, sin rozar cantos.`,
      foco: foco(c, Math.min(2600, Math.max(480, diag * 0.85 + 260)), techo ? uni([0.15, -0.35, -1]) : uni([0.25, 0.6, -1])),
      efecto: { tendidos: ids },
    });
  };
  const precintos = (ids) => {
    const c = porCable[ids[0]];
    if (c.tipo === 'lead') return;
    const lista = precintosDe(trayecto(c)).slice(0, 16);
    if (!lista.length) return;
    const { c: cc, diag } = centro(lista.map((q) => q.p));
    ev('precintos', 0.5 + 0.3 * lista.length, {
      cables: ids,
      lista,
      texto: `Precintos: ${lista.length} en este recorrido${ids.length > 1 ? ', el rojo y el negro juntos' : ''}.`,
      detalle: 'Base adhesiva con tornillo y precinto negro resistente a UV. Uno a 4 cm de cada curva y uno cada 25 cm. Cortá la cola al ras.',
      foco: foco(cc, Math.min(1800, Math.max(380, diag * 0.9 + 260)), cs0Dir(c)),
      efecto: { precintos: ids },
    });
  };
  const cs0Dir = (c) => (c.techo ? uni([0.15, -0.35, -1]) : uni([0.25, 0.6, -1]));

  // Una punta: todas sus acciones, en orden (hasta antes de "hasta" si se pide)
  const extremo = (key, opciones = {}) => {
    const x = extremos.get(key);
    const tipoOps = x.tipo === 'ojal' ? (x.s <= 6 ? 'ojalAislado' : 'ojalTubo') : x.tipo;
    let ops = [...OPS[tipoOps]];
    if (opciones.hasta) ops = ops.slice(0, ops.indexOf(opciones.hasta));
    if (opciones.desde) ops = ops.slice(ops.indexOf(opciones.desde));
    let primera = true;
    for (const op of ops) {
      const extra = {};
      if (op === 'monta' || op === 'aprieta') {
        const lista = enPerno.get(x.borne) || [];
        if (op === 'monta') {
          extra.base = lista.length;
          // Altura sobre el borne: la suma de los terminales que ya están
          const base = lista.reduce((s, k) => s + extremos.get(k).term.grosor, 0);
          M.geometria(x, base);
          x.orden = lista.length;
          lista.push(key);
          enPerno.set(x.borne, lista);
        } else {
          // La tuerca va cuando ya están todos los terminales de ese perno
          const todos = bornes.get(x.borne).extremos;
          if (lista.length < todos.length) continue;
          extra.varios = lista.length > 1 ? lista.length : 0;
          extra.todos = [...lista];
          ultimoDePerno.set(x.borne, key);
        }
      }
      let dur = DUR[op] ?? 1;
      if (op === 'crimpa') dur = x.term.herramienta === 'hidraulica' ? DUR.crimpaHidraulica : x.term.herramienta === 'hexagonal' ? DUR.crimpaHex : DUR.crimpa;
      if (x.tipo === 'puntera3' && ['pela', 'terminal', 'crimpa', 'inserta', 'atornilla'].includes(op)) dur *= 1.6;
      const [texto, detalle] = textoOp(M, op, x, extra);
      const montada = ['monta', 'aprieta', 'inserta', 'atornilla', 'enchufa', 'wago', 'empalme', 'cinta'].includes(op);
      const cerca0 = montada && x.tipo === 'ojal' ? x.C : montada ? x.tip : sum(x.tip, x.trabajo);
      const h = x.term.herramienta;
      const D = { pela: 400, pelaFunda: 420, termo: 470, terminal: 360, crimpa: h === 'hidraulica' ? 780 : h === 'hexagonal' ? 760 : 520, calor: 520, tiron: 380, monta: 420, aprieta: 560, inserta: 380, atornilla: 460, enchufa: 360, wago: 330, empalme: 360, cinta: 380 };
      const corre = { pela: 60, pelaFunda: 60, crimpa: h === 'hidraulica' || h === 'hexagonal' ? 170 : 90, calor: 90, aprieta: 80, atornilla: 70 };
      const cerca = sum(cerca0, esc(x.L || [0, 0, 0], corre[op] || 20));
      const d = (D[op] || 400) * 1.55 * (x.s >= 25 ? 1.1 : 1);
      const aislar = op === 'cinta' && x.tipo !== 'sonda';
      ev(op, dur, {
        cable: x.cable,
        ext: key,
        salto: primera,
        texto,
        detalle,
        herramienta: op === 'crimpa' ? x.term.herramienta : null,
        ...extra,
        foco: foco(cerca, d, x.a),
        efecto: aislar ? { cinta: key } : { etapa: [key, ETAPA[op]] },
      });
      primera = false;
    }
  };
  const calorEmpalme = (id) => {
    const j = juntas.get(id);
    const [texto, detalle] = textoOp(M, 'calor', extremos.get(j.ocupantes[0]), { junta: id });
    ev('calor', DUR.calor, { junta: id, texto, detalle, foco: foco(j.S, 520, M.acceso(j.S)), efecto: { calor: id } });
  };
  const cable = (id, opciones = {}) => {
    const c = porCable[id];
    const pareja = c.pareja ? porCable[c.pareja] : null;
    const ids = pareja ? [id, pareja.id] : [id];
    if (c.tipo !== 'lead') {
      tiende(ids);
      precintos(ids);
    }
    // Orden de las puntas: primero la que no va a la batería (la de la batería, al final)
    const orden = c.primero === 1 ? [1, 0] : [0, 1];
    for (const i of orden) {
      for (const cid of ids) {
        const x = extremos.get(`${cid}:${i}`);
        if (x.tipo === 'fijo') continue;
        if (opciones.saltar && opciones.saltar(x)) continue;
        if (porCable[cid].ultimo === i) extremo(x.key, { hasta: 'monta' });
        else extremo(x.key);
        if (porCable[cid].ultimo === i) {
          // aislado con cinta hasta la puesta en marcha
          const [texto, detalle] = textoOp(M, 'cinta', x);
          ev('cinta', DUR.cinta, { cable: cid, ext: x.key, texto, detalle, foco: foco(sum(x.tip, x.trabajo), 560, x.a), efecto: { cinta: x.key } });
        }
      }
    }
  };
  const multimetro = (a, b, lectura, texto, detalle) => {
    const pa = bornes.get(a).p;
    const pbp = bornes.get(b).p;
    const c = mezcla(pa, pbp, 0.5);
    ev('multimetro', DUR.multimetro, { a, b, lectura, salto: true, texto, detalle, foco: foco(c, Math.max(560, lon(res(pa, pbp)) * 2 + 320), M.acceso(c)) });
  };
  const fusibleHoja = (salida, amp, quien, prueba) => {
    const b = bornes.get(`caja:${salida}+`);
    ev('fusible', DUR.fusible, {
      salida,
      amp,
      salto: true,
      texto: `Poné el fusible de ${amp} A en la salida de ${quien}.`,
      detalle: prueba,
      foco: foco(b.p, 460, M.acceso(b.p)),
      efecto: { fusible: salida },
    });
  };

  // ---- Pasos ----
  const tutorial = [];
  const paso = (id, titulo, intro, hacer, ojo, cablesPaso, acciones) => {
    const t0 = t;
    const primero = eventos.length;
    t += pasos.length ? DUR.pausaPaso : 0.3;
    acciones();
    pasos.push({ id, titulo, paso: pasos.length, t0, t1: t, primero, ultimo: eventos.length - 1 });
    tutorial.push({ id, titulo, intro, hacer, ojo, piezas: [], cables: cablesPaso, tablas: [] });
  };
  const fu = (id) => M.fusibleDe(id);
  const sA = (id) => `${fmt(M.secc(id))} mm²`;
  const pr = (k) => PERNOS[k];

  paso(
    'ELE-01',
    'Antes de tocar un cable',
    'Toda la instalación se hace sin corriente: la batería de litio sin su negativo y la del auto con el negativo afuera. El negativo es lo último que se conecta y lo primero que se desconecta.',
    [
      'Sacate anillos, reloj y pulseras. Una batería de litio de 150 Ah en corto da miles de amperes: un anillo sobre un borne quema hasta el hueso.',
      'Motor apagado y llave afuera. Desconectá el negativo de la batería del auto (llave de 10 mm) y dejá la abrazadera apartada y tapada con un trapo.',
      'Si la batería de litio tiene botón o modo de apagado en el BMS, apagala. Su negativo queda sin conectar hasta el último paso.',
      'Herramientas aisladas, gafas y guantes. Tené a mano un extintor apto para fuego eléctrico.',
    ],
    ['La batería del auto alimenta la computadora del motor: al desconectarla puede pedir el código de la radio o perder la hora.'],
    [],
    () => {
      abrazadera('fuera');
      nota('Sin corriente en ningún lado: ya se puede empezar.', 'La batería de litio sigue sin negativo hasta la puesta en marcha.', bornes.get('bat-').p, 650);
    }
  );

  const anlAuto = fu('c_auto_anl');
  const anlInv = fu('c_bat_fusp');
  paso(
    'ELE-02',
    'Fijar los equipos y la barra negativa',
    'Primero cada equipo en su lugar, bien sujeto. Recién después los cables: un equipo que se mueve afloja los terminales.',
    [
      `Barra colectora negativa de 250 A con 4 espárragos M8: atornillala a la cara izquierda del divisor 2, en la bahía, con los espárragos hacia la izquierda y a ${r0(M.barra.y)} mm del piso (sobre los disyuntores). Posición propuesta: confirmala con la barra en la mano.`,
      `Portafusible ANL del auto: a menos de 30 cm del borne + de la batería del auto, atornillado a la chapa o a la base del asiento. Fusible de ${anlAuto} A.`,
      `Portafusible ANL del inversor (fusible de ${anlInv} A), los tres disyuntores de 150 A (con el botón rojo apretado: quedan abiertos) y la caja de fusibles: en la bahía, cada uno con sus tornillos.`,
      'DC-DC e inversor en la sección de la batería, con 5 cm de aire alrededor para que ventilen. La batería, sobre la almohadilla y el aislante, entre topes atornillados y con una correa.',
      'El termostato, pegado al divisor 1 del lado de la batería, justo bajo la ranura.',
    ],
    ['Los fusibles ANL se ponen ahora, con el portafusible vacío: en el portafusible el fusible va abajo y los terminales de los cables encima.'],
    [],
    () => {
      fija('barraNeg', 2, 'dos tornillos a la pared del divisor 2, sobre los disyuntores.');
      fija('anl', 2, 'a menos de 30 cm del borne positivo de la batería del auto.');
      fusibleANL('anl', anlAuto);
      fija('fusiblePrincipal', 2, 'en la bahía, detrás de la caja de fusibles.');
      fusibleANL('fusiblePrincipal', anlInv);
      for (const k of ['cortacircuitos3', 'cortacircuitos2', 'cortacircuitos1']) {
        fija(k, 2, 'en la columna de la bahía, con el botón hacia arriba.');
        interruptor(k, 'off');
      }
      fija('fusibles', 4, 'adelante en la bahía, a la vista al abrir la puerta.');
      fija('dcdc', 4, 'adelante en la sección de la batería, contra el divisor.');
      fija('inversor', 4, 'a la izquierda del DC-DC, bajo el tablero.');
      fija('bateria', 4, 'sobre la almohadilla y el aislante, entre topes y con correa.');
      fija('termostato', 2, 'pegado al divisor 1, bajo la ranura.');
    }
  );

  paso(
    'ELE-03',
    'El cable largo: de la batería del auto al DC-DC',
    `Rojo y negro de ${sA('c_largo')}, juntos, por el piso bajo los asientos y por el pasacables del fondo del mueble. El positivo pasa por el fusible ANL de ${anlAuto} A pegado a la batería del auto.`,
    [
      `Tramo corto del borne + de la batería del auto al ANL: ${sA('c_auto_anl')}, terminales M8 en las dos puntas.`,
      `Par largo: del ANL (y del negativo de la batería del auto, en la abrazadera que está afuera) a la bornera del DC-DC, Vin + y Vin −, con punteras de ${sA('c_largo')}.`,
      'Por el piso bajo los asientos el par va dentro de funda corrugada y con precintos a los anclajes del piso, lejos de los rieles de los asientos y de cualquier cosa que se mueva.',
      'Al pasar al mueble: por el pasacables de goma del fondo, sin tensión.',
    ],
    ['Con el DC-DC aislado (Orion-Tr Smart aislado) el negativo va a la batería del auto, no a la chasis. Si el tuyo no es aislado, se puede ir a un punto de masa del chasis.', 'El cable de encendido (ignición) del DC-DC es opcional en el Orion-Tr Smart: detecta el motor por la tensión. Si lo usás, va con su fusible de 2 A.'],
    ['c_auto_anl', 'c_largo', 'n_largo'],
    () => {
      cable('c_auto_anl');
      cable('c_largo');
    }
  );

  paso(
    'ELE-04',
    'Línea del inversor (la más gruesa)',
    `Batería + → fusible ANL de ${anlInv} A → disyuntor 3 → inversor, con cable de ${sA('c_bat_fusp')}. Va primera porque su terminal es el que va abajo de todo en el borne + de la batería.`,
    [
      `Terminales de tubo de ${sA('c_bat_fusp')} para M8 y crimpadora hidráulica: no sirve la de martillo, no da un crimpado parejo en este calibre.`,
      'Termocontraíble con adhesivo rojo en los positivos y negro en el negativo.',
      `El negativo del inversor va a la barra negativa (espárrago ${M.esparrago.inv}), cruzando el divisor por el pasacables bajo junto a su positivo.`,
      'En el borne + de la batería este terminal queda solo, sin tuerca: después se suman los de los pasos 5 y 6 y recién ahí va la tuerca.',
    ],
    ['Es el circuito que más corriente lleva. Si un terminal queda flojo se calienta: torque y prueba de tirón en todos.'],
    ['c_bat_fusp', 'c_fusp_cb3', 'c_cb3_inv', 'n_inv'],
    () => {
      cable('c_fusp_cb3');
      cable('c_cb3_inv');
      cable('c_bat_fusp');
    }
  );

  paso(
    'ELE-05',
    'Línea de carga: DC-DC → disyuntor 1 → batería',
    `Salida del DC-DC (Vout) a la batería, con ${sA('c_dcdc_cb1')}. El disyuntor 1 permite cortar la carga a mano.`,
    [
      `Vout + y Vout − en la bornera del DC-DC con punteras; Vout − a la barra negativa (espárrago ${M.esparrago.dcdc}).`,
      'Del disyuntor 1 al borne + de la batería: este terminal va encima del de 35 mm², sin arandela entre los dos.',
    ],
    [],
    ['c_dcdc_cb1', 'n_dcdc', 'c_cb1_bat'],
    () => {
      cable('c_dcdc_cb1');
      cable('c_cb1_bat');
    }
  );

  paso(
    'ELE-06',
    'Línea de 12 V: batería → disyuntor 2 → caja de fusibles',
    `Alimenta todo lo de 12 V. ${sA('c_bat_cb2')} de la batería al disyuntor 2 y ${sA('c_cb2_caja')} del disyuntor a la caja.`,
    [
      `Entrada + de la caja de fusibles (espárrago M6) y negativo común de la caja a la barra negativa (espárrago ${M.esparrago.caja}).`,
      `El tercer terminal del borne + de la batería: encima de los otros dos. Ahora sí, arandela plana, grower y tuerca, a ${pr('M8').par}.`,
    ],
    ['Nunca más de 3 o 4 terminales en un mismo borne. Si en el futuro se suma otro, conviene una barra positiva con su fusible.'],
    ['c_bat_cb2', 'c_cb2_caja', 'n_caja'],
    () => {
      cable('c_cb2_caja');
      cable('n_caja');
      cable('c_bat_cb2');
    }
  );

  paso(
    'ELE-07',
    'Negativo de la batería a la barra',
    `Cable negro de ${fmt(porCable.n_bat.s)} mm² (lleva la corriente de todo: la del inversor incluida). Se arma completo y se atornilla a la barra, pero en la batería queda aislado hasta la puesta en marcha.`,
    [`Pasa por la ranura del divisor 1, junto a los positivos, y llega a la barra por abajo (espárrago ${M.esparrago.bat}).`, 'El terminal del lado de la batería: termocontraído, envuelto en cinta y atado lejos del borne.'],
    ['Mientras este negativo no esté conectado no hay ningún circuito cerrado: todo lo demás se puede tocar.'],
    ['n_bat'],
    () => cable('n_bat')
  );

  paso(
    'ELE-08',
    'Heladera',
    `Salida de la caja de fusibles a la heladera, con ${sA('c_caja_nevera')}. Fusible de ${fu('c_caja_nevera')} A (con margen para el arranque del compresor).`,
    ['Del lado de la caja, terminales de ojal M5. Del lado de la heladera, sus propios cables se unen con dos WAGO 221-412 en la franja entre la heladera y el divisor.', 'Los WAGO quedan pegados a la madera con su soporte o con cinta doble faz: nunca colgando.'],
    ['Si el manual de la heladera pide otro calibre o fusible, manda el manual.'],
    ['c_caja_nevera', 'n_nevera'],
    () => {
      cable('c_caja_nevera');
      extremo('l_nev+:1');
      extremo('l_nev-:1');
    }
  );

  paso(
    'ELE-09',
    'Calefactor de la batería',
    `Caja de fusibles (fusible de ${fu('c_caja_calef')} A) → termostato → almohadilla. La sonda va pegada a la batería.`,
    [
      'Punteras en la bornera del termostato: entrada + y − desde la caja, salida + y − a la almohadilla.',
      'Los cables de la almohadilla salen de abajo de la batería y se unen con WAGO en el pasillo entre la batería y el divisor.',
      'La sonda, con cinta de aluminio a la cara derecha de la batería, a media altura y lejos de la almohadilla.',
    ],
    [],
    ['c_caja_calef', 'n_calef', 'c_termo_calef', 'n_termo_calef', 'c_termo_sonda'],
    () => {
      cable('c_caja_calef');
      cable('c_termo_calef');
      extremo('l_cal+:1');
      extremo('l_cal-:1');
      tiende(['c_termo_sonda']);
      extremo('c_termo_sonda:1');
    }
  );

  paso(
    'ELE-10',
    'Tablero: panel de interruptores, WAGO y mando',
    `De la caja de fusibles (fusible de ${fu('c_caja_panel')} A) al panel, con ${sA('c_caja_panel')}. Detrás del panel, sobre el estante, cuatro WAGO: dos reparten el + de los interruptores 1 y 2 a sus dos tiras, y dos juntan todos los negativos y los devuelven a la caja.`,
    [
      'Faston hembra de 6,3 mm en cada pata del panel. La entrada + va a la pata común (los 5 interruptores vienen puenteados). Si tu panel trae cables en vez de patas, se empalman con WAGO.',
      'WAGO 221-413 en los interruptores 1 y 2: entra un puente corto desde la pata del interruptor y salen los dos cables de las tiras.',
      'Dos WAGO 221-415 para los negativos, unidos con un puente. Al primero llega el negativo de vuelta a la caja.',
      'Pegá los cuatro WAGO al estante con su soporte de montaje (WAGO 221-500) o con cinta doble faz, palancas hacia arriba.',
      'El mando del inversor: cable RJ45 (viene con el inversor) del mando al inversor, enchufado hasta el clic.',
    ],
    ['Los WAGO 221 aceptan de 0,2 a 4 mm² y 32 A: sirven para estos circuitos chicos. Nunca en la batería, el inversor ni el DC-DC.'],
    ['c_caja_panel', 'n_caja_panel', 'p_s1', 'p_s2', 'p_puente', 'p_pan-', 'c_panel_mando'],
    () => {
      cable('c_caja_panel');
      cable('p_s1');
      cable('p_s2');
      cable('p_puente');
      cable('p_pan-');
      cable('c_panel_mando');
    }
  );

  paso(
    'ELE-11',
    'Luces del techo (4 tiras LED)',
    `Cuatro pares de ${sA('c_panel_ledA')} desde los WAGO del tablero: suben por la franja al costado de la heladera, atraviesan la tapa y corren por el techo hasta el final de cada tira.`,
    ['En el techo, los cables de cada tira se unen con dos WAGO 221-412 pegados al techo junto al final de la tira.', 'Por el techo los cables van con precintos a bases adhesivas o dentro de una canaleta.'],
    ['Las tiras traen el + en rojo y el − en negro: respetá la polaridad o no prenden.'],
    ['c_panel_ledA', 'n_ledA', 'c_panel_ledB', 'n_ledB', 'c_panel_ledC', 'n_ledC', 'c_panel_ledD', 'n_ledD'],
    () => {
      for (const id of ['ledA', 'ledB', 'ledC', 'ledD']) {
        cable(`c_panel_${id}`);
        extremo(`l_${id}+:1`);
        extremo(`l_${id}-:1`);
      }
    }
  );

  paso(
    'ELE-12',
    'Lámpara flexible',
    `Interruptor 3 a la lámpara, con ${sA('c_panel_lampara')}, dentro de funda corrugada: sube con los de las tiras, cruza el techo y baja por la viga sin aislar.`,
    ['Faston en la pata del interruptor 3; el negativo sale del WAGO de negativos 2.', 'Sobre la viga, dos WAGO 221-412 unen el cable con los de la lámpara.'],
    ['La viga es de chapa: el cable no la toca, va dentro de la funda y bien sujeto.'],
    ['c_panel_lampara', 'n_lampara'],
    () => {
      cable('c_panel_lampara');
      extremo('l_lamp+:1');
      extremo('l_lamp-:1');
    }
  );

  paso(
    'ELE-13',
    'Bomba de agua',
    `Interruptor 4 a la bomba, con ${sA('c_panel_bomba')}, dentro de funda corrugada. Cerca del agua no van WAGO: empalmes a tope termocontraíbles con adhesivo.`,
    ['Faston en la pata del interruptor 4; el negativo sale del WAGO de negativos 2.', 'Detrás de la bomba, un empalme a tope por cable: se crimpa cada mitad y se calienta hasta que asoma el adhesivo por los dos lados.'],
    [],
    ['c_panel_bomba', 'n_bomba'],
    () => {
      cable('c_panel_bomba');
      extremo('l_bom+:1');
      extremo('l_bom-:1');
      calorEmpalme('bom+');
      calorEmpalme('bom-');
    }
  );

  paso(
    'ELE-14',
    'Línea de 230 V a los enchufes',
    `Cable de 3 × ${sA('c_inv_ench1')} (fase, neutro y tierra) del inversor al enchufe 1 y del enchufe 1 al 2. Entre el inversor y los enchufes va el diferencial RCBO de 16 A y 30 mA.`,
    [
      'Punteras en los tres hilos. Marrón en L, azul en N y verde y amarillo en el borne de tierra.',
      'En el enchufe 1 llegan dos cables a cada borne: puntera doble de 2 × 1,5 mm² en cada uno.',
      'El diferencial todavía no tiene lugar en el 3D: el cable del inversor entra a su caja IP65 y de ahí sale al enchufe 1.',
    ],
    ['Si tu inversor solo tiene enchufes y no bornera, usá una ficha schuko recableable: no abras el inversor.', '230 V mata: con el inversor apagado y su disyuntor abierto mientras trabajás.'],
    ['c_inv_ench1', 'c_ench1_ench2'],
    () => {
      cable('c_inv_ench1');
      cable('c_ench1_ench2');
    }
  );

  const fNev = fu('c_caja_nevera');
  const fPan = fu('c_caja_panel');
  const fCal = fu('c_caja_calef');
  paso(
    'ELE-15',
    'Puesta en marcha',
    'Todo cableado y revisado. Ahora sí, se conectan los negativos y se prende todo, de a un circuito por vez, midiendo.',
    [
      'Con el multímetro en continuidad: entre la entrada + de la caja de fusibles y la barra negativa no tiene que sonar (OL). Si suena, hay un corto: buscalo antes de seguir.',
      `Conectá el negativo de la batería: sacale la cinta, terminal en el borne −, arandela, grower y tuerca a ${pr('M8').par}. Puede saltar una chispita chica: es normal.`,
      'Volvé a conectar el negativo de la batería del auto.',
      'Cerrá el disyuntor 2 y medí en la caja de fusibles: entre 12,8 y 13,4 V.',
      `Fusibles de a uno, probando cada circuito: calefactor (${fCal} A), heladera (${fNev} A) y tablero (${fPan} A).`,
      'Cerrá el disyuntor 3, prendé el inversor con el mando y probá los enchufes. Apretá el botón de prueba del diferencial: tiene que saltar.',
      'Cerrá el disyuntor 1 y arrancá el motor: el DC-DC empieza a cargar en unos segundos (miralo en VictronConnect).',
      'Después de los primeros 500 km, revisá el apriete de todas las tuercas: con la vibración los terminales se asientan.',
    ],
    ['Si algo calienta, huele o salta un fusible: abrí los disyuntores y revisá antes de seguir.'],
    [],
    () => {
      multimetro('caja:+', 'barra:caja', 'OL', 'Continuidad entre la entrada + de la caja y la barra negativa: no suena (OL).', 'Sin batería conectada no tiene que haber ningún camino entre + y −. Si suena, hay un corto.');
      extremo('n_bat:0', { desde: 'monta' });
      abrazadera('dentro');
      multimetro('bat+', 'bat-', '13,3 V', 'Medí la batería de litio: entre 12,8 y 13,4 V.', 'Puntas roja en + y negra en −, en los bornes.');
      interruptor('cortacircuitos2', 'on');
      multimetro('caja:+', 'caja:-', '13,3 V', 'Medí la caja de fusibles: la misma tensión que la batería.', 'Si da cero, revisá el disyuntor 2 y sus terminales.');
      fusibleHoja('o3', fCal, 'del calefactor', 'Con frío (menos de 4 grados) el termostato prende la almohadilla.');
      fusibleHoja('o1', fNev, 'de la heladera', 'La heladera arranca sola: escuchá el compresor.');
      fusibleHoja('o2', fPan, 'del tablero', 'Probá los interruptores uno por uno: tiras, lámpara y bomba.');
      interruptor('cortacircuitos3', 'on');
      nota('Prendé el inversor con el mando y probá los enchufes.', 'Botón de prueba del diferencial: tiene que saltar. Después volvelo a subir.', M.porId.enchufe1 ? [M.porId.enchufe1.x + 25, M.porId.enchufe1.y + 25, M.porId.enchufe1.z] : bornes.get('inv+').p, 520);
      interruptor('cortacircuitos1', 'on');
      nota('Arrancá el motor: el DC-DC carga en unos segundos.', 'Miralo en la aplicación VictronConnect: tensión de entrada, de salida y corriente de carga.', bornes.get('dc:vout+').p, 520);
    }
  );

  // ---- Tablas del tutorial: cada punta con su terminal, pelado, herramienta y apriete ----
  const quienDe = (x) => lugarDe(M, x);
  const tablaPaso = (ids) =>
    ids
      .map((id) => porCable[id])
      .filter(Boolean)
      .flatMap((c) =>
        [0, 1]
          .map((i) => extremos.get(`${c.id}:${i}`))
          .filter((x) => x && x.tipo !== 'fijo')
          .map((x) => {
            const b = x.borne ? bornes.get(x.borne) : null;
            const ap = b && b.perno ? `llave ${PERNOS[b.perno].llave} mm, ${PERNOS[b.perno].par}` : x.tipo === 'puntera' || x.tipo === 'puntera3' ? 'destornillador plano, según ficha' : x.tipo === 'wago' ? 'palanca' : '';
            return [
              `${c.polo === '-' ? '−' : c.polo === '+' ? '+' : ''} ${c.nombre.replace(/^Negativo: /, '')}`.trim(),
              `${fmt(c.s)} mm²${c.tipo === 'ac' ? ' (3 hilos)' : ''}`,
              quienDe(x),
              x.term.nombre + (x.term.termo ? ` + ${x.term.termo.nombre.toLowerCase()}` : ''),
              x.pelado ? `${x.pelado} mm` : '',
              x.term.herramienta ? `${HERRAMIENTA[x.term.herramienta]}, ${x.term.matriz}` : '',
              ap,
            ];
          })
      );
  tutorial.forEach((p) => {
    if (!p.cables.length) return;
    const filas = tablaPaso(p.cables);
    const extra = p.id === 'ELE-08' || p.id === 'ELE-09' || p.id === 'ELE-11' || p.id === 'ELE-12' || p.id === 'ELE-13' ? tablaPaso(M.cables.filter((c) => c.tipo === 'lead' && p.cables.some((q) => porCable[q] && porCable[q].ext.some((sp) => sp.junta && c.ext[1].junta === sp.junta))).map((c) => c.id)) : [];
    p.tablas.push({ titulo: 'Cada punta: terminal, pelado, herramienta y apriete', cabecera: ['Cable', 'Sección', 'Punta', 'Terminal', 'Pelar', 'Crimpar con', 'Apriete'], filas: [...filas, ...extra] });
  });

  // ---- Lista de compras de la instalación ----
  const compras = new Map();
  const sumar = (nombre, n, nota = '') => {
    const p = compras.get(nombre) || { nombre, cantidad: 0, nota };
    p.cantidad += n;
    compras.set(nombre, p);
  };
  let termoMm = new Map();
  let nPrecintos = 0;
  for (const x of extremos.values()) {
    if (x.tipo === 'fijo' || x.tipo === 'wago' || x.tipo === 'rj45' || x.tipo === 'sonda' || x.tipo === 'empalme') continue;
    const n = x.tipo === 'puntera3' ? 3 : 1;
    if (x.term.compra) sumar(x.term.compra, n);
    if (x.term.termo) termoMm.set(x.term.termo.nombre, (termoMm.get(x.term.termo.nombre) || 0) + x.term.termo.largo);
  }
  // El empalme de la bomba es uno por junta (las dos mitades son el mismo empalme)
  for (const j of juntas.values()) if (j.tipo === 'empalme') {
    const nombre = terminalDe('empalme', Math.max(...j.ocupantes.map((k) => extremos.get(k).s))).compra;
    sumar(nombre, 1);
  }
  for (const [nombre, mm] of termoMm) sumar(`${nombre} (tramos de 1 m)`, Math.max(1, Math.ceil(mm / 1000)), `${r0(mm)} mm en total`);
  const wagos = new Map();
  for (const j of juntas.values()) if (j.tipo === 'wago') wagos.set(j.modelo, (wagos.get(j.modelo) || 0) + 1);
  for (const [mod, n] of wagos) sumar(`WAGO ${mod}`, n, mod === '221-415' ? 'Negativos del tablero' : mod === '221-413' ? 'Reparto de los interruptores 1 y 2' : 'Tiras, lámpara, heladera y almohadilla');
  sumar('Soporte de montaje WAGO 221-500 (o cinta doble faz)', [...juntas.values()].filter((j) => j.tipo === 'wago').length, 'Que ningún WAGO quede colgando');
  for (const e of eventos) if (e.tipo === 'precintos') nPrecintos += e.lista.length;
  sumar('Precintos negros resistentes a UV (200 x 3,6 mm)', Math.ceil(nPrecintos * 1.3), `${nPrecintos} en el recorrido dibujado, más 30 %`);
  sumar('Bases adhesivas para precinto, con agujero para tornillo', Math.ceil(nPrecintos * 1.3));
  const funda = M.cables.filter((c) => c.funda).reduce((s, c) => s + largoDe(trayecto(c)), 0);
  sumar('Funda corrugada partida de 13 mm (metros)', Math.ceil((funda / 1000) * 1.2 + 2), 'Lámpara, bomba y el par largo bajo los asientos');
  sumar('Arandelas planas y grower M8, M6 y M5 (surtido)', 1);
  sumar('Cinta de aluminio, cinta aislante y etiquetas para cables', 1);
  sumar('Pasacables de goma de 20 mm', 6, 'Además de los del mueble');
  sumar('Puntera doble 2 × 1,5 mm² (enchufe 1)', 3);

  const nTerm = [...extremos.values()].filter((x) => x.tipo !== 'fijo').length;
  const mueble = {
    grupo: GRUPO_CABLEADO,
    titulo: 'Instalación eléctrica',
    corto: 'Cableado',
    resumen: [
      'Todo el cableado paso a paso, con cada acción de las manos: pelar, crimpar, termocontraer, montar, apretar, WAGO, empalmes y precintos.',
      'Primero los equipos fijos, después cada línea de la más gruesa a la más fina, y el negativo de la batería al final de todo.',
      'Las secciones salen del cálculo de la pestaña Eléctrica y los largos del recorrido del 3D.',
      'La barra negativa, los WAGO del tablero y los bornes de cada equipo son una propuesta: confirmalos con los equipos en la mano.',
    ],
    pasos: tutorial,
    esperar: [
      'La rosca de cada borne (batería, disyuntores, inversor, ANL, caja de fusibles): se supuso M8 en lo grueso y M6 y M5 en la caja. Medila antes de comprar terminales.',
      'Dónde va la barra negativa: se propone en la pared del divisor 2, sobre los disyuntores.',
      'El diferencial RCBO de 230 V y su caja IP65: todavía sin lugar en el 3D.',
      'Si el inversor tiene bornera de salida o solo enchufes.',
      'Si el panel de interruptores trae patas faston o cables.',
      'El par de apriete de cada equipo: los valores son orientativos, manda la ficha.',
      'Los largos reales: medilos en la van con un hilo antes de cortar.',
    ],
    lista: {
      herrajes: [...compras.values()].map((h) => ({ nombre: h.nombre, cantidad: h.cantidad, nota: h.nota })),
      fijaciones: [],
    },
    cantidadPiezas: M.cables.filter((c) => c.tipo !== 'lead').length,
    cantidadHerrajes: nTerm,
    etiquetas: { piezas: 'cables', herrajes: 'conexiones' },
    generales: generalesCableado(),
  };

  const seq = {
    tipo: 'cableado',
    grupo: GRUPO_CABLEADO,
    eventos,
    pasos,
    duracion: t,
    totalPasos: tutorial.length,
    piezas: eventos.filter((e) => e.salto).length,
    modelo: M,
    visiblesInicio,
  };
  return { seq, mueble, modelo: M };
}

function generalesCableado() {
  return {
    herramientas: [
      'Pelacables automático (0,2 a 6 mm²) y cuchillo pelacables para 10 a 35 mm².',
      'Cortacables de palanca: corta 35 mm² limpio, sin aplastar.',
      'Crimpadora de trinquete para terminales aislados (matrices roja, azul y amarilla).',
      'Crimpadora de punteras (cuadrada o trapezoidal, 0,25 a 16 mm²).',
      'Crimpadora hexagonal para terminales de tubo de 10 a 35 mm²: hidráulica o de palanca larga. La de martillo no.',
      'Pistola de calor.',
      'Llaves de tubo de 8, 10 y 13 mm, llave dinamométrica de 2 a 25 N·m y destornilladores aislados (plano y Phillips).',
      'Multímetro con continuidad.',
      'Precintos, bases adhesivas, alicate de corte al ras, funda corrugada, cinta aislante, etiquetas y marcador.',
      'Gafas, guantes y nada de metal en las manos (anillos, reloj).',
    ],
    reglas: [
      'El negativo de la batería es lo último que se conecta y lo primero que se desconecta.',
      'Pelá justo lo que pide el terminal: sin cobre a la vista fuera del terminal y sin aislación dentro del barril.',
      'El termocontraíble entra en el cable antes de crimpar.',
      'Prueba de tirón en cada terminal. Si se mueve, se corta y se hace de nuevo.',
      'En un perno, el terminal más grueso va abajo, contra el borne. Nunca una arandela entre el borne y un terminal ni entre dos terminales: arandela plana, grower y tuerca arriba de todo.',
      'WAGO 221 solo hasta 4 mm² y en circuitos chicos (tablero, luces, heladera, calefactor), fijados a la madera. Nunca en la batería, el inversor ni el DC-DC.',
      'Rojo positivo, negro negativo. En 230 V: marrón fase, azul neutro, verde y amarillo tierra.',
      'Precinto a 4 cm de cada curva y cada 25 cm. Curvas suaves: el radio, al menos 5 veces el grosor del cable.',
      'Etiquetá las dos puntas de cada cable con su destino.',
    ],
    seguridad: [
      'Una batería de litio de 150 Ah en corto da miles de amperes: herramientas aisladas y nada de metal en las manos.',
      'Desconectá el negativo de la batería del auto antes de tocar su positivo.',
      '230 V mata: nunca trabajes con el inversor prendido ni con su disyuntor cerrado.',
      'La pistola de calor, lejos de la madera, de la espuma aislante y de la batería.',
      'Antes de conectar, el técnico revisa todo.',
    ],
    orden: [
      'Equipos fijos y barra negativa.',
      'Las líneas gruesas: auto al DC-DC, inversor, carga y 12 V.',
      'Los circuitos chicos: heladera, calefactor, tablero, luces, lámpara y bomba.',
      'El 230 V.',
      'Puesta en marcha: negativos, disyuntores y fusibles de a uno.',
    ],
  };
}

// ---------- Estado de la instalación en un momento de la secuencia ----------
// Qué está montado, tendido y conectado después de los eventos anteriores a idx (el evento idx está pasando)
export function estadoCableado(seq, idx) {
  const st = {
    equipos: new Set(seq.visiblesInicio),
    tendidos: new Set(),
    etapa: new Map(),
    precintos: new Set(),
    fusibles: new Set(),
    interruptores: new Map(),
    abrazadera: 'dentro',
    anl: new Set(),
    calor: new Set(),
    cinta: new Set(),
  };
  for (let i = 0; i < idx && i < seq.eventos.length; i++) aplicarEfecto(st, seq.eventos[i].efecto);
  return st;
}

export function aplicarEfecto(st, ef) {
  if (!ef) return;
  if (ef.equipo) {
    st.equipos.add(ef.equipo);
    if (/^cortacircuitos/.test(ef.equipo)) st.interruptores.set(ef.equipo, 'on');
  }
  if (ef.tendidos) ef.tendidos.forEach((id) => st.tendidos.add(id));
  if (ef.etapa) {
    st.etapa.set(ef.etapa[0], ef.etapa[1]);
    st.cinta.delete(ef.etapa[0]);
  }
  if (ef.precintos) ef.precintos.forEach((id) => st.precintos.add(id));
  if (ef.fusible) st.fusibles.add(ef.fusible);
  if (ef.interruptor) st.interruptores.set(ef.interruptor[0], ef.interruptor[1]);
  if (ef.abrazadera) st.abrazadera = ef.abrazadera;
  if (ef.anl) st.anl.add(ef.anl);
  if (ef.calor) st.calor.add(ef.calor);
  if (ef.cinta) st.cinta.add(ef.cinta);
}

// Corrimiento del borne negativo de la batería del auto mientras la abrazadera está afuera (apartada y levantada)
export const ABRAZADERA_FUERA = [0, 34, 52];
