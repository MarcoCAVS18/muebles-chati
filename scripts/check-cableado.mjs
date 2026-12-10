// Verifica la instalación eléctrica paso a paso: node scripts/check-cableado.mjs
// 1) cada cable del 3D está en la instalación, con la sección calculada
// 2) cada consumo tiene su positivo desde el borne + de la batería y su negativo hasta el borne − (circuito cerrado), sin
//    ningún cable que una un borne + con uno −
// 3) cada terminal sirve para su sección (WAGO hasta 4 mm², preaislados hasta 6 mm², de tubo desde 10 mm²) y cada boca de
//    WAGO tiene un solo cable
// 4) en cada perno el terminal más grueso va abajo y no hay más de 4
// 5) cada punta termina (apretada, enchufada o cerrada) y sus acciones van en orden: pelar, termocontraíble, terminal,
//    crimpar, calor, montar, apretar
// 6) seguridad: el negativo de la batería se conecta después de todo, la abrazadera del auto se vuelve a poner después de
//    tener sus cables, y los fusibles y los disyuntores se cierran recién en la puesta en marcha
// 7) la barra negativa no choca con ninguna madera ni con otro equipo
import { CONFIG_INICIAL, CARGAS_INICIALES, ELECTRICA_INICIAL } from '../src/data/defaults.js';
import { construir } from '../src/engine/construir.js';
import { calcularElectrica } from '../src/engine/electrica.js';
import { electrico3d } from '../src/engine/electrico3d.js';
import { armarCableado, ETAPA, WAGO, estadoCableado } from '../src/engine/cableado.js';

let errores = 0;
const mal = (m) => {
  errores += 1;
  console.log('ERROR:', m);
};

function probar(cfg, nombre) {
  const data = construir(cfg);
  const e3 = electrico3d(cfg);
  const res = calcularElectrica(CARGAS_INICIALES, ELECTRICA_INICIAL, e3.cables);
  const { seq, mueble, modelo: M } = armarCableado(cfg, e3, res);
  const tramo = Object.fromEntries(res.tramos.map((t) => [t.id, t]));
  const ext = (k) => M.extremos.get(k);

  // 1) todos los cables del 3D
  for (const c of e3.cables) {
    const nuestro = M.cables.find((q) => q.base === c.id && (q.polo === '+' || q.tipo !== 'dc'));
    if (!nuestro) mal(`${nombre}: ${c.id} no está en la instalación`);
    else if (c.tipo === 'dc' && Math.abs(nuestro.s - tramo[c.id].seccion) > 1e-9) mal(`${nombre}: ${c.id} con ${nuestro.s} mm² y el cálculo dice ${tramo[c.id].seccion}`);
  }

  // 2) circuitos: grafo de nodos (bornes, bocas de WAGO y empalmes, puntas de los cables propios de los equipos)
  const nodo = (x) => (x.borne ? x.borne : x.junta ? `J:${x.junta}` : `D:${x.cable}`);
  const ady = new Map();
  const unir = (a, b) => {
    for (const [p, q] of [[a, b], [b, a]]) {
      if (!ady.has(p)) ady.set(p, new Set());
      ady.get(p).add(q);
    }
  };
  for (const c of M.cables) {
    if (c.tipo !== 'dc' && c.tipo !== 'lead') continue;
    const a = ext(`${c.id}:0`);
    const b = ext(`${c.id}:1`);
    unir(nodo(a), nodo(b));
    // ningún cable une un borne + con uno −
    for (const x of [a, b]) {
      if (!x.borne) continue;
      const pol = M.bornes.get(x.borne).polo;
      if ((pol === '+' || pol === '-') && pol !== c.polo) mal(`${nombre}: ${c.id} (${c.polo}) llega al borne ${x.borne} (${pol})`);
    }
  }
  // Puentes internos de cada equipo
  const puentes = [
    ['cb1:a', 'cb1:b'], ['cb2:a', 'cb2:b'], ['cb3:a', 'cb3:b'], ['fp:in', 'fp:out'], ['anl:in', 'anl:out'],
    ['caja:+', 'caja:o1+'], ['caja:+', 'caja:o2+'], ['caja:+', 'caja:o3+'], ['caja:-', 'caja:o1-'], ['caja:-', 'caja:o2-'], ['caja:-', 'caja:o3-'],
    ['pan:com', 'pan:s1'], ['pan:com', 'pan:s2'], ['pan:com', 'pan:s3'], ['pan:com', 'pan:s4'], ['pan:com', 'pan:s5'],
    ['ter:in+', 'ter:out+'], ['ter:in-', 'ter:out-'],
    // la barra negativa es una sola pieza de cobre
    ['barra:inv', 'barra:dcdc'], ['barra:dcdc', 'barra:caja'], ['barra:caja', 'barra:bat'],
  ];
  for (const [a, b] of puentes) unir(a, b);
  const alcanza = (desde) => {
    const vistos = new Set([desde]);
    const cola = [desde];
    while (cola.length) {
      for (const q of ady.get(cola.shift()) || []) {
        if (vistos.has(q)) continue;
        vistos.add(q);
        cola.push(q);
      }
    }
    return vistos;
  };
  const pos = alcanza('bat+');
  const neg = alcanza('bat-');
  for (const k of pos) if (neg.has(k)) mal(`${nombre}: ${k} está unido al + y al − (corto)`);
  const consumos = [
    ['inversor', 'inv+', 'inv-'],
    ['salida del DC-DC', 'dc:vout+', 'dc:vout-'],
    ['caja de fusibles', 'caja:+', 'caja:-'],
    ['termostato', 'ter:in+', 'ter:in-'],
  ];
  for (const c of M.cables.filter((q) => q.tipo === 'lead')) {
    const n = `D:${c.id}`;
    if (c.polo === '+' && !pos.has(n)) mal(`${nombre}: ${c.nombre} no llega al + de la batería`);
    if (c.polo === '-' && !neg.has(n)) mal(`${nombre}: ${c.nombre} no vuelve al − de la batería`);
  }
  for (const [quien, a, b] of consumos) {
    if (!pos.has(a)) mal(`${nombre}: ${quien} sin positivo desde la batería`);
    if (!neg.has(b)) mal(`${nombre}: ${quien} sin negativo hasta la batería`);
  }
  if (!pos.has('pan:-') && !neg.has('pan:-')) mal(`${nombre}: el negativo del panel no está conectado`);
  if (!alcanza('auto+').has('dc:vin+')) mal(`${nombre}: la entrada + del DC-DC no llega a la batería del auto`);
  if (!alcanza('auto-').has('dc:vin-')) mal(`${nombre}: la entrada − del DC-DC no llega a la batería del auto`);
  for (const k of ['pan:s1', 'pan:s2']) if (!pos.has(k)) mal(`${nombre}: ${k} sin alimentación`);

  // 3) terminales y WAGO
  for (const x of M.extremos.values()) {
    if (x.tipo === 'wago' && x.s > WAGO.maxS) mal(`${nombre}: ${x.key} de ${x.s} mm² en un WAGO 221 (hasta ${WAGO.maxS})`);
    if ((x.tipo === 'faston' || x.tipo === 'empalme' || (x.tipo === 'ojal' && x.term.aislado)) && x.s > 6) mal(`${nombre}: ${x.key} de ${x.s} mm² con terminal preaislado`);
    if (x.tipo === 'ojal' && !x.term.aislado && x.s < 10) mal(`${nombre}: ${x.key} con terminal de tubo en ${x.s} mm²`);
    if (x.tipo !== 'fijo' && x.tipo !== 'rj45' && x.tipo !== 'sonda' && !(x.pelado > 0)) mal(`${nombre}: ${x.key} sin largo de pelado`);
  }
  for (const j of M.juntas.values()) {
    const bocas = j.ocupantes.map((k) => ext(k).puerto);
    if (new Set(bocas).size !== bocas.length) mal(`${nombre}: ${j.id} con dos cables en la misma boca`);
    if (bocas.some((b) => b >= j.puertos)) mal(`${nombre}: ${j.id} con más cables que bocas`);
    if (j.tipo === 'wago' && bocas.length < 2) mal(`${nombre}: ${j.id} con un solo cable`);
    if (j.tipo === 'wago' && j.ocupantes.some((k) => ext(k).polo !== ext(j.ocupantes[0]).polo)) mal(`${nombre}: ${j.id} mezcla + y −`);
  }

  // 4) orden en los pernos
  const orden = new Map();
  for (const e of seq.eventos) if (e.tipo === 'monta') {
    const x = ext(e.ext);
    if (!orden.has(x.borne)) orden.set(x.borne, []);
    orden.get(x.borne).push(x);
  }
  for (const [b, lista] of orden) {
    if (lista.length > 4) mal(`${nombre}: ${b} con ${lista.length} terminales`);
    for (let i = 1; i < lista.length; i++) if (lista[i].s > lista[i - 1].s) mal(`${nombre}: en ${b} el de ${lista[i].s} mm² va encima del de ${lista[i - 1].s} mm²`);
    const alturas = lista.map((x) => x.C && x.C[0] * M.bornes.get(b).n[0] + x.C[1] * M.bornes.get(b).n[1] + x.C[2] * M.bornes.get(b).n[2]);
    for (let i = 1; i < alturas.length; i++) if (!(alturas[i] > alturas[i - 1])) mal(`${nombre}: en ${b} los terminales no quedan apilados`);
  }

  // 5) cada punta termina y en orden
  const RANGO = ['pelaFunda', 'pela', 'termo', 'terminal', 'crimpa', 'calor', 'tiron', 'cinta', 'monta', 'inserta', 'enchufa', 'wago', 'empalme', 'aprieta', 'atornilla'];
  const opsDe = new Map();
  seq.eventos.forEach((e, i) => {
    if (!e.ext) return;
    if (!opsDe.has(e.ext)) opsDe.set(e.ext, []);
    opsDe.get(e.ext).push({ op: e.tipo, i });
  });
  const final = estadoCableado(seq, seq.eventos.length);
  for (const x of M.extremos.values()) {
    if (x.tipo === 'fijo') continue;
    const ops = opsDe.get(x.key) || [];
    if (!ops.length) {
      mal(`${nombre}: ${x.key} no tiene ninguna acción`);
      continue;
    }
    const ult = ops[ops.length - 1].op;
    const esperada = x.tipo === 'empalme' ? ETAPA.crimpa : ETAPA[ult];
    if ((final.etapa.get(x.key) || 0) < Math.min(7, esperada)) mal(`${nombre}: ${x.key} termina en la etapa ${final.etapa.get(x.key)} (${ult})`);
    if (!['aprieta', 'atornilla', 'enchufa', 'wago', 'crimpa', 'cinta'].includes(ult) && !(x.tipo === 'ojal' && ult === 'monta')) mal(`${nombre}: ${x.key} termina con ${ult}`);
    if (x.tipo !== 'empalme') {
      for (let k = 1; k < ops.length; k++) {
        const a = RANGO.indexOf(ops[k - 1].op);
        const b = RANGO.indexOf(ops[k].op);
        if (b < a && !(ops[k - 1].op === 'cinta')) mal(`${nombre}: ${x.key}: ${ops[k].op} después de ${ops[k - 1].op}`);
      }
    }
    if (x.term.termo) {
      const it = ops.findIndex((o) => o.op === 'termo');
      const ic = ops.findIndex((o) => o.op === 'crimpa');
      if (it < 0 || it > ic) mal(`${nombre}: ${x.key}: el termocontraíble no entra antes de crimpar`);
    }
  }
  // Cada perno con tuerca: su último terminal se aprieta
  for (const b of M.bornes.values()) {
    if (b.tipo !== 'perno' || !b.extremos.length) continue;
    const apretado = b.extremos.some((k) => (final.etapa.get(k) || 0) >= 8);
    if (!apretado) mal(`${nombre}: el perno ${b.id} se queda sin tuerca`);
  }

  // 6) seguridad
  const idx = (f) => seq.eventos.findIndex(f);
  const conecta = idx((e) => e.tipo === 'monta' && e.ext === 'n_bat:0');
  if (conecta < 0) mal(`${nombre}: el negativo de la batería nunca se conecta`);
  seq.eventos.forEach((e, i) => {
    if (e.ext && e.ext !== 'n_bat:0' && ['monta', 'aprieta', 'inserta', 'atornilla', 'enchufa', 'wago', 'empalme', 'crimpa'].includes(e.tipo) && i > conecta) mal(`${nombre}: ${e.tipo} de ${e.ext} con la batería ya conectada`);
    if (e.tipo === 'fusible' && i < conecta) mal(`${nombre}: fusible ${e.salida} antes de conectar la batería`);
    if (e.tipo === 'interruptor' && e.a === 'on' && i < conecta) mal(`${nombre}: ${e.equipo} se cierra antes de terminar`);
  });
  const fuera = idx((e) => e.tipo === 'abrazadera' && e.a === 'fuera');
  const dentro = idx((e) => e.tipo === 'abrazadera' && e.a === 'dentro');
  const primerCable = idx((e) => e.tipo === 'tiende');
  if (!(fuera >= 0 && fuera < primerCable)) mal(`${nombre}: la batería del auto no se desconecta antes del primer cable`);
  const autoListo = Math.max(...M.bornes.get('auto-').extremos.map((k) => idx((e) => e.ext === k && e.tipo === 'aprieta')));
  if (!(dentro > autoListo)) mal(`${nombre}: la abrazadera del auto vuelve antes de tener su cable`);
  const st0 = estadoCableado(seq, conecta);
  for (const [id, v] of st0.interruptores) if (v !== 'off') mal(`${nombre}: ${id} cerrado al conectar la batería`);

  // 7) la barra negativa y los WAGO no chocan con la madera ni con otros equipos
  const caja = (p) => ({ lo: [p.x, p.y, p.z], hi: [p.x + p.sx, p.y + p.sy, p.z + p.sz] });
  const cruzan = (a, b) => [0, 1, 2].every((k) => a.hi[k] > b.lo[k] + 0.5 && b.hi[k] > a.lo[k] + 0.5);
  const barra = caja(M.barra);
  for (const p of data.partes) if (!p.inclinada && cruzan(barra, caja(p))) mal(`${nombre}: la barra negativa choca con ${p.id}`);
  for (const e of M.equipos) if (e.id !== 'barraNeg' && cruzan(barra, caja(e))) mal(`${nombre}: la barra negativa choca con ${e.id}`);

  // Tiempos
  let t = 0;
  for (const e of seq.eventos) {
    if (!(e.dur > 0) || e.t0 < t - 1e-9) mal(`${nombre}: evento ${e.tipo} fuera de tiempo`);
    if (!e.foco || !e.foco.c.every(Number.isFinite)) mal(`${nombre}: evento ${e.tipo} sin foco`);
    t = e.t0 + e.dur;
  }
  const tipos = {};
  for (const e of seq.eventos) tipos[e.tipo] = (tipos[e.tipo] || 0) + 1;
  console.log(
    `${nombre}: ${mueble.pasos.length} pasos, ${seq.eventos.length} acciones, ${Math.round(seq.duracion / 60)} min a 1x, ${M.cables.filter((c) => c.tipo !== 'lead').length} cables, ${[...M.extremos.values()].filter((x) => x.tipo !== 'fijo').length} puntas, ${[...M.juntas.values()].filter((j) => j.tipo === 'wago').length} WAGO. Crimpados ${tipos.crimpa}, precintos ${seq.eventos.filter((e) => e.tipo === 'precintos').reduce((s, e) => s + e.lista.length, 0)}.`
  );
}

probar(CONFIG_INICIAL, 'fondo inclinado');
probar({ ...CONFIG_INICIAL, trasero: { ...CONFIG_INICIAL.trasero, fondoInclinado: false } }, 'fondo plano');

if (errores) {
  console.log(`\n${errores} errores`);
  process.exit(1);
}
console.log('Cableado: todo bien');
