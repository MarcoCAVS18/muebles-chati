// Verificación rápida del motor: node scripts/check.mjs
import { CONFIG_INICIAL, CARGAS_INICIALES, ELECTRICA_INICIAL } from '../src/data/defaults.js';
import { construir } from '../src/engine/construir.js';
import { planificar, pesoEstimado, listaDeCompras } from '../src/engine/cortes.js';
import { resumenFijaciones } from '../src/engine/fijaciones.js';
import { calcularElectrica } from '../src/engine/electrica.js';
import { electrico3d } from '../src/engine/electrico3d.js';
import { videosDe, VIDEOS } from '../src/data/videos.js';
import { ELEMENTOS } from '../src/data/elementos.js';
import { disposicionTrasero } from '../src/engine/disposicion.js';
import { contorno, describirPieza, posarCamara, anotarPieza } from '../src/engine/enfoque.js';
import { armarTutorial, agujerosDe, caladosDe } from '../src/engine/tutorial.js';
import { rolDe, ROLES, ESTADOS, estadoDe, oscurecer } from '../src/engine/colores.js';
import { TENEMOS_INICIAL } from '../src/data/stock.js';
import { planAbrir, llaveCajon } from '../src/engine/abrir.js';
import { planoFondo } from '../src/engine/fondoInclinado.js';
import { PERFIL_MAMPARO, cintasDelPerfil, ALTO_METAL, ALTO_ASIENTO } from '../src/data/perfilMamparo.js';

const data = construir(CONFIG_INICIAL);
const plan = planificar(data.partes, CONFIG_INICIAL);
const fij = resumenFijaciones(data.uniones, data.anclajes, data.juntas);
const e3 = electrico3d(CONFIG_INICIAL);
const ele = calcularElectrica(CARGAS_INICIALES, ELECTRICA_INICIAL, e3.cables);
const compras = listaDeCompras(data, plan, CONFIG_INICIAL, ele, e3);

const porGrupo = {};
for (const p of data.partes) porGrupo[p.grupo] = (porGrupo[p.grupo] || 0) + 1;

console.log('Piezas por mueble:', porGrupo);
console.log('Equipos:', data.equipos.map((e) => e.nombre));
console.log('Avisos de geometría:', data.avisos);
console.log('Avisos de cortes:', plan.lista.avisos);
for (const [mat, res] of Object.entries(plan.planPlacas)) {
  console.log(`Placas ${mat}: ${res.hojas.length} hojas, aprovechamiento ${(res.aprovechamientoTotal * 100).toFixed(1)} %, sin colocar: ${res.sinColocar.length}`);
}
for (const [mat, res] of Object.entries(plan.planListones)) {
  console.log(`Listones ${mat}: ${res.barras.length} barras, sin colocar: ${res.sinColocar.length}`);
}
console.log('Peso estimado (kg):', pesoEstimado(data.partes, CONFIG_INICIAL).toFixed(1));
console.log('Fijaciones:', fij.totales.map((f) => `${f.nombre}: ${f.cantidad}`));
console.log('Eléctrica: Wh/dia', ele.whDia.toFixed(0), 'Ah/dia', ele.ahDia.toFixed(1), 'autonomía d', ele.autonomiaDias.toFixed(1), 'h conducción', ele.horasConduccion.toFixed(1));
console.log('Tramos:', ele.tramos.map((t) => `${t.nombre}: ${t.largoM.toFixed(2)} m, ${t.amperes.toFixed(1)} A, ${t.seccion} mm2, fusible ${t.fusible} A, caída ${t.caidaPct.toFixed(2)} %`));
console.log('Caminos:', ele.caminos.map((c) => `${c.nombre}: ${c.largoM.toFixed(2)} m, ${c.caidaPct.toFixed(2)} %`));
console.log('Cable a comprar:', ele.cableCompras.map((c) => `${c.item}: ${c.metros} m`));
console.log('Filas de compras:', compras.length);

// Comprobaciones duras
let fallos = 0;
const exigir = (cond, msg) => {
  if (!cond) {
    console.error('FALLA:', msg);
    fallos++;
  }
};
exigir(data.partes.every((p) => p.sx > 0 && p.sy > 0 && p.sz > 0), 'hay piezas con medida cero o negativa');
exigir(new Set(data.partes.map((p) => p.id)).size === data.partes.length, 'ids de pieza repetidos');
for (const res of Object.values(plan.planPlacas)) {
  for (const h of res.hojas) {
    for (const t of h.tiras) {
      const ancho = t.items.reduce((s, i) => s + i.w, 0) + (t.items.length - 1) * CONFIG_INICIAL.corte.kerf;
      exigir(ancho <= CONFIG_INICIAL.materiales.estructura.hojaL, 'una tira excede el largo de la hoja');
    }
  }
}

// Cada elemento eléctrico y cada cable tiene video, y ningún cable atraviesa un equipo
const cajas = [...data.equipos, ...e3.equipos];
const dentro = (p, b, m = 1) =>
  p[0] > b.x + m && p[0] < b.x + b.sx - m && p[1] > b.y + m && p[1] < b.y + b.sy - m && p[2] > b.z + m && p[2] < b.z + b.sz - m;
for (const e of e3.equipos) exigir(videosDe(e.id).length > 0, `sin video para ${e.id}`);
for (const c of [...e3.cables, ...e3.mangueras]) {
  exigir(videosDe(c.video).length > 0, `sin video para el cable ${c.id}`);
  for (let i = 1; i < c.puntos.length; i++) {
    const a = c.puntos[i - 1];
    const b = c.puntos[i];
    const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 4));
    for (let k = 0; k <= n; k++) {
      const p = [0, 1, 2].map((j) => a[j] + ((b[j] - a[j]) * k) / n);
      for (const q of cajas) {
        if (q.id !== c.desde && q.id !== c.hasta) exigir(!dentro(p, q), `el cable ${c.id} atraviesa ${q.id}`);
      }
    }
  }
}
exigir(data.avisos.length === 0, 'hay avisos de geometría');
// La cama extendida: las varillas móviles (una por placa) tienen que existir y moverse hasta 1200 mm de ancho
const varillasM = data.partes.filter((p) => p.ext && p.perfil && p.salidaDe);
exigir(varillasM.length === 2, 'faltan los dos juegos de varillas móviles');
const xMax = Math.max(...varillasM.map((p) => p.x + p.sx + CONFIG_INICIAL.cama.extension));
exigir(xMax - CONFIG_INICIAL.cama.x0 >= 1200 - 1, 'la cama extendida no llega a 120 cm');
exigir(data.partes.filter((p) => p.perfil).length === 4, 'faltan los contornos de las placas y de las varillas');
exigir(data.decos.every((d) => d.id), 'decos sin id');

// ---- Diseño: mueble trasero de 500 mm de profundidad (la sección eléctrica también, con la cama colocada), cocina al centro, agua a la derecha ----
const cfgI = CONFIG_INICIAL;
const tra = data.partes.filter((p) => p.grupo === 'Mueble trasero');
exigir(cfgI.trasero.profundidad === 500, 'el mueble trasero debería tener 500 mm de profundidad');
exigir(cfgI.trasero.profundidadL === 500, 'la sección eléctrica debería tener 500 mm de profundidad (medida con la cama colocada)');
// Medidas tomadas en la van: puerta lateral de 98 cm, vigas de 22 cm, pasarruedas de 80 x 42,5 x 18,5 cm
const vn = cfgI.van;
exigir(vn.puertaLateral.largo === 980 && vn.puertaLateral.vigas === 175, 'la puerta lateral debería medir 980 mm y las vigas 175 mm (el pasarruedas se corrió 45 mm hacia adelante)');
exigir(vn.archLargo === 800 && vn.archAlto === 425 && vn.archIntrusion === 185, 'el pasarruedas debería medir 800 x 425 x 185 mm');
exigir(vn.archInicio + vn.archLargo + vn.puertaLateral.vigas + vn.puertaLateral.largo + vn.puertaLateral.desdeMamparo === vn.largo, 'el pasarruedas, las vigas y la puerta no suman el largo útil de la van');
exigir(cfgI.cama.largo === 1800, 'la cama debería medir 180 cm de largo');
exigir(vn.archAltoIzq === 380, 'el pasarruedas izquierdo, con su tapa, debería medir 380 mm de alto');
exigir(cfgI.cama.plataforma === vn.archAltoIzq + cfgI.materiales.fina.t + 15, 'la placa de la cama (15 mm) debería apoyar sobre la madera de 5 mm pegada al pasarruedas izquierdo: cama a 40 cm');
{
  const mad = data.partes.filter((q) => /^Madera sobre el pasarruedas izquierdo/.test(q.nombre));
  exigir(mad.length === 1 && mad[0].id === 'CAM-33' && mad[0].mat === 'fina', 'debería haber una sola madera de 5 mm sobre el pasarruedas izquierdo (CAM-33)');
  exigir(Math.abs(mad[0].y - vn.archAltoIzq) < 1e-6 && Math.abs(mad[0].sy - 5) < 1e-6 && mad[0].sx === vn.archIntrusion && mad[0].sz === vn.archLargo && mad[0].z === vn.archInicio && mad[0].x === 0, 'la madera de 5 mm debería cubrir la tapa de la caja: 185 x 800 mm a 380 mm de alto');
  exigir(Math.abs(mad[0].y + mad[0].sy - data.layout.cama.yB) < 1e-6, 'la cara de arriba de la madera debería quedar a ras de la cara de abajo de las placas (385 mm)');
}
exigir(cfgI.cama.plataforma === 400 && data.layout.cama.yB === 385 && data.layout.cama.yT === 400, 'la superficie de la cama debería estar a 400 mm y el panel central a 385 mm');
exigir(cfgI.cama.ancho === 710 && cfgI.cama.ancho + cfgI.cama.extension === 1200, 'la cama debería medir 71 cm cerrada y 120 cm abierta');
exigir(cfgI.cama.varillasPie === 3 && cfgI.cama.varillasCabecera === 6 && cfgI.cama.ranura.ancho === 100, 'la cama debería llevar 3 varillas en el módulo del pie y 6 en el de la cabecera, con ranuras de 100 mm');
{
  // Las dos placas y sus dos módulos llenan los 180 cm, del mamparo de la cama a la L del mueble trasero
  const camaP = data.partes.filter((q) => q.grupo === 'Cama');
  const zMin = Math.min(...camaP.map((q) => q.z));
  const zMaxC = Math.max(...camaP.map((q) => q.z + q.sz));
  exigir(Math.abs(zMaxC - data.layout.cama.zCab) < 0.5 && Math.abs(zMin - data.layout.cama.zPie) < 0.5 && zMaxC - zMin === cfgI.cama.largo, 'la cama debería ocupar los 180 cm completos');
  const pl = data.partes.filter((q) => /^Placa de/.test(q.nombre));
  exigir(pl.length === 2 && pl.every((q) => q.sx === cfgI.cama.ancho) && pl.every((q) => !q.recorte), 'las dos placas deberían medir lo mismo de ancho y no llevar recortes');
  const guia = data.partes.find((q) => /^Guía de la cabecera/.test(q.nombre));
  const frP = data.partes.find((q) => /^Frente del pie/.test(q.nombre));
  const pan = data.partes.find((q) => /^Panel central/.test(q.nombre));
  exigir(guia && frP && guia.sy === 400 && frP.sy === 400 && pan && pan.sy === 385, 'el frente del pie y la guía deberían medir 400 mm y el panel central 385 mm');
  const luzPlacas = pl.map((q) => q.z).sort((a, b) => a - b);
  exigir(Math.abs(luzPlacas[1] - (luzPlacas[0] + pl.find((q) => q.z === luzPlacas[0]).sz) - 3) < 0.01, 'las dos placas deberían dejar 3 mm de luz entre sí');
  // Las varillas salen de las ranuras de su placa (3 y 6) con 4 mm de luz y no se cuentan como hoja aparte
  for (const v of varillasM) {
    const placa = data.partes.find((q) => q.id === v.salidaDe);
    exigir(placa && placa.perfil.n === v.perfil.n && v.perfil.n === (/cabecera/.test(placa.nombre) ? 6 : 3), `las varillas ${v.id} deberían tener tantas varillas como ranuras tiene su placa`);
    exigir(Math.abs(v.perfil.anchoVarilla - (v.perfil.ancho - 2 * cfgI.cama.luzVarilla)) < 1e-6, `las varillas ${v.id} deberían entrar con la luz pedida`);
  }
}
exigir(Math.abs(vn.largo - cfgI.cama.largo - cfgI.trasero.profundidadL) >= 0 && vn.largo - cfgI.cama.largo - cfgI.trasero.profundidadL < vn.archInicio, 'la cama más la L deberían terminar antes del pasarruedas');
exigir(cfgI.trasero.ancho === 1560 && cfgI.trasero.ancho <= cfgI.van.ancho, 'el mueble trasero debería medir 1560 mm de ancho y caber en la van');
// Con el fondo inclinado el mueble entra en el hueco que deja la separación metálica: se controla en su propio bloque
exigir(cfgI.trasero.fondoInclinado || tra.every((p) => p.z + p.sz <= cfgI.van.largo + 0.5), 'el mueble trasero se sale del mamparo');

// Cada equipo y cada cable tiene un video propio (sin caer en el video genérico) y una ficha
const ids = [...data.equipos, ...e3.equipos].map((e) => e.id);
for (const id of ids) {
  exigir(VIDEOS[id], `el equipo ${id} no tiene lista de videos propia`);
  exigir(ELEMENTOS[id], `el equipo ${id} no tiene ficha en elementos.js`);
}
for (const c of [...e3.cables, ...e3.mangueras]) exigir(VIDEOS[c.video], `el cable ${c.id} usa un video que no existe: ${c.video}`);

// Los equipos no se pisan entre sí ni atraviesan la estructura del mueble (salvo los que encastran en la tapa)
const solapan = (a, b, tol = 0.5) =>
  a.x + a.sx > b.x + tol && b.x + b.sx > a.x + tol && a.y + a.sy > b.y + tol && b.y + b.sy > a.y + tol && a.z + a.sz > b.z + tol && b.z + b.sz > a.z + tol;
const interiores = [...data.equipos, ...e3.equipos.filter((e) => e.en === 'Mueble trasero')];
for (let i = 0; i < interiores.length; i++) {
  for (let j = i + 1; j < interiores.length; j++) {
    exigir(!solapan(interiores[i], interiores[j]), `los equipos ${interiores[i].id} y ${interiores[j].id} se pisan`);
  }
}
// La heladera asoma por la tapa (la tapa lleva el recorte), por eso también está encastrada
const ENCASTRADOS = ['fregadero', 'canilla', 'nevera'];
for (const e of interiores) {
  if (ENCASTRADOS.includes(e.id)) continue;
  for (const p of tra) exigir(!solapan(e, p), `el equipo ${e.id} atraviesa la pieza ${p.id} (${p.nombre})`);
}
// La heladera asoma por un calado de la tapa: entra con su luz justa, el calado cae entero dentro de la tapa y la tapa de la
// heladera asoma sobresale mm de la mesada
{
  const tp = tra.find((q) => /^Tapa \(un solo tablero\)/.test(q.nombre));
  const nv = data.equipos.find((q) => q.id === 'nevera');
  const h = tp && (tp.huecos || []).find((q) => q.aparato === 'nevera');
  const lz = cfgI.equipos.nevera.luz;
  exigir(h && h.tipo === 'calado', 'la tapa debería llevar el calado de la heladera');
  exigir(Math.abs(h.a1 - h.a0 - (nv.sx + 2 * lz)) < 1e-6 && Math.abs(h.b1 - h.b0 - (nv.sz + 2 * lz)) < 1e-6, 'el calado de la tapa debería medir la heladera más la luz por lado');
  exigir(tp.x + h.a0 <= nv.x - lz + 1e-6 && tp.x + h.a1 >= nv.x + nv.sx + lz - 1e-6 && tp.z + h.b0 <= nv.z - lz + 1e-6 && tp.z + h.b1 >= nv.z + nv.sz + lz - 1e-6, 'la heladera debería entrar entera por el calado');
  exigir(h.a0 > 12 && h.b0 > 12 && h.a1 < tp.sx - 12 && h.b1 < tp.sz - 12, 'el calado debería quedar a más de 12 mm de los bordes de la tapa');
  exigir(Math.abs(nv.y + nv.sy - (tp.y + tp.sy) - cfgI.equipos.nevera.sobresale) < 1e-6, 'la tapa de la heladera debería asomar sobresale mm sobre la tapa del mueble');
  exigir(nv.sy === cfgI.equipos.nevera.y, 'la heladera debería tener su alto completo');
  // El estante fijo la sostiene justo por debajo, pegado a la base de la heladera
  const eh = tra.find((q) => /^Estante de la heladera/.test(q.nombre));
  exigir(eh && Math.abs(eh.y + eh.sy - nv.y) < 1e-6, 'el estante de la heladera debería apoyar justo bajo ella');
  // El calado cae sobre el eléctrico, dentro de la parte de la tapa que llega hasta la L
  exigir(!tp.silueta || tp.silueta.tipo !== 'escalonL' || h.a1 <= tp.silueta.uEscalon, 'el calado de la heladera debería caer en la parte de la tapa sobre el eléctrico');
}
// Cintas del perfil que se dibujan en el 3D: la chapa (hasta ALTO_METAL) y los asientos (desde ALTO_ASIENTO), con z = mamparo + profundidad libre
{
  const cn = cintasDelPerfil(cfgI.van.largo);
  const libre = (y) => PERFIL_MAMPARO.find(([yy]) => yy === y)[1];
  exigir(cn.metal.length >= 3 && cn.metal[0][1] === 0 && cn.metal[0][0] === cfgI.van.largo + libre(0), 'la chapa debería empezar en el piso con la profundidad medida');
  exigir(cn.metal.every(([z, y]) => y <= ALTO_METAL && Math.abs(z - cfgI.van.largo - libre(y)) < 1e-9), 'la chapa debería seguir el perfil medido hasta su alto');
  exigir(cn.asientos.every(([z, y]) => y >= ALTO_ASIENTO && Math.abs(z - cfgI.van.largo - libre(y)) < 1e-9) && cn.asientos.some(([z, y]) => y === 817 && z === cfgI.van.largo), 'los asientos deberían seguir el perfil medido y tocar el plano a 817 mm');
  exigir(cn.metal.length + cn.asientos.length < PERFIL_MAMPARO.length, 'el hueco entre la chapa y los asientos no debería dibujarse');
}
// Los tres estantes sueltos son de la placa de 12 mm con la cara de arriba donde estaría con 15; el de la heladera carga peso y sigue de 15
{
  const t15 = cfgI.materiales.estructura.t;
  const t12 = cfgI.materiales.medio.t;
  const L0 = disposicionTrasero(cfgI);
  const tops = { 'Estante que cierra el compartimento eléctrico': L0.E.yEstante, 'Estante del anafe': L0.K.yEstante };
  for (const [nombre, yAbajo] of Object.entries(tops)) {
    const e = tra.find((q) => q.nombre.startsWith(nombre));
    exigir(e && e.mat === 'medio' && e.sy === t12, `${nombre} debería ser de 12 mm`);
    exigir(Math.abs(e.y + e.sy - (yAbajo + t15)) < 1e-6, `${nombre} debería tener la cara de arriba a la altura de la de 15 mm`);
  }
  const eh2 = tra.find((q) => /^Estante de la heladera/.test(q.nombre));
  exigir(eh2.mat === 'estructura' && eh2.sy === t15, 'el estante de la heladera debería seguir de 15 mm');
}
// Tabla de respaldo: de pie sobre la tapa, del divisor 1 a la pared derecha (no detrás de la heladera), pegada a la tapa y sin tocar los asientos
if (!(cfgI.trasero.respaldoAlto > 0)) {
  // Con alto 0 no hay tabla ni vinilo
  exigir(!tra.some((q) => /^Tabla de respaldo/.test(q.nombre)) && !data.decos.some((d) => /^Vinilo de mosaico/.test(d.nombre)), 'con respaldoAlto en 0 no debería haber tabla de respaldo ni vinilo');
} else {
  const rs = tra.find((q) => /^Tabla de respaldo/.test(q.nombre));
  const tp = tra.find((q) => /^Tapa \(un solo tablero\)/.test(q.nombre));
  const nv = data.equipos.find((q) => q.id === 'nevera');
  const tM = cfgI.materiales.estructura.t;
  exigir(rs && rs.mat === 'estructura' && tM === 15, 'debería haber una tabla de respaldo de 15 mm');
  exigir(rs.sy === cfgI.trasero.respaldoAlto && cfgI.trasero.respaldoAlto === 200 && rs.sz === tM, 'la tabla de respaldo debería medir 200 mm de alto y 15 de grosor');
  exigir(Math.abs(rs.x - (cfgI.trasero.divisor1 + tM)) < 1e-6 && Math.abs(rs.x + rs.sx - cfgI.trasero.ancho) < 1e-6, 'la tabla de respaldo debería ir de la cara derecha del divisor 1 a la pared derecha');
  exigir(rs.x >= nv.x + nv.sx, 'la tabla de respaldo no debería quedar detrás de la heladera');
  exigir(Math.abs(rs.y - (tp.y + tp.sy)) < 1e-6, 'la tabla de respaldo debería apoyar sobre la tapa');
  exigir(rs.z >= tp.z && rs.z + rs.sz <= tp.z + tp.sz + 1e-6, 'la tabla de respaldo debería apoyar entera sobre la tapa');
  // Pegada y atornillada a la tapa por el canto de abajo, y nada más
  const jr = data.juntas.filter((j) => j.cara === rs.id || j.canto === rs.id);
  exigir(jr.length === 1 && jr[0].cara === tp.id && jr[0].canto === rs.id && jr[0].eje === 'y' && jr[0].cola && jr[0].cantidad >= 5, 'la tabla de respaldo debería ir pegada y atornillada a la tapa por su canto de abajo');
  // Su cara de atrás queda 'aire' mm antes de los asientos en toda su altura
  const aireR = cfgI.trasero.respaldoAire;
  for (let y = rs.y; y <= rs.y + rs.sy; y += 10) {
    let sup = PERFIL_MAMPARO[PERFIL_MAMPARO.length - 1][1];
    for (let i = 1; i < PERFIL_MAMPARO.length; i++) {
      if (y <= PERFIL_MAMPARO[i][0]) {
        const [y0, d0] = PERFIL_MAMPARO[i - 1];
        const [y1, d1] = PERFIL_MAMPARO[i];
        sup = d0 + ((d1 - d0) * (y - y0)) / (y1 - y0);
        break;
      }
    }
    exigir(cfgI.van.largo + sup - (rs.z + rs.sz) >= aireR - 1e-6, `la tabla de respaldo toca los asientos a ${y} mm de altura`);
  }
  // La canilla integrada va sobre el borde del fregadero (dentro de su planta) y no choca con la tabla
  const cn = data.equipos.find((q) => q.id === 'canilla');
  const fg = data.equipos.find((q) => q.id === 'fregadero');
  exigir(cn.z + cn.sz <= rs.z, 'la canilla debería quedar delante de la tabla de respaldo');
  exigir(cn.x >= fg.x && cn.x + cn.sx <= fg.x + fg.sx && cn.z >= fg.z && cn.z + cn.sz <= fg.z + fg.sz, 'la canilla integrada debería quedar sobre el borde del fregadero, dentro de su planta');
  // La bomba va debajo del fregadero (no se ve), colgada del costado derecho: sobre el calado de la tapa abatible y bajo el fondo de la cubeta
  const bm = data.equipos.find((q) => q.id === 'bomba');
  const cd = tra.find((q) => q.nombre === 'Costado derecho');
  const Lw = disposicionTrasero(cfgI);
  exigir(bm.x >= fg.x && bm.x + bm.sx <= fg.x + fg.sx && bm.z >= fg.z && bm.z + bm.sz <= fg.z + fg.sz, 'la bomba debería quedar debajo del fregadero (dentro de su planta)');
  exigir(bm.y + bm.sy <= fg.y - 3, `la bomba (tope a ${bm.y + bm.sy} mm) debería quedar bajo el fondo de la cubeta (${fg.y} mm) con aire`);
  exigir(bm.y >= Lw.W.tapa.y1 + 5, 'la bomba debería ir sobre el calado de la tapa abatible, en la madera del costado');
  exigir(bm.y >= Lw.W.yTopeBidones + 5, 'la bomba debería quedar sobre los bidones');
  exigir(cd.x - (bm.x + bm.sx) >= 0 && cd.x - (bm.x + bm.sx) <= 6, 'la bomba debería quedar contra el costado derecho (a menos de 6 mm), para fijarla a esa pared');
  exigir(!tra.some((q) => /^Estante sobre los bidones/.test(q.nombre)), 'sobre los bidones no debería haber estante');
  // El vinilo cubre toda la cara de adelante
  const vin = data.decos.find((d) => /^Vinilo de mosaico/.test(d.nombre));
  exigir(vin && vin.x === rs.x && vin.sx === rs.sx && vin.sy === rs.sy && vin.z < rs.z, 'el vinilo debería cubrir la cara de adelante de la tabla de respaldo');
  // Es la última pieza del mueble trasero: no corre ningún id de las demás
  exigir(tra[tra.length - 1] === rs, 'la tabla de respaldo debería ser la última pieza del mueble trasero');
}
// Orden del mueble trasero, visto desde la puerta trasera: eléctrico a la izquierda, cocina al centro y agua a la derecha
const eqE = (id) => e3.equipos.find((q) => q.id === id) || data.equipos.find((q) => q.id === id);
const centroX = (id) => eqE(id).x + eqE(id).sx / 2;
const xDiv1 = cfgI.trasero.divisor1;
const xDiv2 = cfgI.trasero.divisor2;
{
  // La batería, el inversor y el DC-DC van en la sección de la izquierda; la caja de fusibles y el fusible ANL van en la bahía de abajo del cajón (sección de la cocina), cerrada por los dos divisores
  for (const id of ['bateria', 'inversor', 'dcdc']) {
    const e = eqE(id);
    exigir(e && e.x + e.sx <= xDiv1, `${id} debería estar en la sección eléctrica (izquierda)`);
    exigir(e && freg_dist(e) >= 400, `${id} debería quedar lejos del fregadero`);
  }
  for (const id of ['fusibles', 'fusiblePrincipal']) {
    const e = eqE(id);
    exigir(e && e.x >= xDiv1 && e.x + e.sx <= xDiv2, `${id} debería estar en la bahía de cables (abajo de la cocina), entre los dos divisores`);
    exigir(e && freg_dist(e) >= 40, `${id} debería quedar separado del fregadero por el divisor del agua`);
  }
}
exigir(centroX('nevera') < xDiv1, 'la heladera debería estar en la sección eléctrica (arriba de la batería)');
for (const id of ['anafe', 'cartucho', 'cartucho2']) {
  exigir(centroX(id) > xDiv1 && centroX(id) < xDiv2, `${id} debería estar en la sección de la cocina (centro)`);
}
for (const id of ['fregadero', 'bidon1', 'bidon2', 'bomba', 'canilla']) {
  exigir(eqE(id).x >= xDiv2, `${id} debería estar en la sección del agua (derecha)`);
}
const bat = eqE('bateria');
exigir(bat.sx === 295 && bat.sy === 278 && bat.sz === 200, 'la batería debería medir 295 x 278 x 200 mm (ancho, alto, profundidad)');
// La bahía de los disyuntores va por debajo del cajón de cubiertos: el divisor 1 la separa de la batería y solo lleva tres huecos chicos (ranura, pasacables bajo y pasacables entre estantes)
{
  const Lc = disposicionTrasero(CONFIG_INICIAL);
  const div1 = data.partes.find((p) => p.nombre === 'Divisor eléctrico y cocina');
  const hvs = div1 ? (div1.huecos || []).filter((h) => h.tipo === 'ventana') : [];
  exigir(hvs.length === 3, 'el divisor eléctrico y cocina debería llevar solo tres huecos: la ranura de los cables de la batería, el pasacables bajo del DC-DC y el inversor, y el pasacables entre estantes');
  if (hvs.length === 3) {
    const [hr, hf, hp] = hvs;
    // Ranura: deja pasar los cables de los dos bornes (que salen de costado, hacia el divisor) con margen abajo y adelante
    exigir(hr.a0 >= 10 && hr.b0 >= 30, 'la ranura del divisor debería dejar marco abajo y adelante (al menos 10 y 30 mm)');
    exigir(div1.y + hr.a0 <= Lc.E.borne.y && div1.y + hr.a1 >= Lc.E.borne.y, 'la ranura del divisor debería quedar a la altura de los bornes');
    exigir(div1.z + hr.b0 <= Lc.E.borne.z && div1.z + hr.b1 >= Lc.E.borneNegativo.z, 'la ranura del divisor debería abarcar los dos bornes (positivo y negativo)');
    const fondoAhi = div1.silueta.uAr + (div1.silueta.uAb - div1.silueta.uAr) * (1 - hr.a1 / div1.sy);
    exigir(hr.b1 <= fondoAhi - 30, `la ranura del divisor debería dejar 30 mm hasta el fondo inclinado a su altura (b1 ${hr.b1}, fondo ${fondoAhi.toFixed(0)})`);
    // Pasacables bajo: por ahí cruzan el cable del DC-DC (contra el divisor) y el del inversor, que pasa por encima del DC-DC
    exigir(hf.a0 >= 10 && hf.b0 >= 10, 'el pasacables bajo del divisor debería dejar marco abajo y adelante');
    exigir(div1.y + hf.a0 <= Lc.E.cruces.yDc - 10 && div1.y + hf.a1 >= Lc.E.cruces.yInv + 10 && div1.y + hf.a1 <= Lc.E.yEstante - 60, 'el pasacables bajo debería abarcar las alturas de los dos cables y quedar lejos del estante');
    exigir(div1.z + hf.b0 <= Lc.E.dcdc.z + 30 && div1.z + hf.b1 >= Lc.E.dcdc.z + 55, 'el pasacables bajo debería quedar a la altura del DC-DC, adelante');
    // Pasacables entre estantes: el que sube al tablero y a la heladera, adelante
    exigir(div1.y + hp.a0 >= Lc.E.yEstante + 15 && div1.y + hp.a1 <= Lc.E.yEstanteNevera, 'el pasacables del divisor debería quedar entre los dos estantes del compartimento eléctrico');
    exigir(hp.b0 >= 10 && hp.b1 <= 120, 'el pasacables del divisor debería quedar adelante, cerca del tablero');
    exigir(hr.a1 < hf.a0 || hf.a1 < hr.a0 || hr.b1 < hf.b0 || hf.b1 < hr.b0, 'la ranura y el pasacables bajo del divisor no deberían tocarse');
    exigir(hf.a1 < hp.a0 - 10, 'el pasacables bajo y el de entre estantes no deberían tocarse');
  }
  exigir(Lc.E.bajoK && Lc.E.bajoK.x0 === Lc.sec.K.x0 && Lc.E.bajoK.x1 === Lc.sec.K.x1 && Lc.E.bajoK.y1 === Lc.K.cajon.y0, 'el hueco de abajo de la cocina debería ser parte del compartimento eléctrico y llegar hasta el cajón de cubiertos');
  // La batería, el inversor y el DC-DC van en la parte izquierda: la batería con los bornes de costado (los dos del lado que mira al divisor) y aire para los terminales
  for (const k of ['bateria', 'aislante', 'calefactor', 'inversor', 'dcdc']) {
    const q = Lc.E[k];
    exigir(q && q.x >= Lc.sec.E.x0 && q.x + q.sx <= Lc.sec.E.x1, `${k} debería quedar dentro de la parte izquierda del compartimento eléctrico`);
  }
  const bt = Lc.E.bateria;
  exigir(Lc.sec.E.x1 - (bt.x + bt.sx) >= 55, 'la batería debería dejar al menos 55 mm de aire entre su cara de bornes y el divisor');
  for (const [k, p] of [['positivo', Lc.E.borne], ['negativo', Lc.E.borneNegativo]]) {
    exigir(Math.abs(p.x - (bt.x + bt.sx)) < 1 && p.y > bt.y && p.y < bt.y + bt.sy && p.z > bt.z && p.z < bt.z + bt.sz, `el borne ${k} debería estar en la cara de costado de la batería que mira al divisor`);
  }
  // El inversor y el DC-DC van adelante, el DC-DC contra el divisor y el inversor a su izquierda, bajo el estante y sin pisar la batería
  exigir(Lc.E.inversor.z === Lc.E.dcdc.z && Lc.E.inversor.x + Lc.E.inversor.sx <= Lc.E.dcdc.x && Lc.E.dcdc.z + Lc.E.dcdc.sz < bt.z - 100, 'el inversor y el DC-DC deberían ir adelante en fila, bien delante de la batería');
  // Lo del día a día va en la bahía bajo el cajón, a la vista al abrir la puerta: los tres disyuntores, la caja de fusibles y el fusible ANL
  const pb = Lc.E.puertaBahia;
  exigir(pb && Math.abs(pb.x1 - Lc.hueco.K.x1) < 0.01, 'la bahía de cables debería tener puerta, hasta el montante derecho de la cocina');
  for (const k of ['cb1', 'cb2', 'cb3', 'fusibles', 'anl']) {
    const q = Lc.E[k];
    exigir(q && q.x >= Lc.E.bajoK.x0 && q.x + q.sx <= Lc.E.bajoK.x1 && q.y >= Lc.E.bajoK.y0 && q.y + q.sy <= Lc.E.bajoK.y1 - 10, `${k} debería quedar dentro de la bahía de cables, bajo el cajón de cubiertos`);
    exigir(pb && q.x >= pb.x0 && q.x + q.sx <= pb.x1, `${k} debería quedar a la vista al abrir la puerta de la bahía`);
  }
  // La puerta abre sin tocar la cama recogida: su borde libre queda a la derecha del portal
  const camaX1 = cfgI.cama.x0 + cfgI.cama.ancho + 15;
  const puertaB = tra.find((q) => /^Puerta de la bahía de cables/.test(q.nombre));
  exigir(puertaB && puertaB.x >= camaX1 && Math.abs(puertaB.x - pb.x0 - 2) < 0.01 && Math.abs(puertaB.x + puertaB.sx - pb.x1 + 2) < 0.01, 'la puerta de la bahía debería salir a la derecha del portal de la cama y llegar al montante con 2 mm de luz');
  exigir(puertaB && puertaB.sx >= 200 && puertaB.sx <= 240, `la puerta de la bahía debería medir unos 23 cm de ancho (mide ${puertaB && puertaB.sx})`);
  const tira = tra.find((q) => /^Frente cocina - plancha fija/.test(q.nombre));
  exigir(tira && Math.abs(tira.x + tira.sx - pb.x0) < 0.01 && Math.abs(tira.x - Lc.hueco.K.x0) < 0.01 && tira.id === 'TRA-18' && puertaB.id === 'TRA-21', 'la plancha fija de abajo del cajón (TRA-18) debería quedar a la izquierda de la puerta de la bahía (TRA-21)');
  const ter = Lc.E.termostato;
  exigir(Math.abs(ter.x + ter.sx - Lc.sec.E.x1) < 0.5 && ter.y + ter.sy <= div1.y + hvs[0].a0 + 0.5, 'el termostato debería ir fijo sobre el divisor, justo bajo la ranura');
}
exigir(bat.y + bat.sy < cfgI.cama.plataforma - 20, 'la batería debería quedar bajo el plano de la cama');
function freg_dist(e) {
  const f = data.equipos.find((q) => q.id === 'fregadero');
  return f.x - (e.x + e.sx);
}
// Nido del anafe portátil (sin gas fijo): el anafe va fijo y acostado sobre un estante, abierto al pasillo y bajo la tapa de secado (una plancha
// que sale de la tapa y sube); debajo, un cajón de cubiertos con los dos cartuchos y una plancha fija.
const dispo = disposicionTrasero(cfgI);
const Kd = dispo.K;
{
  const ana = data.equipos.find((e) => e.id === 'anafe');
  const car = data.equipos.filter((e) => /^cartucho/.test(e.id));
  exigir(car.length === 2, 'debería haber dos cartuchos: uno para conectar y uno de repuesto');
  // El anafe va acostado con las medidas de la configuración: ancho (y), grosor (x) y largo (z)
  exigir(Math.abs(ana.sx - cfgI.equipos.anafe.y) < 0.01 && Math.abs(ana.sy - cfgI.equipos.anafe.x) < 0.01 && Math.abs(ana.sz - cfgI.equipos.anafe.z) < 0.01, 'el anafe va acostado con las medidas de la configuración (ancho, grosor y largo)');
  exigir(ana.x >= dispo.hueco.K.x0 - 0.01 && ana.x + ana.sx <= dispo.hueco.K.x1 + 0.01, 'el anafe debería pasar entre los montantes del frente');
  exigir(Math.abs(ana.y - Kd.yAnafe) < 0.01, 'el anafe debería apoyar sobre el estante');
  exigir(ana.y + ana.sy <= dispo.yTapa - 40, 'el anafe debería dejar al menos 40 mm de aire bajo la tapa');
  exigir(ana.z >= dispo.zF - 0.01 && ana.z + ana.sz <= dispo.zFondo + 0.01, 'el anafe debería quedar entre el plano del frente y el fondo');
  // Contra el fondo inclinado: el fondo, medido a la altura de la cara de arriba del anafe, no lo toca
  exigir(ana.z + ana.sz <= planoFondo(cfgI).zFrente(ana.y + ana.sy) + 0.01, 'el anafe no debería tocar el fondo inclinado a la altura de su cara de arriba');
  // Los cartuchos viajan parados dentro del cajón de cubiertos y salen con él
  const piso = tra.find((p) => p.nombre === 'Cajón de cubiertos - piso del cajón');
  const latI = tra.filter((p) => p.nombre === 'Cajón de cubiertos - lateral');
  const trasera = tra.find((p) => p.nombre === 'Cajón de cubiertos - trasera');
  exigir(piso && latI.length === 2 && trasera, 'falta la caja del cajón de cubiertos');
  for (const c of car) {
    exigir(c.cajon === 'cajón de cubiertos', `${c.id} debería ir dentro del cajón de cubiertos`);
    exigir(Math.abs(c.y - (piso.y + piso.sy)) < 0.01 && c.y + c.sy <= latI[0].y + latI[0].sy, `${c.id} debería apoyar en el piso del cajón y no pasar de sus laterales`);
    exigir(c.x >= Math.min(...latI.map((l) => l.x + l.sx)) && c.x + c.sx <= Math.max(...latI.map((l) => l.x)) + 0.01, `${c.id} debería quedar entre los laterales del cajón`);
    exigir(c.z >= piso.z && c.z + c.sz <= trasera.z + 0.01, `${c.id} debería quedar entre la delantera y la trasera del cajón`);
  }
  exigir(!solapan(car[0], car[1]), 'los dos cartuchos no pueden pisarse');
  // Sin gas fijo: ni garrafa, ni regulador, ni llave de corte, ni detector de GLP, ni asiento redondo en la base
  exigir(!data.equipos.some((e) => /garrafa|regulador|valvulaGas|detectorGas/.test(e.id)), 'ya no debería haber equipos de gas fijo');
  exigir(!e3.mangueras.some((m) => m.tipo === 'gas'), 'ya no debería haber mangueras de gas');
  const baseK = tra.find((p) => p.nombre === 'Base');
  exigir(baseK && !(baseK.huecos || []).some((h) => h.tipo === 'asiento'), 'la base ya no lleva el círculo del asiento');
  exigir(!tra.some((p) => /garrafa/i.test(p.nombre)), 'ninguna pieza del mueble debería nombrar la garrafa');
  exigir(!tra.some((p) => /Cajón de la garrafa|cajón del gas/i.test(p.nombre)), 'ya no debería haber un cajón de la garrafa');
  // Ya no hay guardado ni puerta del anafe, ni los dos cajones de cocina
  exigir(!tra.some((p) => /guardado|^Puerta del anafe|Cajón de cocina|cajón de cocina/i.test(p.nombre)), 'ya no debería haber guardado del anafe ni cajones de cocina');
  // El frente del nido queda abierto: ninguna pieza cubre el hueco entre los montantes arriba del travesaño, en el plano del frente
  const tapaNido = tra.filter((p) => p.z < dispo.zIn - 0.01 && p.z + p.sz > dispo.zF + 0.01 && p.x < dispo.hueco.K.x1 - 0.01 && p.x + p.sx > dispo.hueco.K.x0 + 0.01 && p.y + p.sy > Kd.yAnafe + 0.01 && p.y < dispo.yTapa - 0.01);
  exigir(tapaNido.length === 0, `el frente del nido debería quedar abierto, y lo tapa ${tapaNido.map((p) => p.id)}`);
  // Travesaño bajo el anafe, frente del cajón de cubiertos y plancha fija de abajo: cada uno en su altura, sin pisarse
  const sill = tra.find((p) => p.nombre === 'Frente cocina - travesaño del anafe');
  const frC = tra.find((p) => p.nombre === 'Frente cajón de cubiertos');
  const plancha = tra.find((p) => /^Frente cocina - plancha fija/.test(p.nombre));
  exigir(sill && frC && plancha, 'faltan el travesaño del anafe, el frente del cajón o la plancha fija');
  exigir(Math.abs(sill.y + sill.sy - Kd.yAnafe) < 0.01 && frC.y + frC.sy <= sill.y && plancha.y + plancha.sy <= frC.y, 'el travesaño, el frente del cajón y la plancha fija deberían ir uno sobre otro sin pisarse');
  exigir(Math.abs(plancha.y - dispo.yBase) < 0.01 && plancha.sy > 380, 'la plancha fija debería ir de la base hasta el cajón');
  exigir(!frC.abre && !plancha.abre, 'ni el frente del cajón ni la plancha deberían abrir la ficha de un equipo');
  // Tapa de secado: la tapa lleva una muesca abierta al frente y de ella sale una plancha a ras, con 2 mm de luz, que cuelga del borde de atrás
  const tapaT = tra.find((p) => p.nombre === 'Tapa (un solo tablero)');
  const mu = tapaT.silueta && tapaT.silueta.muesca;
  exigir(mu && Math.abs(mu.u0 - Kd.muesca.x0) < 0.01 && Math.abs(mu.u1 - Kd.muesca.x1) < 0.01, 'la tapa debería llevar la muesca de la cocina (entre los montantes)');
  exigir(tapaT.silueta.cmds.length >= 9 && tapaT.silueta.cmds.some((c) => Math.abs(c.u - Kd.muesca.x0) < 0.01), 'el contorno de la tapa debería dar la vuelta a la muesca');
  const sec = tra.filter((p) => p.bisagraTecho);
  exigir(sec.length === 1 && sec[0].bisagraTecho === 'z+', 'debería haber una sola tapa de secado, con la bisagra atrás');
  const ts = sec[0];
  exigir(Math.abs(ts.y - tapaT.y) < 0.01 && Math.abs(ts.sy - tapaT.sy) < 0.01, `${ts.id} debería quedar a ras de la tapa`);
  exigir(ts.x >= Kd.muesca.x0 + 1.9 && ts.x + ts.sx <= Kd.muesca.x1 - 1.9 && ts.z >= tapaT.z - 0.01 && ts.z + ts.sz <= Kd.muesca.z1 - 1.9, `${ts.id} debería entrar en la muesca con 2 mm de luz`);
  exigir(ts.huecos && ts.huecos.length === 1 && ts.huecos[0].tipo === 'agarradera', `${ts.id} debería llevar su agarradera`);
  exigir(!ts.abre, `${ts.id} no debería abrir la ficha de un equipo`);
  const lis = tra.filter((p) => /^Listón de apoyo de la tapa de secado/.test(p.nombre));
  exigir(lis.length === 2 && lis.every((l) => Math.abs(l.y + l.sy - dispo.yTapa) < 0.01), 'debería haber dos listones de apoyo pegados bajo la tapa');
  exigir(lis.some((l) => ts.x < l.x + l.sx - 5 && ts.x >= l.x) && lis.some((l) => ts.x + ts.sx > l.x + 5 && ts.x + ts.sx <= l.x + l.sx), `${ts.id} debería apoyar sus dos bordes en los listones`);
  // Abierta, la tapa queda parada contra la tabla de respaldo, sin pasar del techo (en el centro) ni cortar la tabla
  const abNido = planAbrir(data);
  const mT = abNido.porParte[ts.id];
  exigir(mT && mT.tipo === 'tapaX' && Math.abs(mT.giro - Math.PI / 2) < 1e-6, `${ts.id} debería girar 90 grados hacia arriba, sobre el eje en x`);
  exigir(Math.abs(mT.pivote[0] - (ts.y + ts.sy)) < 0.01 && Math.abs(mT.pivote[1] - (ts.z + ts.sz)) < 0.01, `${ts.id} debería girar sobre su borde de atrás, por la cara de arriba`);
  exigir(Math.abs(Kd.alturaTapaAbierta - (ts.y + ts.sy + ts.sz)) < 0.01, 'la altura de la tapa abierta debería ser la de la cara de arriba más su largo');
  exigir(Kd.alturaTapaAbierta < Kd.techoCentro - 30, `${ts.id} abierta debería dejar 30 mm bajo el techo en el centro (${Math.round(Kd.alturaTapaAbierta)} contra ${Math.round(Kd.techoCentro)} mm)`);
  exigir(Kd.techoCentro >= cfgI.van.alto, 'el techo en el centro no puede ser más bajo que la pared');
  const resp = tra.find((p) => p.nombre === 'Tabla de respaldo (cocina y agua)');
  exigir(resp && ts.z + ts.sz <= resp.z + 0.01 && ts.x >= resp.x && ts.x + ts.sx <= resp.x + resp.sx, `${ts.id} parada no debería cortar la tabla de respaldo`);
  // Los cartuchos salen con el cajón de cubiertos al abrir
  for (const c of car) exigir(abNido.porEquipo[c.id] && abNido.porEquipo[c.id].tipo === 'cajon', `${c.id} debería salir con el cajón al abrir`);
}
// Compartimento eléctrico: se entra por una puerta en el costado izquierdo (la que se ve al abrir la puerta corrediza), no por debajo de la cama
{
  const cI = tra.find((p) => p.nombre === 'Costado izquierdo');
  const hp = (cI.huecos || []).find((h) => h.tipo === 'puerta');
  exigir(hp, 'el costado izquierdo debería llevar el calado de la puerta lateral');
  const pl = tra.find((p) => /^Puerta lateral/.test(p.nombre));
  exigir(pl && pl.abre === 'bateria' && pl.x === 0, 'falta la puerta lateral del compartimento eléctrico o no está contra la pared');
  exigir(pl.z >= cI.z + hp.b0 && pl.z + pl.sz <= cI.z + hp.b1 && pl.y >= cI.y + hp.a0 && pl.y + pl.sy <= cI.y + hp.a1, 'la puerta lateral debería entrar en su calado');
  exigir(pl.z >= vn.largo - cfgI.trasero.profundidadL - 1 && pl.z + pl.sz <= vn.largo, 'la puerta lateral debería quedar a la altura del compartimento eléctrico');
  exigir(!tra.some((p) => /^Puerta de la batería/.test(p.nombre)), 'la puerta de la batería por debajo de la cama ya no existe');
  exigir(tra.some((p) => /^Frente fijo del eléctrico/.test(p.nombre)), 'falta el frente fijo del eléctrico');
}
// Frente eléctrico: una sola plancha de montante a montante (TRA-15), sin puertas ni cajones y sin enlace a la ficha de un equipo
{
  const planchas = tra.filter((p) => /^Frente fijo del eléctrico/.test(p.nombre));
  exigir(planchas.length === 1 && planchas[0].id === 'TRA-15' && !planchas[0].abre, 'el frente eléctrico debería ser una sola plancha (TRA-15)');
  exigir(!tra.some((p) => /^(Tablero del panel|Frente fijo de la heladera|Frente de la heladera)/.test(p.nombre)), 'ya no deberían quedar el tablero, el frente de la heladera ni su travesaño como piezas aparte');
  const LE = disposicionTrasero(cfgI);
  exigir(planchas[0] && Math.abs(planchas[0].y - LE.yBase) < 0.01 && Math.abs(planchas[0].y + planchas[0].sy - LE.yTapa) < 0.01, 'la plancha del frente eléctrico debería ir de la base a la tapa');
}
// La puerta de servicio y la tapa de los bidones se eligen como madera (TRA-xx), no abren la ficha de un equipo
exigir(tra.filter((p) => /^(Puerta de servicio|Tapa abatible de los bidones)/.test(p.nombre)).length === 2 && !tra.some((p) => /^(Puerta de servicio|Tapa abatible de los bidones)/.test(p.nombre) && p.abre), 'la puerta de servicio y la tapa deberían ser maderas comunes (sin abrir la ficha de un equipo)');
// Frente del agua: una sola plancha de divisor a costado, de la base a la tapa, con el calado de la puerta de servicio (sin montantes ni travesaños)
{
  const Lf = disposicionTrasero(cfgI);
  const pl = tra.find((p) => /^Frente agua - plancha con calado/.test(p.nombre));
  const ps = tra.find((p) => /^Puerta de servicio/.test(p.nombre));
  exigir(pl && ps && !tra.some((p) => /^Frente agua - (montante|travesaño|plancha fija)|^Puerta de los bidones|^Puerta bajo el fregadero/.test(p.nombre)), 'el frente del agua debería ser una sola plancha con calado y una sola puerta, la de servicio');
  exigir(pl.id === 'TRA-22' && ps.id === 'TRA-23', `la plancha del agua y la puerta de servicio deberían ser TRA-22 y TRA-23 (son ${pl.id} y ${ps.id})`);
  exigir(Math.abs(pl.x - cfgI.trasero.divisor2) < 0.01 && Math.abs(pl.x + pl.sx - tra.find((p) => p.nombre === 'Costado derecho').x) < 0.01 && Math.abs(pl.y - Lf.yBase) < 0.01 && Math.abs(pl.y + pl.sy - Lf.yTapa) < 0.01, 'la plancha del agua debería ir del divisor 2 al costado derecho y de la base a la tapa');
  const hp = (pl.huecos || []).find((h) => h.tipo === 'puerta');
  exigir(hp && Math.abs(pl.y + hp.b0 - Lf.W.yPuertaFregadero) < 0.01 && Math.abs(pl.y + hp.b1 - Lf.W.yPuertaFregaderoFin) < 0.01, 'el calado debería empezar donde empieza la puerta de servicio y terminar donde termina');
  exigir(hp && Math.abs(ps.x - (pl.x + hp.a0) - 2) < 0.01 && Math.abs((pl.x + hp.a1) - (ps.x + ps.sx) - 2) < 0.01 && Math.abs(ps.y - (pl.y + hp.b0) - 2) < 0.01 && Math.abs((pl.y + hp.b1) - (ps.y + ps.sy) - 2) < 0.01, 'la puerta de servicio debería salir del calado con 2 mm de luz por lado');
  exigir(pl.y + hp.b0 >= Lf.W.yTopeBidones && pl.y + hp.b0 - Lf.W.yTopeBidones <= 8 - 0.01 + 2, 'el calado debería empezar justo sobre los bidones (hasta 8 mm)');
  exigir(ps.y >= Lf.W.yTopeBidones && ps.y - (Lf.W.yTopeBidones) <= 8, 'la puerta de servicio debería empezar justo sobre los bidones (hasta 8 mm)');
  exigir(ps.y + ps.sy <= Lf.yTapa - 30, 'la puerta de servicio debería dejar un travesaño bajo la tapa');
  exigir(ps.sy >= 200, `la puerta de servicio debería dar acceso a las mangueras y la bomba (mide ${ps.sy} mm)`);
}
exigir(!tra.some((p) => /Cajón de bidones|Frente cajón de bidones/.test(p.nombre)), 'ya no debería haber cajón de bidones');
// Sección eléctrica: todo al piso y bajo el plano de la cama; el tablero con interruptores y enchufes, sobre la cama
for (const id of ['bateria', 'inversor', 'dcdc', 'fusibles', 'fusiblePrincipal']) {
  const e = eqE(id);
  exigir(e.y < 60 && e.y + e.sy < cfgI.cama.plataforma - 20, `${id} debería ir al piso y bajo el plano de la cama`);
}
for (const id of ['panelSwitches', 'enchufe1', 'enchufe2']) {
  const e = eqE(id);
  exigir(e.y >= cfgI.cama.plataforma && e.x + e.sx <= xDiv1, `${id} debería estar en el tablero, sobre la cama y en la sección eléctrica`);
}
// La cama termina contra el frente de la L, y el cajón de cubiertos queda sobre la cama
exigir(Math.abs(data.layout.cama.zCab - (vn.largo - cfgI.trasero.profundidadL)) < 0.5, 'la cama debería terminar contra el frente de la L del mueble trasero');
exigir(tra.find((p) => p.nombre === 'Frente cajón de cubiertos').y > cfgI.cama.plataforma, 'el cajón de cubiertos debería quedar sobre la cama');
// Cuatro tiras LED con el mismo inicio y fin (dos centrales junto a la claraboya, dos laterales cerca de las paredes) y extractor sin conexión
const tiras = ['ledA', 'ledB', 'ledC', 'ledD'].map((id) => e3.equipos.find((e) => e.id === id));
exigir(tiras.every(Boolean), 'faltan las cuatro tiras LED');
exigir(!e3.equipos.some((e) => e.id === 'ledE') && CONFIG_INICIAL.led.tiras === 4, 'debería haber exactamente cuatro tiras LED y ninguna central detrás del extractor');
exigir(tiras.every((t) => t.z === tiras[0].z && t.sz === tiras[0].sz && t.sz >= 1900), 'las cuatro tiras LED deberían empezar y terminar en el mismo lugar');
const [tA, tB, tC, tD] = tiras;
const cx = (t) => t.x + t.sx / 2;
exigir(cx(tA) < cx(tB) && cx(tC) < cx(tA) && cx(tD) > cx(tB), 'las laterales (3 y 4) deberían quedar fuera de las centrales (1 y 2), cerca de las paredes');
exigir(cx(tC) < 400 && CONFIG_INICIAL.van.ancho - cx(tD) < 400, 'las tiras laterales deberían quedar cerca de las paredes de la van');
exigir(!e3.cables.some((c) => c.desde === 'extractor' || c.hasta === 'extractor'), 'el extractor no debería tener cable');
const ex = e3.equipos.find((e) => e.id === 'extractor');
exigir(ex && ex.sx === 310 && ex.sz === 310, 'el extractor debería medir 310 x 310 mm con el marco');
// Las dos tiras centrales pasan por los costados de la claraboya, a 6 cm del marco o más, sin tocarla
exigir(Math.min(ex.x - (tA.x + tA.sx), tB.x - (ex.x + ex.sx)) >= 59, 'las tiras centrales deberían quedar a 6 cm o más del marco del extractor');
exigir(!tiras.some((t) => solapan(t, ex)), 'una tira LED toca el extractor');
exigir(ELECTRICA_INICIAL.switches.length === 5 && !ELECTRICA_INICIAL.switches.includes('Extractor'), 'el panel debería tener 5 interruptores sin el extractor');
exigir(/centrales/.test(ELECTRICA_INICIAL.switches[0]) && /laterales/.test(ELECTRICA_INICIAL.switches[1]) && /Lámpara/.test(ELECTRICA_INICIAL.switches[2]), 'los interruptores 1, 2 y 3 deberían ser luces centrales, laterales y lámpara');
exigir(e3.cables.some((c) => c.id === 'c_panel_ledC') && e3.cables.some((c) => c.id === 'c_panel_ledD') && !e3.cables.some((c) => /ledC.*centro/.test(c.nombre)), 'faltan los cables de las tiras laterales');
// Lámpara flexible: pared izquierda, sobre la viga de 22 cm, a la altura del pecho acostado; el cable va por el techo y baja por la viga
const lam = e3.equipos.find((e) => e.id === 'lampara');
const zViga0 = vn.archInicio + vn.archLargo;
exigir(lam && lam.x < 40, 'la lámpara debería estar pegada a la pared izquierda');
exigir(lam && lam.z >= zViga0 && lam.z + lam.sz <= zViga0 + vn.puertaLateral.vigas, 'la lámpara debería quedar sobre la viga de 22 cm entre el pasarruedas y la puerta');
exigir(lam && lam.y > cfgI.cama.plataforma + 100 && lam.y + lam.sy < cfgI.cama.plataforma + 400, 'la lámpara debería quedar a la altura del pecho de quien está acostado (sobre la cama)');
exigir(e3.escenario.some((q) => /Viga sin aislar \(izquierda\)/.test(q.nombre)), 'falta la viga izquierda en el escenario');
const cLam = e3.cables.find((c) => c.id === 'c_panel_lampara');
exigir(cLam && cLam.hasta === 'lampara' && cLam.puntos.some((p) => p[1] >= vn.alto - 20), 'el cable de la lámpara debería ir por el techo');
const ult = cLam.puntos.slice(-2);
exigir(ult[0][0] === ult[1][0] && ult[0][2] === ult[1][2] && ult[0][1] > ult[1][1] + 300, 'el cable de la lámpara debería bajar recto por la viga hasta la lámpara');
exigir(ult[1][2] >= zViga0 && ult[1][2] <= zViga0 + vn.puertaLateral.vigas, 'el cable de la lámpara debería bajar por la viga de 22 cm');
exigir(CARGAS_INICIALES.some((c) => c.id === 'lampara') && CARGAS_INICIALES.some((c) => c.id === 'ledD') && !CARGAS_INICIALES.some((c) => /centro/.test(c.nombre)), 'las cargas deberían tener las cuatro tiras y la lámpara, sin la tira central');
exigir(ele.caminos.some((c) => /lámpara/.test(c.nombre)) && ele.caminos.some((c) => /LED 4/.test(c.nombre)), 'faltan los caminos de la lámpara o de la tira 4');
// Botones push: uno por frente, sobre la cara del frente, sin pisar otras piezas
const cuentaB = {};
for (const b of data.botones) cuentaB[b.grupo] = (cuentaB[b.grupo] || 0) + 1;
exigir(cuentaB['Mueble trasero'] === 5 && cuentaB.Cama === 3 && cuentaB['Mueble derecho'] === 4, `cantidad de botones push inesperada: ${JSON.stringify(cuentaB)}`);
const botonesDeco = data.decos.filter((d) => d.forma === 'boton');
exigir(botonesDeco.length === data.botones.length, 'cada botón debería dibujarse en el 3D');
for (const b of data.botones) {
  const fr = data.partes.find((p) => p.grupo === b.grupo && p.nombre === b.nombre);
  exigir(fr, `el botón "${b.nombre}" no tiene un frente con ese nombre`);
  if (!fr) continue;
  const r = 14 + 5; // radio del botón y 5 mm de aire hasta el borde del frente
  if (b.eje[0] === 'z') {
    exigir(b.cx - r >= fr.x && b.cx + r <= fr.x + fr.sx && b.cy - r >= fr.y && b.cy + r <= fr.y + fr.sy, `el botón "${b.nombre}" se sale del frente`);
    exigir(Math.abs(b.cz - fr.z) < 0.5, `el botón "${b.nombre}" no está sobre la cara del frente`);
  } else {
    exigir(b.cz - r >= fr.z && b.cz + r <= fr.z + fr.sz && b.cy - r >= fr.y && b.cy + r <= fr.y + fr.sy, `el botón "${b.nombre}" se sale del frente`);
    exigir(Math.abs(b.cx - (b.eje[1] === '+' ? fr.x + fr.sx : fr.x)) < 0.5, `el botón "${b.nombre}" no está sobre la cara del frente`);
  }
}
for (const d of botonesDeco) {
  for (const p of data.partes) {
    if (p.nombre === d.nombre.replace('Botón push: ', '') && p.grupo === d.grupo) continue;
    if (p.silueta && p.silueta.tipo === 'portal') {
      // El botón de la puerta de la cama queda dentro del calado del portal que tiene delante, sin tocar sus patas ni su travesaño
      if (!solapan(d, p)) continue;
      const s = p.silueta;
      exigir(d.z >= p.z + s.n0 && d.z + d.sz <= p.z + s.n1 && d.y >= p.y && d.y + d.sy <= p.y + s.a1, `el botón "${d.nombre}" debería entrar en el calado del portal ${p.id}`);
      continue;
    }
    exigir(!solapan(d, p), `el botón "${d.nombre}" pisa la pieza ${p.id} (${p.nombre})`);
  }
}
const filaBoton = compras.find((r) => /Cierre a botón/.test(r.item));
exigir(filaBoton && filaBoton.cantidad === data.botones.length && /2 pack/.test(filaBoton.nota), 'la lista de compras debería sumar los botones push y decir cuántos packs de 10');
exigir(!data.herrajes.some((h) => /Tirador embutido$/.test(h.nombre) || /Imán o cierre push/.test(h.nombre)), 'los tiradores y los imanes deberían haberse reemplazado por los botones push');
exigir(!CARGAS_INICIALES.some((c) => c.id === 'extractor'), 'el extractor no debería tener consumo');
// ---- Revisión eléctrica: protecciones y caídas de tensión ----
const AMP = { 0.75: 8, 1: 10, 1.5: 15, 2.5: 20, 4: 30, 6: 40, 10: 60, 16: 80, 25: 100, 35: 125, 50: 150, 70: 190, 95: 230 };
for (const t of ele.tramos.filter((q) => q.tipo !== 'senal')) {
  exigir(AMP[t.seccion] >= t.fusible, `el cable de ${t.nombre} (${t.seccion} mm2) no aguanta su protección de ${t.fusible} A`);
}
for (const c of ele.caminos) exigir(c.ok, `el camino "${c.nombre}" pasa la caída máxima (${c.caidaPct.toFixed(2)} %)`);
const tramoDe = (id) => ele.tramos.find((q) => q.id === id);
exigir(tramoDe('c_caja_nevera').fusible >= 2 * tramoDe('c_caja_nevera').amperes, 'el fusible de la heladera debería tolerar el arranque del compresor');
exigir(tramoDe('c_panel_bomba').fusible >= 2 * tramoDe('c_panel_bomba').amperes, 'el fusible de la bomba debería tolerar el arranque del motor');
exigir(tramoDe('c_largo').amperes > ELECTRICA_INICIAL.cargadorNominalA, 'la entrada del DC-DC debería calcularse con una corriente mayor que la de salida');
exigir(tramoDe('c_inv_ench1').fusible === 6, 'la línea de 230 V debería llevar un disyuntor de 6 A');
exigir(ele.filas.some((f) => f.id === 'inversorEspera'), 'falta el consumo propio del inversor');
exigir(compras.some((r) => /RCBO 16 A, 30 mA/.test(r.item)) && compras.some((r) => /Caja IP65 de 5 módulos/.test(r.item)), 'falta el diferencial RCBO de 16 A y su caja IP65 en la lista de compras');
exigir(!compras.some((r) => /Corte manual para la línea del inversor|Shunt/.test(r.item)), 'el corte del inversor ya es el disyuntor 3 y no hay shunt: no deberían figurar como faltantes');
exigir(!compras.some((r) => /Fusible 7\.5 A/.test(r.item) && /230/.test(r.nota)), 'la línea de 230 V no debería llevar fusible sino disyuntor');
// Cocina portátil: el anafe y los dos cartuchos son equipos, y no queda nada de gas fijo
for (const id of ['anafe', 'cartucho', 'cartucho2']) exigir(data.equipos.some((e) => e.id === id), `falta el equipo ${id}`);
exigir(!compras.some((r) => r.categoria === 'Gas'), 'la lista de compras ya no debería tener un sistema de gas fijo');
// La bomba de agua sigue conectada
exigir(e3.cables.some((c) => c.hasta === 'bomba') && CARGAS_INICIALES.some((c) => c.id === 'bomba'), 'la bomba de 12 V debería estar conectada');

// ---- Modo pieza: contorno, descripción de cortes, cámara y cotas ----
const conContorno = data.partes.filter((p) => contorno(p));
// Con el fondo inclinado se suman 3: el costado derecho y los dos divisores, que llevan el borde de atrás inclinado
// El mueble derecho suma 3: la mesada y la tapa de la alacena (una esquina redondeada cada una) y su tabla abatible (las dos de abajo)
const contornosEsperados = (cfgI.trasero.fondoInclinado ? 19 : 16) + 3;
exigir(conContorno.length === contornosEsperados, `deberían tener contorno propio ${contornosEsperados} piezas (2 placas, 2 juegos de varillas, el frente del pie con su puerta, 2 costados fijos, 2 portales, 2 puertas de los módulos, el costado izquierdo con su puerta, la plancha del frente del agua con su calado, la tapa con su muesca y la tapa de secado${cfgI.trasero.fondoInclinado ? ', más el costado derecho y los 2 divisores inclinados' : ''}), hay ${conContorno.length}`);
const cab = data.partes.find((p) => /^Placa de la cabecera/.test(p.nombre));
const pie = data.partes.find((p) => /^Placa del pie/.test(p.nombre));
exigir(contorno(cab).esquinas === 4 && contorno(cab).peine && !contorno(cab).recorte, 'la placa de la cabecera debería ser un peine de 4 esquinas redondeadas, sin recorte');
exigir(!contorno(cab).huecos || contorno(cab).huecos.length === 0, 'las ranuras del peine son parte del contorno, no huecos');
exigir(describirPieza(cab, CONFIG_INICIAL).lineas.some((l) => /ranuras/.test(l.texto)), 'la descripción de la placa debería hablar de las ranuras');

// Cama en peine: las ranuras son abiertas hacia el pasillo, las varillas entran en ellas con la luz pedida
{
  const cm = CONFIG_INICIAL.cama;
  const cmds = (p) => contorno(p).cmds;
  // Todos los contornos cierran sobre sí mismos y no tienen coordenadas inválidas
  for (const p of [cab, pie, ...varillasM]) {
    const c = cmds(p);
    exigir(c[0].t === 'M' && c.every((k) => Object.values(k).every((v) => typeof v !== 'number' || Number.isFinite(v))), `el contorno de ${p.id} tiene valores inválidos`);
    const dentro = c.filter((k) => k.t !== 'A').every((k) => k.u >= -0.01 && k.u <= p.sx + 0.01 && -k.v >= -0.01 && -k.v <= p.sz + 0.01);
    exigir(dentro, `el contorno de ${p.id} se sale de su caja`);
  }
  // La cantidad de varillas sale de la configuración y las esquinas del pasillo son R50
  exigir(cab.perfil.n === cm.varillasCabecera && pie.perfil.n === cm.varillasPie, 'la cantidad de ranuras debería coincidir con la configuración');
  exigir(contorno(cab).radio === cm.radio, 'las esquinas del pasillo de la placa deberían ser R50');
  // Ancho de dedo igual al de la ranura (proporción 1) y varilla = ranura menos las dos luces
  exigir(Math.abs(cab.perfil.costilla - cab.perfil.ancho * cm.ranura.dedo) < 1e-6, 'el dedo fijo debería medir lo que la ranura por la proporción pedida');
  // Ranuras de 100 mm en las dos placas (varillas de 92) y la misma madera en los dos extremos de las dos placas
  for (const pl of [cab, pie]) {
    const pf = pl.perfil;
    exigir(Math.abs(pf.ancho - cm.ranura.ancho) < 1e-6 && Math.abs(pf.costilla - cm.ranura.ancho) < 1e-6, `las ranuras y los dedos de ${pl.id} deberían medir ${cm.ranura.ancho} mm`);
    exigir(Math.abs(pf.anchoVarilla - (cm.ranura.ancho - 2 * cm.luzVarilla)) < 1e-6, `las varillas de ${pl.id} deberían medir ${cm.ranura.ancho - 2 * cm.luzVarilla} mm`);
    const latIni = pf.ranuras[0] - pl.z;
    const latFin = pl.z + pl.sz - (pf.ranuras[pf.n - 1] + pf.ancho);
    exigir(Math.abs(latIni - latFin) < 0.01 && latIni >= 40, `${pl.id} debería dejar la misma madera (al menos 40 mm) en sus dos extremos, deja ${latIni.toFixed(2)} y ${latFin.toFixed(2)}`);
  }
  exigir(Math.abs((cab.perfil.ranuras[0] - cab.z) - (pie.perfil.ranuras[0] - pie.z)) < 0.01, 'las dos placas deberían dejar la misma madera en los extremos');
  // Las varillas, abiertas, quedan intercaladas con los dedos: ninguna varilla pisa un dedo
  for (const v of varillasM) {
    const placa = data.partes.find((q) => q.id === v.salidaDe);
    const pf = placa.perfil;
    for (const z0 of pf.ranuras) {
      const a = z0 + pf.luz;
      const b = z0 + pf.ancho - pf.luz;
      exigir(a >= placa.z - 0.01 && b <= placa.z + placa.sz + 0.01, `una varilla de ${v.id} se sale de su placa`);
      exigir(v.z <= a + 0.01 && v.z + v.sz >= b - 0.01, `la caja de ${v.id} no cubre sus varillas`);
    }
    exigir(v.y === data.layout.cama.yB && v.sy === 15, `las varillas ${v.id} deberían ir a la altura de la placa y mismo espesor`);
  }
}
const costados = data.partes.filter((p) => /^Costado del pasillo/.test(p.nombre));
exigir(costados.length === 2 && costados.every((p) => !p.silueta && p.huecos.length === 1 && p.huecos[0].tipo === 'ventana'), 'cada módulo debería llevar un costado fijo del pasillo, un marco cerrado con una ventana');
// Los costados del pasillo son FIJOS (CAM-04 y CAM-05): quedan un poco sobre el piso y llegan hasta debajo de los listones de las correderas,
// que pasan por encima con 5 mm de luz. El portal que sale con las varillas va por afuera de cada uno
const lay = data.layout.cama;
exigir(costados.every((p) => !p.ext && p.y > 0 && p.y <= 10 && Math.abs(p.y + p.sy - lay.yCostado) < 0.01 && Math.abs(p.x - (lay.x1 - p.sx)) < 0.01), 'los costados del pasillo deberían quedar fijos, sobre el piso y bajo los listones de las correderas');
const listonesCorr = data.partes.filter((p) => /^Listón de la corredera/.test(p.nombre));
const portales = data.partes.filter((p) => /^Portal del pasillo/.test(p.nombre));
exigir(portales.length === 2 && portales.every((p) => p.ext && p.silueta && p.silueta.tipo === 'portal'), 'cada módulo debería llevar un portal en U invertida que sale con las varillas');
for (const po of portales) {
  const cos = costados.find((q) => Math.abs(q.z - po.z) < 0.01 && Math.abs(q.sz - po.sz) < 0.01);
  exigir(cos && Math.abs(po.x - (cos.x + cos.sx)) < 0.01, `el portal ${po.id} debería ir pegado por afuera del costado fijo`);
  exigir(Math.abs(po.y + po.sy - lay.yT) < 0.01 && po.y > 0 && po.y <= 10, `el portal ${po.id} debería llegar a la cara de arriba de la cama (a ras de las varillas) y no tocar el piso`);
  const vc = cos && cos.huecos[0];
  exigir(vc && Math.abs(po.silueta.n0 - vc.b0) < 0.01 && Math.abs(po.silueta.n1 - vc.b1) < 0.01 && Math.abs(po.y + po.silueta.a1 - (cos.y + vc.a1)) < 0.01, `el calado del portal ${po.id} debería coincidir con la ventana del costado fijo`);
  exigir(po.y + po.sy - (cos.y + cos.sy) >= 40, `el travesaño del portal ${po.id} debería tapar la franja entre el costado fijo y la placa`);
  // Los listones de las correderas terminan contra una pata del portal (por dentro) y pasan sobre el costado fijo
  for (const l of listonesCorr.filter((q) => q.z >= po.z && q.z + q.sz <= po.z + po.sz)) {
    // El listón queda a la altura del travesaño (sobre el calado) o dentro de una pata: en los dos casos termina contra madera del portal
    const enPata = (l.z >= po.z && l.z + l.sz <= po.z + po.silueta.n0) || (l.z >= po.z + po.silueta.n1 && l.z + l.sz <= po.z + po.sz);
    const enTravesano = l.y >= po.y + po.silueta.a1 - 0.01 && l.y + l.sy <= po.y + po.sy + 0.01;
    exigir((enPata || enTravesano) && Math.abs(l.x + l.sx - po.x) < 0.01, `el listón ${l.id} debería terminar contra la cara de adentro del portal ${po.id}`);
    exigir(l.y - (cos.y + cos.sy) >= 5 - 1e-6, `el listón ${l.id} debería pasar al menos 5 mm por encima del costado fijo`);
  }
}
exigir(Math.abs(Math.max(...portales.map((q) => q.x + q.sx)) - (lay.x1 + portales[0].sx)) < 0.01, 'el portal debería sumar su espesor al ancho de la cama cerrada');
exigir(listonesCorr.length === 4 && listonesCorr.every((p) => p.ext), 'los 4 listones de las correderas deberían salir con las varillas');
exigir(lay.yPan === lay.yB, 'la cara de abajo de la placa debería quedar a 385 mm');
const frentesCajon = data.partes.filter((p) => p.grupo === 'Cama' && /^Puerta del módulo/.test(p.nombre));
exigir(frentesCajon.length === 2, 'faltan las puertas de los módulos de la cama');
exigir(!data.partes.some((p) => p.grupo === 'Cama' && /cajón|Cajón/.test(p.nombre)), 'la cama ya no lleva cajones');
// Las puertas quedan fijas en la caja (no salen con la extensión), bajan sobre su borde de abajo y las bisagras van a un listón fijo pegado al costado cerrado
exigir(frentesCajon.every((p) => !p.ext && p.bisagraAbajo), 'las puertas de la cama deberían quedar fijas en la caja y bajar sobre su borde de abajo');
{
  const lb = data.partes.filter((p) => p.grupo === 'Cama' && /^(Listón de las bisagras|Riel del pasillo)/.test(p.nombre));
  exigir(lb.length === 2 && lb.every((p) => !p.ext && Math.abs(p.x + p.sx - costados[0].x) < 0.01), 'los listones de las bisagras deberían quedar fijos contra la cara de adentro del costado cerrado');
  for (const f of frentesCajon) {
    const l = lb.find((q) => q.z <= f.z + 3 && q.z + q.sz >= f.z + f.sz - 3);
    exigir(l && (cfgI.cama.baseReforzada ? Math.abs(l.y + l.sy - f.y) <= 5 : l.y + l.sy <= f.y && f.y - (l.y + l.sy) <= 5), `${f.id} debería tener su listón de bisagras justo bajo el borde de abajo`);
    exigir((f.huecos || []).length === 1 && f.huecos[0].tipo === 'agarradera', `${f.id} debería llevar su agarradera`);
  }
  const bisag = data.herrajes.find((h) => h.grupo === 'Cama' && /Bisagra de cazoleta/.test(h.nombre));
  exigir(bisag && bisag.cantidad === 7, 'la cama debería llevar 7 bisagras de cazoleta (3 en la cabecera, 2 en el pie y 2 en la puerta del frente del pie)');
  exigir(!data.herrajes.some((h) => h.grupo === 'Cama' && /corredera/i.test(h.nombre) && /cajón|Cajón/.test(h.nota || '')), 'no deberían quedar correderas de cajón en la cama');
  exigir(data.botones.filter((b) => b.grupo === 'Cama').length === 3 && data.decos.filter((d) => d.forma === 'boton' && d.grupo === 'Cama').every((d) => !d.ext), 'los 3 botones de las puertas de la cama deberían quedar fijos en la caja');
}
for (const f of frentesCajon) {
  const cos = costados.find((p) => f.z >= p.z && f.z + f.sz <= p.z + p.sz);
  const v = cos && cos.huecos[0];
  exigir(v && Math.abs(f.x - cos.x) < 0.01 && f.y >= cos.y + v.a0 + 2.5 && f.y + f.sy <= cos.y + v.a1 - 2.5 && f.z >= cos.z + v.b0 + 2.5 && f.z + f.sz <= cos.z + v.b1 - 2.5, `${f.id} debería entrar en la ventana de su costado con 3 mm de luz`);
  exigir(Math.abs(contorno(f).radio - (v.r - 3)) < 0.01, `${f.id} debería llevar las esquinas del radio de la ventana menos la luz`);
  // Cerrada, la puerta sale por el calado del portal que tiene delante
  const po = portales.find((q) => Math.abs(q.z - cos.z) < 0.01);
  exigir(po && f.z >= po.z + po.silueta.n0 && f.z + f.sz <= po.z + po.silueta.n1 && f.y >= po.y && f.y + f.sy <= po.y + po.silueta.a1, `${f.id} debería pasar por el calado del portal al abrir`);
}
const frentePie = data.partes.find((p) => /^Frente del pie/.test(p.nombre));
exigir(frentePie && frentePie.huecos && frentePie.huecos.length === 1, 'el frente del pie debería llevar su ventana');
// La puerta del frente del pie entra en su ventana con 3 mm de luz y apoya sobre el refuerzo de piso (sus bisagras van ahí)
{
  const pf = data.partes.find((p) => /^Puerta del frente del pie/.test(p.nombre));
  const v = frentePie.huecos[0];
  exigir(pf && pf.bisagraAbajo && !pf.ext, 'la puerta del frente del pie debería ser fija y bajar sobre su borde de abajo');
  exigir(pf && pf.x >= frentePie.x + v.a0 + 2.5 && pf.x + pf.sx <= frentePie.x + v.a1 - 2.5 && pf.y >= frentePie.y + v.b0 + 2.5 && pf.y + pf.sy <= frentePie.y + v.b1 - 2.5, 'la puerta del frente del pie debería entrar en su ventana con 3 mm de luz');
  const refF = data.partes.find((p) => /^Refuerzo de piso del módulo del pie \(frente\)/.test(p.nombre));
  exigir(refF && Math.abs(refF.y + refF.sy - pf.y) < 0.01 && pf.x >= refF.x && pf.x + pf.sx <= refF.x + refF.sx, 'la puerta del frente del pie debería apoyar su borde de abajo sobre el refuerzo de piso');
  exigir((pf.huecos || []).length === 1 && pf.huecos[0].tipo === 'agarradera', 'la puerta del frente del pie debería llevar su agarradera');
}
const refPiso = data.partes.filter((p) => /^Refuerzo de piso/.test(p.nombre));
exigir(refPiso.length === 4 && refPiso.every((p) => p.y === 0), 'deberían quedar 4 refuerzos de piso (2 por módulo)');
for (const p of data.partes) {
  for (const invertir of [false, true]) {
    const cam = posarCamara(p, { invertir });
    const an = anotarPieza(p, cam);
    const todo = JSON.stringify([cam.pos, cam.dist, an.cotas, an.arcos, an.marcas, an.radios]);
    exigir(!/null|NaN|Infinity/.test(todo), `el modo pieza arma mal las cotas de ${p.id}`);
    const d = [p.sx, p.sy, p.sz].sort((a, b) => b - a);
    const medidas = an.cotas.filter((c) => c.tipo === 'medida').map((c) => Math.round(c.valor * 10)).sort((a, b) => b - a);
    exigir(medidas.join() === d.map((v) => Math.round(v * 10)).join(), `las cotas de ${p.id} no coinciden con sus medidas (${medidas} contra ${d})`);
    exigir(cam.dist > 0 && Math.abs(Math.hypot(...cam.dir) - 1) < 1e-6, `la cámara del modo pieza de ${p.id} es inválida`);
  }
}
const sinContorno = data.partes.find((p) => !contorno(p));
exigir(describirPieza(sinContorno, CONFIG_INICIAL).lineas[0].tipo === 'recto', 'una pieza recta debería describirse con corte recto a 90 grados');

// ---- Disyuntores de 150 A y calefactor de la batería ----
{
  const cb1 = eqE('cortacircuitos1');
  const cb2 = eqE('cortacircuitos2');
  const cb3 = eqE('cortacircuitos3');
  const termo = eqE('termostato');
  const fusp = eqE('fusiblePrincipal');
  exigir(cb1 && cb2 && cb3 && !solapan(cb1, cb2) && !solapan(cb2, cb3) && !solapan(cb1, cb3), 'faltan los tres disyuntores de 150 A o se pisan');
  exigir(!solapan(cb3, termo) && !solapan(cb2, termo) && !solapan(cb3, fusp), 'el disyuntor 3 no debería pisar el termostato ni el fusible ANL');
  exigir(cb1.y < 60 && cb2.y < 60 && cb3.y < 60 && cb1.x >= xDiv1 && cb2.x >= xDiv1 && cb3.x >= xDiv1 && cb1.x + cb1.sx <= xDiv2 && cb2.x + cb2.sx <= xDiv2 && cb3.x + cb3.sx <= xDiv2, 'los disyuntores deberían ir al piso de la bahía de cables');
  const unen = (id, a, b) => {
    const c = e3.cables.find((q) => q.id === id);
    return c && c.desde === a && c.hasta === b;
  };
  exigir(unen('c_dcdc_cb1', 'dcdc', 'cortacircuitos1') && unen('c_cb1_bat', 'cortacircuitos1', 'bateria'), 'el disyuntor 1 debería ir entre el DC-DC y la batería');
  exigir(unen('c_bat_cb2', 'bateria', 'cortacircuitos2') && unen('c_cb2_caja', 'cortacircuitos2', 'fusibles'), 'el disyuntor 2 debería ir entre la batería y la caja de fusibles');
  exigir(unen('c_bat_fusp', 'bateria', 'fusiblePrincipal') && unen('c_fusp_cb3', 'fusiblePrincipal', 'cortacircuitos3') && unen('c_cb3_inv', 'cortacircuitos3', 'inversor'), 'el inversor debería ir batería, fusible ANL, disyuntor 3 e inversor, en ese orden');
  exigir(!e3.cables.some((c) => c.id === 'c_fusp_inv'), 'el cable directo del fusible al inversor no debería quedar: ahora pasa por el disyuntor 3');
  exigir(ele.caminos.find((c) => c.id === 'inversor')?.ids.length === 3 && ele.caminos.find((c) => c.id === 'inversor').ok, 'el camino de la batería al inversor debería incluir el disyuntor 3 y cumplir la caída');
  exigir(tramoDe('c_cb3_inv').sinFusible && tramoDe('c_fusp_cb3').fusible === 125, 'el inversor debería llevar un solo fusible ANL de 125 A');
  const mando = e3.cables.find((c) => c.id === 'c_panel_mando');
  exigir(mando && mando.tipo === 'senal' && mando.sinCompra && !ele.cableCompras.some((c) => c.tipo === 'senal' && c.metros > 0.5), 'el mando del inversor va con cable RJ45 propio: no se compra cable de señal para él');
  exigir(/Libre/.test(ELECTRICA_INICIAL.switches[4]), 'el interruptor 5 debería quedar libre');
  exigir(!e3.cables.some((c) => c.id === 'c_bat_caja' || c.id === 'c_dcdc_bat'), 'los cables viejos sin disyuntor no deberían quedar');
  // Calefactor: piso -> aislante -> almohadilla -> batería, con la almohadilla dentro de la huella de la batería
  const ais = eqE('aislante');
  const cal = eqE('calefactor');
  const ter = eqE('termostato');
  exigir(ais && cal && ter, 'faltan el aislante, la almohadilla o el termostato');
  exigir(Math.abs(cal.y - (ais.y + ais.sy)) < 0.5 && Math.abs(bat.y - (cal.y + cal.sy)) < 0.5, 'la batería debería apoyar sobre la almohadilla y esta sobre el aislante');
  exigir(cal.x >= bat.x && cal.x + cal.sx <= bat.x + bat.sx && cal.z >= bat.z && cal.z + cal.sz <= bat.z + bat.sz, 'la almohadilla debería quedar bajo la batería');
  exigir(ais.x <= bat.x && ais.x + ais.sx >= bat.x + bat.sx && ais.z <= bat.z && ais.z + ais.sz >= bat.z + bat.sz, 'el aislante debería cubrir toda la cara de abajo de la batería');
  exigir(ais.y < 60, 'el aislante debería ir al piso');
  const sonda = e3.cables.find((c) => c.id === 'c_termo_sonda');
  exigir(sonda && sonda.tipo === 'senal' && sonda.hasta === 'bateria', 'la sonda del termostato debería llegar a la batería');
  const pSonda = sonda.puntos[sonda.puntos.length - 1];
  exigir(Math.abs(pSonda[0] - (bat.x + bat.sx)) <= 2 && pSonda[1] > bat.y && pSonda[1] < bat.y + bat.sy && pSonda[2] > bat.z && pSonda[2] < bat.z + bat.sz, 'la sonda debería tocar la cara de costado de la batería que mira al divisor');
  exigir(unen('c_caja_calef', 'fusibles', 'termostato') && unen('c_termo_calef', 'termostato', 'calefactor'), 'el calefactor debería salir de la caja de fusibles por el termostato');
  exigir(compras.some((r) => /Fusible 5 A/.test(r.item)), 'falta el fusible de 5 A del calefactor en la lista de compras');
  exigir(compras.some((r) => /Disyuntor 150 A \(batería a inversor/.test(r.item)) && compras.some((r) => /Almohadilla calefactora/.test(r.item) && /Falta comprar/.test(r.nota)), 'los tres disyuntores de 150 A deberían figurar en la lista y la almohadilla como pendiente de compra');
  exigir(tramoDe('c_caja_calef').fusible === 5 && tramoDe('c_termo_calef').sinFusible, 'el calefactor debería llevar un solo fusible de 5 A');
  exigir(ele.filas.some((f) => f.id === 'calefBateria') && ele.caminos.some((c) => /calefactor/.test(c.nombre)), 'faltan el consumo y el camino del calefactor');
  // Los bornes de la batería tienen que quedar bajo el estante con lugar para el cable
  exigir(L_E().yEstante - (bat.y + bat.sy) >= 55, 'la batería debería dejar aire entre su tapa y el estante');
}
function L_E() {
  return disposicionTrasero(cfgI).E;
}

// ---- Sección eléctrica de 500 mm: los equipos entran sin pisarse, la batería queda a 20 mm del fondo y la heladera entra ----
{
  const E = disposicionTrasero(cfgI).E;
  const ids = ['fusibles', 'dcdc', 'inversor', 'cb1', 'cb2', 'cb3', 'termostato', 'aislante', 'calefactor', 'bateria', 'anl'];
  const pisa = (a, b) => a.x < b.x + b.sx && b.x < a.x + a.sx && a.y < b.y + b.sy && b.y < a.y + a.sy && a.z < b.z + b.sz && b.z < a.z + a.sz;
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) exigir(!pisa(E[ids[i]], E[ids[j]]), `en la sección eléctrica se pisan ${ids[i]} y ${ids[j]}`);
  }
  // Con el fondo inclinado la batería se pega al fondo de la altura de su tapa, dejando 20 mm de aire (el cable largo ya no pasa por ahí: va en la bahía)
  const bt = E.bateria;
  const fondoBat = planoFondo(cfgI).zFrente(bt.y + bt.sy);
  exigir(cfgI.trasero.fondoInclinado && fondoBat - (bt.z + bt.sz) >= 20 - 0.5, `la batería debería quedar a 20 mm del fondo inclinado: ${Math.round(fondoBat - (bt.z + bt.sz))}`);
  // La heladera girada (585 mm a lo ancho, 335 de fondo) entra en el ancho interior de la sección y antes del fondo
  const nev = cfgI.equipos.nevera;
  exigir(E.zNevera >= 0 && E.zNevera + nev.z <= disposicionTrasero(cfgI).zFondo, 'la heladera debería entrar en la sección eléctrica de 500 mm');
}

// ---- Mueble trasero: una sola base y un solo fondo, apoyos bajo la base y delanteras de los cajones ----
{
  const L = disposicionTrasero(cfgI);
  const fondos = tra.filter((p) => /^Fondo /.test(p.nombre));
  exigir(fondos.length === 1 && Math.abs(fondos[0].sx - (L.x1 - 2 * L.t)) < 0.5, 'el fondo debería ser una sola plancha de costado a costado');
  const basesT = tra.filter((p) => /^Base/.test(p.nombre));
  exigir(basesT.length === 1 && basesT[0].nombre === 'Base' && Math.abs(basesT[0].x - L.t) < 0.5 && Math.abs(basesT[0].sx - (L.x1 - 2 * L.t)) < 0.5, 'la base debería ser una sola plancha de costado a costado');
  exigir(cfgI.trasero.fondoInclinado || fondos.every((p) => Math.abs(p.z + p.sz - L.zB) < 0.5), 'el fondo debería apoyar contra el mamparo');
  const apoyos = tra.filter((p) => /^Apoyo bajo la base/.test(p.nombre));
  exigir(apoyos.length === 6 && apoyos.every((p) => p.y === 0 && Math.abs(p.sy - L.yBase) < 0.5), 'deberían ser 6 apoyos que llenan el hueco entre el piso y la base');
  exigir(apoyos.every((p) => p.mat === 'l47x10' && Math.abs(p.sz - 47) < 0.01 && Math.abs(p.sy - 10) < 0.01), 'las vigas del piso son de 47 x 10 mm, acostadas');
  const delanteras = tra.filter((p) => / - delantera$/.test(p.nombre));
  exigir(delanteras.length === 1, `cada cajón del mueble trasero debería tener su delantera, hay ${delanteras.length}`);
  for (const d of delanteras) {
    const nom = d.nombre.replace(/ - delantera$/, '');
    const lat = tra.find((p) => p.nombre === `${nom} - lateral`);
    exigir(lat && Math.abs(lat.z - (d.z + d.sz)) < 0.5, `la delantera de "${nom}" debería tocar el frente de sus laterales`);
    exigir(Math.abs(d.z - L.zIn) < 0.5, `la delantera de "${nom}" debería quedar pegada a la cara de atrás del marco`);
  }
  const der = data.partes.filter((p) => p.grupo === 'Mueble derecho');
  exigir(der.filter((p) => / - delantera$/.test(p.nombre)).length === 2, 'los dos cajones del mueble derecho deberían tener delantera');
}

// ---- Tutorial de armado ----
{
  const e3t = electrico3d(CONFIG_INICIAL);
  const tut = armarTutorial(data, plan, CONFIG_INICIAL, e3t);
  exigir(tut.muebles.length === 3, 'el tutorial debería tener un capítulo por mueble');
  for (const m of tut.muebles) {
    const vistas = new Set(m.pasos.flatMap((p) => p.piezas.map((x) => x.id)));
    const sin = data.partes.filter((p) => p.grupo === m.grupo && !vistas.has(p.id));
    exigir(sin.length === 0, `el tutorial de "${m.grupo}" no nombra estas piezas: ${sin.map((p) => p.id).join(', ')}`);
    exigir(m.pasos.every((p) => p.titulo && p.intro && p.hacer.length), `el tutorial de "${m.grupo}" tiene un paso sin texto`);
    exigir(new Set(m.pasos.map((p) => p.id)).size === m.pasos.length, `el tutorial de "${m.grupo}" repite el id de un paso`);
    exigir(m.lista.herrajes.length > 0 && m.esperar.length > 0, `el tutorial de "${m.grupo}" debería traer la lista de herrajes y lo que falta definir`);
    // Las piezas de cada paso tienen que ser reales y traer la hoja de la que salen
    for (const p of m.pasos) for (const x of p.piezas) exigir(data.partes.some((q) => q.id === x.id) && x.corte, `el paso ${p.id} nombra la pieza ${x.id} sin hoja de corte`);
  }
  // Piezas que se cortan a medida, contra lo armado: solo lo que depende de cómo quedó la estructura, con su medida en bruto en el plano
  const amed = data.partes.filter((p) => p.aMedida);
  exigir(amed.length === 10 && amed.every((p) => p.grupo === 'Mueble trasero'), `deberían ir a medida 10 piezas del mueble trasero, hay ${amed.length}`);
  const esperadas = [/^Tapa \(un solo tablero\)$/, /^Tapa de secado \(/, /^Tabla de respaldo/, /^Frente fijo del eléctrico/, /^Frente cocina - plancha fija/, /^Frente cajón de cubiertos/, /^Frente agua - plancha con calado/, /^Puerta de servicio/, /^Puerta lateral/, /^Puerta de la bahía/];
  exigir(esperadas.every((re) => amed.filter((p) => re.test(p.nombre)).length === 1), 'deberían ir a medida la tapa, la tapa de secado, el respaldo, las tres planchas fijas, el frente del cajón y las tres puertas');
  exigir(!data.partes.some((p) => p.aMedida && /^(Costado|Divisor|Base|Estante|Zócalo|Apoyo|Fondo|Frente [a-zé]+ - (montante|travesaño))/.test(p.nombre)), 'la estructura (costados, divisores, bases, estantes, marcos) no va a medida: se corta primero');
  exigir(amed.every((p) => ['frentes', 'van'].includes(p.aMedida.momento) && /El modelo da/.test(p.aMedida.medir) && p.aMedida.margen.length === 2), 'cada pieza a medida debería traer el momento, el margen y qué medir');
  const itemsPlan = Object.values(plan.planPlacas).flatMap((res) => res.hojas.flatMap((h) => h.tiras.flatMap((t) => t.items)));
  for (const p of amed) {
    const it = itemsPlan.find((x) => x.id === p.id);
    const d = [p.sx, p.sy, p.sz].sort((x, y) => y - x);
    exigir(it && it.aMedida === p.aMedida.momento && Math.abs(it.Lm - d[0]) < 0.11 && Math.abs(it.w - (d[0] + p.aMedida.margen[0])) < 0.11 && Math.abs(it.h - (d[1] + p.aMedida.margen[1])) < 0.11, `${p.id} debería ir en el plano de placas en bruto (medida más margen) y marcada a medida`);
  }
  exigir(Object.values(plan.planPlacas).every((res) => res.sinColocar.length === 0), 'con las piezas a medida en bruto todo tiene que entrar en las hojas');
  const tutT = tut.muebles.find((m) => m.grupo === 'Mueble trasero');
  const idsT = tutT.pasos.map((p) => p.id);
  const pasoF = tutT.pasos.find((p) => p.id === 'tra-8a');
  exigir(pasoF && idsT.indexOf('tra-8a') < idsT.indexOf('tra-8'), 'el tutorial debería cortar a medida los frentes y las puertas antes de colgarlos');
  exigir(pasoF.piezas.map((x) => x.id).sort().join() === amed.filter((p) => p.aMedida.momento === 'frentes').map((p) => p.id).sort().join(), 'el paso de cortar a medida debería nombrar todos los frentes, puertas y planchas fijas');
  const pasoV = tutT.pasos.find((p) => p.id === 'tra-10');
  exigir(pasoV.tablas.some((tb) => /Qué medir con el mueble en la van/.test(tb.titulo) && tb.filas.length === amed.filter((p) => p.aMedida.momento === 'van').length), 'el paso de la tapa debería traer qué medir con el mueble en la van');
  exigir(!data.partes.some((p) => p.grupo !== 'Mueble trasero' && p.aMedida), 'por ahora solo el mueble trasero lleva piezas a medida');
  const ag = agujerosDe(data, e3t).filter((a) => a.grupo === 'Mueble trasero');
  exigir(ag.length >= 8, `el tutorial debería listar los agujeros de los cables y mangueras, hay ${ag.length}`);
  const cal = caladosDe(data, e3t);
  for (const id of ['Heladera', 'Fregadero']) exigir(cal.some((c) => c.aparato.startsWith(id)), `falta el calado de ${id} en el tutorial`);
}
// ---- Colores por rol y modo Abierto del 3D ----
{
  const rol = (id) => rolDe(data.partes.find((p) => p.id === id));
  const esperado = {
    'TRA-01': 'lateral', 'TRA-15': 'frente', 'TRA-18': 'frente', 'TRA-39': 'frente', 'TRA-24': 'interior', 'TRA-25': 'interior', 'TRA-37': 'liston', 'TRA-12': 'horizontal',
    'TRA-32': 'liston', 'CAM-01': 'horizontal', 'CAM-08': 'horizontal', 'CAM-10': 'frente', 'CAM-11': 'liston', 'CAM-25': 'liston', 'CAM-29': 'liston', 'DER-12': 'frente',
    'DER-01': 'lateral', 'DER-09': 'interior', 'DER-22': 'interior', 'DER-06': 'horizontal', 'DER-14': 'frente',
  };
  for (const [id, r] of Object.entries(esperado)) exigir(rol(id) === r, `${id} debería ser ${r} y es ${rol(id)}`);
  exigir(data.partes.every((p) => ROLES[rolDe(p)]), 'alguna pieza quedó sin rol de color');
  exigir(oscurecer('#ffffff', 0) === '#ffffff' && oscurecer('#ffffff', 1) === '#1d1259', 'oscurecer debería mezclar con el violeta de noche');
  // Dos colores: la madera que ya tenemos y la que falta
  const ids = new Set(data.partes.map((p) => p.id));
  exigir(TENEMOS_INICIAL.every((id) => ids.has(id)), `la lista de lo que ya tenemos nombra piezas que no existen: ${TENEMOS_INICIAL.filter((id) => !ids.has(id))}`);
  exigir(new Set(TENEMOS_INICIAL).size === TENEMOS_INICIAL.length, 'la lista de lo que ya tenemos repite ids');
  exigir(ESTADOS.tenemos.color !== ESTADOS.falta.color, 'los dos colores de la madera deberían ser distintos');
  exigir(!Object.values(ROLES).some((r) => r.color === ESTADOS.tenemos.color || r.color === ESTADOS.falta.color), 'los colores de tenemos y falta no deberían repetir los de los roles');
  const set = new Set(TENEMOS_INICIAL);
  exigir(data.partes.filter((p) => p.tipo === 'liston' && !/^(Riel del pie|Riel de la cabecera|Listón de piso|Viga del medio|Poste|Apoyo bajo la base|Listón de las bisagras \(pasarruedas\))/.test(p.nombre)).every((p) => set.has(p.id)), 'todos los listones están cortados: deberían figurar como que ya los tenemos');
  exigir(data.partes.filter((p) => p.grupo === 'Cama' && /^CAM-(0\d|[12]\d|3[0-2])$/.test(p.id)).every((p) => estadoDe(p, set) === 'tenemos'), 'las maderas de la lista deberían figurar como que ya las tenemos');
  exigir(data.partes.filter((p) => p.grupo !== 'Cama').every((p) => estadoDe(p, set) === 'falta'), 'las maderas de los otros muebles deberían figurar como que faltan');
  exigir(estadoDe(data.partes.find((p) => p.id === 'CAM-33'), set) === 'falta', 'CAM-33 (la madera de 5 mm sobre el pasarruedas) debería figurar como que falta');
  // Las varillas móviles salen de las placas CAM-01 y CAM-02: cuentan como que ya están
  const varillasE = data.partes.filter((p) => p.salidaDe);
  exigir(varillasE.length === 2 && varillasE.every((p) => estadoDe(p, set) === 'tenemos'), 'las varillas que salen de las placas que ya tenemos deberían figurar como que ya están');
  exigir(estadoDe(varillasE[0], new Set()) === 'falta', 'si no tenemos la placa, las varillas que salen de ella faltan');
  const nTenemos = data.partes.filter((p) => estadoDe(p, set) === 'tenemos').length;
  exigir(nTenemos === TENEMOS_INICIAL.length + 2, `deberían figurar ${TENEMOS_INICIAL.length + 2} piezas como que ya las tenemos y figuran ${nTenemos}`);

  const ab = planAbrir(data);
  const cajones = new Set(Object.values(ab.porParte).filter((m) => m.tipo === 'cajon'));
  const puertas = Object.entries(ab.porParte).filter(([, m]) => m.tipo === 'puerta');
  exigir(cajones.size === 3, `deberían abrirse 3 cajones y se abren ${cajones.size}`);
  exigir(puertas.length === 4, `deberían abrirse 4 puertas y se abren ${puertas.length}`);
  // Con las puertas abiertas (giran 100 grados sobre su bisagra) ninguna hoja puede cruzarse con la hoja de otra puerta
  {
    const hoja = (q, m) => {
      const [px, pz] = m.pivote;
      const c = Math.cos(m.giro);
      const s = Math.sin(m.giro);
      return [[q.x, q.z], [q.x + q.sx, q.z], [q.x + q.sx, q.z + q.sz], [q.x, q.z + q.sz]].map(([x, z]) => [px + (x - px) * c + (z - pz) * s, pz - (x - px) * s + (z - pz) * c]);
    };
    // Prueba de ejes separadores entre dos rectángulos girados: se cruzan si ningún eje los separa (con 0,5 mm de tolerancia)
    const seCruzan = (A, B) => {
      for (const P of [A, B]) {
        for (let i = 0; i < 4; i++) {
          const nx = P[(i + 1) % 4][1] - P[i][1];
          const nz = P[i][0] - P[(i + 1) % 4][0];
          const pr = (R) => R.map(([x, z]) => x * nx + z * nz);
          const pa = pr(A);
          const pb = pr(B);
          const l = Math.hypot(nx, nz);
          if (Math.max(...pa) - Math.min(...pb) < 0.5 * l || Math.max(...pb) - Math.min(...pa) < 0.5 * l) return false;
        }
      }
      return true;
    };
    for (let i = 0; i < puertas.length; i++) {
      for (let j = i + 1; j < puertas.length; j++) {
        const [ia, ma] = puertas[i];
        const [ib, mb] = puertas[j];
        const qa = data.partes.find((q) => q.id === ia);
        const qb = data.partes.find((q) => q.id === ib);
        if (qa.y + qa.sy <= qb.y || qb.y + qb.sy <= qa.y) continue; // a otra altura: no se tocan
        exigir(!seCruzan(hoja(qa, ma), hoja(qb, mb)), `las puertas ${ia} (${qa.nombre}) y ${ib} (${qb.nombre}) se chocan al abrirse`);
      }
    }
  }
  const idsAlas = new Set(data.partes.filter((q) => q.bisagraTecho || q.grupo === 'Mueble derecho').map((q) => q.id)); // la tapa de secado sube, no baja, y las del mueble derecho tienen su propio chequeo: van aparte
  const tapas = Object.entries(ab.porParte).filter(([id, m]) => (m.tipo === 'tapa' || m.tipo === 'tapaX') && !idsAlas.has(id));
  exigir(tapas.length === 4 && tapas.every(([, m]) => Math.abs(Math.abs(m.giro) - Math.PI / 2) < 1e-6), 'las tres puertas de la cama y la tapa de los bidones deberían bajar 90 grados sobre su borde de abajo');
  exigir(tapas.filter(([, m]) => m.tipo === 'tapa').length === 3 && tapas.filter(([, m]) => m.tipo === 'tapaX').length === 1, 'dos puertas de la cama y la tapa de los bidones bajan hacia un costado (eje en z) y la del frente del pie hacia la puerta trasera (eje en x)');
  // Las puertas de los costados giran sobre su borde de abajo, por la cara de afuera: la esquina de abajo no baja y no roza el zócalo
  const pCab = data.partes.find((q) => q.id === 'CAM-10');
  exigir(Math.abs(ab.porParte['CAM-10'].pivote[0] - (pCab.x + pCab.sx)) < 0.01 && Math.abs(ab.porParte['CAM-10'].pivote[1] - pCab.y) < 0.01, 'la puerta del costado debería girar sobre su borde de abajo, por la cara de afuera');
  const tapaPie = ab.porParte['CAM-14'];
  exigir(tapaPie && tapaPie.tipo === 'tapaX' && Math.abs(tapaPie.pivote[0] - 45) < 0.01, 'la puerta del frente del pie debería girar sobre su borde de abajo (a 45 mm del piso)');
  // Todos los cajones llevan su frente y su caja: el frente y los laterales de cada cajón son el mismo cajón
  exigir(llaveCajon('Frente cajón de cubiertos') === llaveCajon('Cajón de cubiertos - lateral'), 'el frente de un cajón y su caja deberían ser el mismo cajón');
  for (const m of cajones) exigir(Math.abs(m.v[0]) + Math.abs(m.v[2]) > 0 && m.v[1] === 0, 'un cajón debería deslizar en horizontal');
  // Las bisagras están del lado contrario al botón. La puerta de servicio gira sobre su borde derecho (hueco 995..1545 del agua)
  const bidonesP = ab.porParte['TRA-23'];
  const pBid = data.partes.find((q) => q.id === 'TRA-23');
  exigir(pBid && /^Puerta de servicio/.test(pBid.nombre) && bidonesP && Math.abs(bidonesP.pivote[0] - (pBid.x + pBid.sx)) < 1.5, 'la puerta de servicio debería girar sobre su borde derecho');
  // La puerta lateral gira sobre el borde del lado del mamparo y se abre hacia el pasillo de la van
  const lateralP = ab.porParte['TRA-39'];
  const lat = data.partes.find((q) => q.id === 'TRA-39');
  exigir(lat && /^Puerta lateral/.test(lat.nombre), 'TRA-39 debería ser la puerta lateral del compartimento eléctrico');
  exigir(lateralP && Math.abs(lateralP.pivote[1] - (lat.z + lat.sz)) < 3, 'la puerta lateral debería girar sobre su borde del lado del mamparo');
}

// Uniones entre piezas: cada tornillo sale de la geometría (cola, tornillo, largo, posición y cara por donde se atornilla)
{
  const porId = new Map(data.partes.map((q) => [q.id, q]));
  const tam = (q, e) => (e === 'x' ? q.sx : e === 'y' ? q.sy : q.sz);
  exigir(data.juntas.length > 120 && data.tornillos.length > 450, `deberían calcularse más de 120 uniones y 450 tornillos, hay ${data.juntas.length} y ${data.tornillos.length}`);
  exigir(data.uniones.every((u) => !['cola_tornillo', 'cajon'].includes(u.tipo)), 'las uniones por metro (cola_tornillo y cajon) ya no deberían usarse: las calcula uniones.js');
  let sumaCantidad = 0;
  for (const j of data.juntas) {
    const cara = porId.get(j.cara);
    const canto = porId.get(j.canto);
    exigir(cara && canto && cara !== canto, `la unión ${j.id} une piezas que no existen`);
    // Las piezas que se mueven o cuelgan de bisagras no se atornillan entre sí
    exigir(!cara.salidaDe && !canto.salidaDe && !!cara.ext === !!canto.ext && !cara.bisagraAbajo && !canto.bisagraAbajo && !cara.bisagraTecho && !canto.bisagraTecho, `la unión ${j.id} (${j.cara} con ${j.canto}) no debería existir: una de las dos se mueve o cuelga de bisagras`);
    exigir(cara.grupo === canto.grupo, `la unión ${j.id} no debería cruzar de un mueble a otro`);
    // El tornillo entra por la cara externa de la pieza que se atraviesa y su punta queda dentro del canto
    const e = j.eje;
    const entrada = j.sentido === 1 ? cara[e] : cara[e] + tam(cara, e);
    for (const pt of j.puntos) {
      exigir(Math.abs(pt[e] - entrada) < 0.01, `un tornillo de ${j.id} no arranca en la cara externa de ${j.cara}`);
      const punta = pt[e] + j.sentido * j.tornillo.largo;
      const finCanto = canto[e] + tam(canto, e);
      exigir(punta >= canto[e] - 0.01 && punta <= finCanto + 0.01, `la punta de un tornillo de ${j.id} se sale de ${j.canto}`);
      for (const k of ['x', 'y', 'z']) {
        if (k === e) continue;
        exigir(pt[k] >= cara[k] - 0.01 && pt[k] <= cara[k] + tam(cara, k) + 0.01 && pt[k] >= canto[k] - 0.01 && pt[k] <= canto[k] + tam(canto, k) + 0.01, `un tornillo de ${j.id} cae fuera de las piezas que une`);
      }
    }
    exigir(j.tornillo.largo - (j.tornillo.largo - j.entran) === j.entran && j.entran >= (j.corto ? 0 : 10), `el tornillo de ${j.id} entra muy poco en ${j.canto}`);
    exigir(j.cantidad === j.puntos.length, `la unión ${j.id} no cuenta bien sus tornillos`);
    sumaCantidad += j.cantidad;
  }
  exigir(sumaCantidad === data.tornillos.length, 'la cantidad de tornillos del 3D debería coincidir con la de las uniones');
  // Las placas de la cama se atornillan desde arriba, sin cola, a sus apoyos
  const juntasPlaca = data.juntas.filter((j) => /^Placa (de la|del)/.test(porId.get(j.cara).nombre) || /^Placa (de la|del)/.test(porId.get(j.canto).nombre));
  exigir(juntasPlaca.length === (cfgI.cama.baseReforzada ? 8 : 6) && juntasPlaca.reduce((t, j) => t + j.cantidad, 0) >= 20 && juntasPlaca.every((j) => j.eje === 'y' && j.sentido === -1 && !j.cola && /^Placa (de la|del)/.test(porId.get(j.cara).nombre)), 'las placas de la cama deberían atornillarse solo desde arriba y sin cola');
  // El piso de 9 mm de un cajón lleva tornillos de 3,5x30, el resto de las maderas de 15 mm lleva 4x40 en canto y 4x25 cara contra cara
  const pisosCajon = data.juntas.filter((j) => /piso del cajón$/.test(porId.get(j.canto).nombre) && porId.get(j.canto).grupo === 'Mueble derecho');
  exigir(pisosCajon.length > 0 && pisosCajon.every((j) => j.tornillo.d === 3.5 && j.tornillo.largo === 30), 'el piso de 9 mm de los cajones del mueble derecho debería llevar tornillos de 3,5x30');
  // En el mueble trasero los cajones son de 12 mm: el piso entra por el canto con 4x40 (el canto de 12 mm aguanta un tornillo de 4)
  const pisosTra = data.juntas.filter((j) => /piso del cajón$/.test(porId.get(j.canto).nombre) && porId.get(j.canto).grupo === 'Mueble trasero');
  exigir(pisosTra.length > 0 && pisosTra.every((j) => j.tornillo.d === 4 && j.tornillo.largo === 40), 'el piso de 12 mm de los cajones del mueble trasero debería llevar tornillos de 4x40');
  exigir(data.juntas.filter((j) => j.clase === 'cara-cara').every((j) => j.tornillo.largo <= 30), 'cara contra cara de 15 mm lleva tornillos cortos (hasta 30 mm)');
  exigir(data.juntas.filter((j) => j.clase === 'cara-canto' && j.tornillo.d === 4 && j.cantidad > 0).every((j) => j.entran >= 18), 'cara contra canto debería entrar al menos 18 mm en el canto');
  // Compras: los tornillos calculados figuran con el 10 % de margen y las uniones por pieza no se duplican con las viejas
  const cuenta4x40 = data.tornillos.filter((t) => t.d === 4 && t.largo === 40).length;
  const fila4x40 = compras.find((f) => f.item === 'Tornillo aglomerado 4x40 mm');
  exigir(fila4x40 && fila4x40.cantidad === Math.ceil(cuenta4x40 * 1.1), 'la lista de compras debería traer los tornillos 4x40 calculados con 10 % de margen');
  // Toda pieza tiene su ficha de uniones y lo que une una pieza aparece en las dos
  exigir(data.partes.every((q) => data.juntasPorPieza[q.id]), 'cada pieza debería tener su ficha de uniones');
  for (const j of data.juntas) {
    exigir(data.juntasPorPieza[j.cara].juntas.some((x) => x.junta === j && x.papel === 'cara') && data.juntasPorPieza[j.canto].juntas.some((x) => x.junta === j && x.papel === 'canto'), `la unión ${j.id} debería figurar en las dos piezas`);
  }
  // Los portales, las varillas y las puertas con bisagras no tienen uniones de pieza contra pieza
  for (const id of ['CAM-08', 'CAM-09', 'CAM-10', 'CAM-12', 'CAM-14', 'CAM-31', 'CAM-32']) {
    exigir(data.juntasPorPieza[id].juntas.length === 0 && data.juntasPorPieza[id].nota, `${id} no debería llevar uniones de pieza contra pieza y sí una nota que diga por qué`);
  }
  // Las uniones del instructivo (primer tornillo a 30 mm, no más de 150 mm entre tornillos en la madera de 15 mm)
  for (const j of data.juntas.filter((x) => x.cantidad > 1 && x.tornillo.largo >= 25 && !x.desmontable)) {
    exigir(j.paso <= 160, `la unión ${j.id} separa los tornillos ${j.paso} mm: el máximo es 150 mm`);
  }
}

// ---- Variante: fondo inclinado (se prueba siempre, con su propia configuración, aunque esté apagada por defecto) ----
{
  const cfgV = structuredClone(CONFIG_INICIAL);
  cfgV.trasero.fondoInclinado = true;
  const dv = construir(cfgV);
  const pv = planificar(dv.partes, cfgV);
  const tv = dv.partes.filter((p) => p.grupo === 'Mueble trasero');
  const base0 = construir({ ...structuredClone(CONFIG_INICIAL), trasero: { ...CONFIG_INICIAL.trasero, fondoInclinado: false } });
  const plano = planoFondo(cfgV);
  const Lv = disposicionTrasero(cfgV);
  exigir(dv.avisos.length === 0 && pv.lista.avisos.length === 0, `el fondo inclinado no debería dar avisos: ${[...dv.avisos, ...pv.lista.avisos]}`);
  // Mismas piezas, mismos ids y en el mismo orden: solo cambian los nombres de los dos fondos
  exigir(dv.partes.length === base0.partes.length && dv.partes.every((q, i) => q.id === base0.partes[i].id), 'el fondo inclinado no debería mover los ids de las piezas');
  // El plano sale del costado medido por Marco (744 de alto, 533 abajo y 388 arriba, con el frente donde está la cama): unos 11 grados, el
  // fondo todavía gana unos 43 mm sobre el plano del mamparo en el piso y arriba queda unos 10 cm antes de él
  exigir(plano.medido && Math.abs(plano.grados - 11.03) < 0.1 && plano.gananciaPiso > 40 && plano.gananciaPiso < 47, `el plano del fondo medido debería salir de unos 11 grados y 43 mm en el piso, salió ${plano.grados.toFixed(2)} grados y ${plano.gananciaPiso.toFixed(1)} mm`);
  exigir(plano.aireMinimo > 100, `el fondo medido debería dejar más de 10 cm de aire contra la separación y los asientos, deja ${plano.aireMinimo.toFixed(1)} mm`);
  const costadoV = tv.find((p) => p.nombre === 'Costado izquierdo');
  exigir(costadoV && costadoV.sy === 744 && costadoV.sz === 533 && costadoV.silueta.uAr === 388, 'el costado debería medir 744 de alto, 533 abajo y 388 arriba, como lo midió Marco');
  // Sin la medida, el plano se ajusta solo y deja el aire configurado
  const planoAuto = planoFondo({ ...cfgV, trasero: { ...cfgV.trasero, fondoMedido: undefined } });
  exigir(!planoAuto.medido && Math.abs(planoAuto.aireMinimo - cfgV.trasero.aireFondo) < 0.01, 'sin fondoMedido el plano debería dejar exactamente el aire configurado');
  // El plano no toca la separación ni los asientos: la cara de atrás queda al menos 'aire' mm antes de lo medido
  for (let y = plano.yIni; y <= plano.yFin; y += 5) {
    let sup = PERFIL_MAMPARO[PERFIL_MAMPARO.length - 1][1];
    for (let i = 1; i < PERFIL_MAMPARO.length; i++) {
      if (y <= PERFIL_MAMPARO[i][0]) {
        const [y0, d0] = PERFIL_MAMPARO[i - 1];
        const [y1, d1] = PERFIL_MAMPARO[i];
        sup = d0 + ((d1 - d0) * (y - y0)) / (y1 - y0);
        break;
      }
    }
    exigir(plano.sAtras(y) <= sup - plano.aire + 0.01, `el fondo inclinado toca lo medido a ${y} mm de altura (sale ${plano.sAtras(y).toFixed(1)} y hay ${sup.toFixed(1)} libres)`);
  }
  // Los dos fondos: parados, con el largo de la pendiente, y giran sobre su borde de abajo-atrás: arriba llegan a la altura de las tapas
  const fondosV = tv.filter((p) => /^Fondo /.test(p.nombre));
  exigir(fondosV.length === 1 && fondosV.every((p) => p.inclinada && /inclinado/.test(p.nombre)), 'el fondo debería ser una sola plancha inclinada');
  exigir(Math.abs(fondosV[0].sx - (Lv.x1 - 2 * Lv.t)) < 0.5, 'el fondo inclinado debería ocupar el ancho interior');
  for (const f of fondosV) {
    exigir(Math.abs(f.sz - Lv.tb) < 1e-6 && Math.abs(f.sy - plano.largoFondo) < 0.1, `el fondo ${f.id} debería medir ${plano.largoFondo.toFixed(1)} sobre la pendiente y ${Lv.tb} de espesor`);
    // Esquina de arriba-atrás después de girar: (dy, dz) = (largo, 0) respecto del pivote, girado -ang sobre x
    const ang = f.inclinada.ang;
    const yTop = f.inclinada.y + f.sy * Math.cos(ang);
    const zTop = f.inclinada.z - f.sy * Math.sin(ang);
    exigir(Math.abs(yTop - plano.yFin) < 0.2 && Math.abs(zTop - plano.zAtras(plano.yFin)) < 0.2, `el fondo ${f.id} girado debería terminar arriba en y=${plano.yFin}, z=${plano.zAtras(plano.yFin).toFixed(1)}; termina en y=${yTop.toFixed(1)}, z=${zTop.toFixed(1)}`);
    exigir(f.inclinada.z - f.sz >= f.z - 0.01 && Math.abs(f.z + f.sz - f.inclinada.z) < 0.01, `el pivote de ${f.id} debería ser su borde de abajo-atrás`);
    exigir(pv.lista.placas.medio.some((q) => q.id === f.id && [q.L, q.A].some((v) => Math.abs(v - f.sy) < 0.1) && Math.abs(q.t - Lv.tb) < 0.1), `el despiece de ${f.id} debería traer su largo real sobre la pendiente`);
  }
  // Las piezas horizontales llegan hasta la cara de adelante del fondo (a ras, sin entrar ni dejar luz grande)
  for (const p of tv.filter((q) => /^(Base$|Estante)/.test(q.nombre))) {
    const zFin = p.z + p.sz;
    const lim = plano.zFrente(p.y + p.sy);
    exigir(zFin <= lim + 0.01 && zFin >= lim - 1.01, `${p.id} (${p.nombre}) debería terminar contra la cara de adelante del fondo (termina ${zFin}, el fondo está en ${lim.toFixed(1)})`);
  }
  // Los costados y los divisores llevan el borde de atrás inclinado: más largos abajo que arriba, y con el calado de la puerta intacto
  for (const p of tv.filter((q) => /^(Costado (izquierdo|derecho)$|Divisor)/.test(q.nombre))) {
    const s = p.silueta;
    exigir(s && s.tipo === 'atrasInclinado' && s.uAb > s.uAr && Math.abs(s.uAb - p.sz) < 0.01, `${p.id} (${p.nombre}) debería llevar el borde de atrás inclinado`);
    exigir(Math.abs(s.grados - plano.grados) < 1e-6, `${p.id} debería tener la misma inclinación del fondo`);
    const c = contorno(p);
    exigir(c && c.silueta === s && Math.abs(Math.atan((s.uAb - s.uAr) / s.h) * 180 / Math.PI - plano.grados) < 0.3, `el contorno de ${p.id} debería seguir el fondo`);
  }
  const costI = tv.find((p) => p.nombre === 'Costado izquierdo');
  exigir(contorno(costI).huecos.length === 1 && contorno(costI).huecos[0].tipo === 'puerta', 'el costado izquierdo inclinado debería conservar el calado de la puerta lateral');
  exigir(describirPieza(costI, cfgV).lineas.some((l) => /inclinado/.test(l.texto)) && describirPieza(costI, cfgV).lineas.some((l) => /puerta/i.test(l.texto)), 'la ficha del costado izquierdo inclinado debería describir el corte inclinado y el calado');
  // Todo cabe en la van: lo único que pasa del mamparo es el hueco de la separación metálica, hasta lo que gana en el piso
  exigir(tv.every((p) => p.z + p.sz <= cfgV.van.largo + plano.gananciaPiso + 1.01), 'el mueble trasero se pasa del hueco que deja la separación');
  // Uniones: el fondo no entra en las automáticas y se cuentan a mano (cola y tornillos 3,5x20)
  exigir(fondosV.every((f) => dv.juntasPorPieza[f.id].juntas.length === 0), 'el fondo inclinado no debería tener uniones automáticas');
  exigir(dv.uniones.some((u) => u.tipo === 'cola' && /Fondo inclinado/.test(u.detalle)) && dv.uniones.some((u) => u.tipo === 'directo' && /fondo inclinado/i.test(u.detalle) && u.herraje === 'Tornillo aglomerado 3,5x20 mm' && u.cantidad > 20), 'faltan las uniones a mano del fondo inclinado');
  // Ningún equipo ni cable entra en la madera del fondo inclinado (por debajo de las tapas)
  const e3v = electrico3d(cfgV);
  for (const e of [...dv.equipos, ...e3v.equipos]) {
    if (e.x === undefined || e.y + e.sy > plano.yFin || e.z + e.sz < cfgV.van.largo - 700 || e.z > cfgV.van.largo + 50) continue;
    exigir(e.z + e.sz <= plano.zFrente(e.y + e.sy) + 0.01, `${e.nombre} entra en el fondo inclinado (llega a z=${(e.z + e.sz).toFixed(1)} y el fondo está en ${plano.zFrente(e.y + e.sy).toFixed(1)})`);
  }
  for (const c of e3v.cables) {
    for (const [x, y, z] of c.puntos) {
      if (y < plano.yIni || y > plano.yFin || z < cfgV.van.largo - 700) continue;
      exigir(z <= plano.zFrente(y) + 0.01 || z >= plano.zAtras(y) - 0.01, `el cable ${c.id} pasa por dentro de la madera del fondo inclinado en (${x.toFixed(0)}, ${y.toFixed(0)}, ${z.toFixed(0)})`);
    }
  }
  // El cable largo atraviesa el fondo por el agujero de 20 mm (no por una muesca) y el pasacables queda en el espesor del fondo
  const agV = agujerosDe(dv, e3v).filter((a) => /^Fondo /.test(a.nombre));
  exigir(agV.length === 1 && /Agujero de 20 mm/.test(agV[0].que) && /^a 575 mm del lado izquierdo/.test(agV[0].donde), `el cable largo debería atravesar el fondo inclinado por un agujero de 20 mm: ${JSON.stringify(agV)}`);
  const pasa = e3v.decos.find((d) => d.clave === 'pasacables');
  exigir(pasa && pasa.z >= plano.zFrente(pasa.y + pasa.sy / 2) - 8 && pasa.z + pasa.sz >= plano.zAtras(pasa.y + pasa.sy / 2) - 2, 'el pasacables debería quedar en el espesor del fondo inclinado');
  // El resto del mueble no cambia: mismas piezas de los frentes, tapas y cajones
  for (const re of [/^Tapa (?!de secado)/, /^Frente /, /^Zócalo/, /^Cajón /]) {
    const a = tv.filter((p) => re.test(p.nombre)).map((p) => [p.nombre, p.x, p.y, p.z, p.sx, p.sy, p.sz].join());
    const b = base0.partes.filter((p) => p.grupo === 'Mueble trasero' && re.test(p.nombre)).map((p) => [p.nombre, p.x, p.y, p.z, p.sx, p.sy, p.sz].join());
    exigir(a.join('|') === b.join('|'), `con el fondo inclinado no deberían cambiar ${re}`);
  }
}
// ---- Variante: base reforzada de la cama (se prueba siempre, con su propia configuración, aunque esté apagada por defecto) ----
{
  const cfgB = structuredClone(CONFIG_INICIAL);
  cfgB.cama.baseReforzada = true;
  const db = construir(cfgB);
  const pb = planificar(db.partes, cfgB);
  const b0 = construir({ ...structuredClone(CONFIG_INICIAL), cama: { ...CONFIG_INICIAL.cama, baseReforzada: false } });
  exigir(db.avisos.length === 0 && pb.lista.avisos.length === 0, `la base reforzada no debería dar avisos: ${[...db.avisos, ...pb.lista.avisos]}`);
  const camB = db.partes.filter((p) => p.grupo === 'Cama');
  const cam0 = b0.partes.filter((p) => p.grupo === 'Cama');
  // Nada de lo que ya estaba cambia: mismos ids y mismas medidas, salvo los dos listones de las bisagras (ahora rieles de 45 x 45 al piso, mismo id)
  exigir(camB.length === cam0.length + 12, `la base reforzada debería sumar 12 maderas a la cama (suma ${camB.length - cam0.length})`);
  exigir(db.partes.length === b0.partes.length + 12, 'la base reforzada solo debería agregar maderas a la cama');
  const bisagrasIds = cam0.filter((p) => /^Listón de las bisagras/.test(p.nombre)).map((p) => p.id);
  for (const q of cam0) {
    const n = camB.find((p) => p.id === q.id);
    if (bisagrasIds.includes(q.id)) continue;
    exigir(n && [n.nombre, n.x, n.y, n.z, n.sx, n.sy, n.sz].join() === [q.nombre, q.x, q.y, q.z, q.sx, q.sy, q.sz].join(), `con la base reforzada no debería cambiar ${q.id} (${q.nombre})`);
  }
  exigir(db.partes.filter((p) => p.grupo !== 'Cama').every((q) => { const o = b0.partes.find((p) => p.id === q.id); return o && [o.x, o.y, o.z, o.sx, o.sy, o.sz].join() === [q.x, q.y, q.z, q.sx, q.sy, q.sz].join(); }), 'la base reforzada no debería mover los otros muebles');
  // Los rieles del pasillo ocupan el lugar de los listones de las bisagras: mismo z y mismo largo, 45 x 45 al piso contra el costado
  for (const id of bisagrasIds) {
    const o = cam0.find((p) => p.id === id);
    const n = camB.find((p) => p.id === id);
    exigir(/^Riel del pasillo/.test(n.nombre) && n.mat === 'l45x45' && n.x === 660 && n.sx === 45 && n.y === 0 && n.sy === 45 && n.z === o.z && n.sz === o.sz, `${id} debería ser el riel del pasillo (45 x 45 al piso, en el lugar del listón de las bisagras)`);
  }
  // Lo que agrega: dos rieles sobre la cara del pasarruedas, un listón contra la pared en el pie, una viga en la cabecera y 8 postes
  const nuevas = camB.slice(cam0.length);
  const caja = (re) => nuevas.filter((p) => re.test(p.nombre));
  const rielP = caja(/^Riel del pie/)[0];
  const rielC = caja(/^Riel de la cabecera/)[0];
  const listonP = caja(/^Listón de piso del pie/)[0];
  const viga = caja(/^Viga del medio/)[0];
  const postes = caja(/^Poste/);
  exigir(rielP && rielC && listonP && viga && postes.length === 8, 'faltan piezas de la base reforzada');
  // Con la sección eléctrica en 500 mm la cama quedó pegada a su frente: el pie arranca a 110 mm de la puerta trasera (antes a 40)
  // y todo lo que se mide desde la cama se corre esos 70 mm; lo que se mide desde el pasarruedas (365 y 1165) queda donde estaba
  const dz = cfgI.van.largo - cfgI.trasero.profundidadL - cfgI.cama.largo - 40;
  exigir(dz === 70, `la cama debería haberse corrido 70 mm hacia el mamparo: ${dz}`);
  exigir(rielP.x === 190 && rielP.sx === 45 && rielP.z === 100 + dz && Math.abs(rielP.sz - 487.5) < 0.01, `el riel del pie debería ir a 190 mm de la pared, de ${100 + dz} a ${587.5 + dz} mm: ${rielP.x} ${rielP.z} ${rielP.sz}`);
  exigir(rielC.x === 190 && rielC.z === cfgI.van.archInicio + cfgI.van.archLargo && rielC.z + rielC.sz === 1780 + dz, `el riel de la cabecera debería ir desde el final del pasarruedas (${cfgI.van.archInicio + cfgI.van.archLargo}) hasta el refuerzo de la tapa (${1780 + dz}): ${rielC.z} ${rielC.sz}`);
  exigir(listonP.x === 10 && listonP.z === 100 + dz && listonP.z + listonP.sz === cfgI.van.archInicio, `el listón contra la pared del pie debería ir de ${100 + dz} a ${cfgI.van.archInicio} mm (hasta el pasarruedas): ${listonP.z} ${listonP.sz}`);
  exigir(viga.x === 235 && viga.x + viga.sx === 660 && viga.z === 1211 + dz, `la viga del medio debería ir entre los dos rieles de la cabecera, a la mitad de los largueros: ${viga.z}`);
  // Ninguna madera nueva se cruza con otra del modelo
  const cruza = (a, b) => a.x < b.x + b.sx - 0.01 && b.x < a.x + a.sx - 0.01 && a.y < b.y + b.sy - 0.01 && b.y < a.y + a.sy - 0.01 && a.z < b.z + b.sz - 0.01 && b.z < a.z + a.sz - 0.01;
  for (const n of nuevas) {
    for (const q of db.partes) {
      if (q.id === n.id) continue;
      exigir(!cruza(n, q), `${n.id} (${n.nombre}) se cruza con ${q.id} (${q.nombre})`);
    }
    exigir(n.x >= 10 - 0.01 && n.x + n.sx <= 705 + 0.01, `${n.id} se sale del ancho de la caja`);
  }
  // Cada poste apoya abajo (el piso o un listón de piso) y arriba (un listón, un larguero o la placa), a ras
  const toca = (a, b) => a.x < b.x + b.sx - 0.01 && b.x < a.x + a.sx - 0.01 && a.z < b.z + b.sz - 0.01 && b.z < a.z + a.sz - 0.01;
  for (const p of postes) {
    const abajo = p.y === 0 || camB.some((q) => q.id !== p.id && Math.abs(q.y + q.sy - p.y) < 0.01 && toca(p, q));
    const arriba = camB.some((q) => q.id !== p.id && Math.abs(q.y - (p.y + p.sy)) < 0.01 && toca(p, q));
    exigir(abajo, `${p.id} (${p.nombre}) no apoya abajo`);
    exigir(arriba, `${p.id} (${p.nombre}) no llega a lo que sostiene arriba`);
  }
  // Las uniones a mano de la base están contadas (cola y tornillos de testa y de los postes)
  exigir(db.uniones.some((u) => u.tipo === 'cola' && /Marcos de piso/.test(u.detalle)) && db.uniones.some((u) => /rieles y viga de piso/.test(u.herraje || '') && u.cantidad === 2 * 10), 'faltan las uniones a mano de los marcos de piso');
  exigir(db.uniones.filter((u) => /\(postes\)/.test(u.herraje || '')).reduce((t, u) => t + u.cantidad, 0) === 2 * 7 + 2 * 6 + 2 * 4, 'los tornillos de los postes no coinciden con lo esperado');
  // El despiece trae los listones nuevos: los rieles y la viga de 45 x 45, los postes de 30 x 30
  exigir(pb.planListones.l45x45 && pb.planListones.l45x45.sinColocar.length === 0 && pb.planListones.l30x30 && pb.planListones.l30x30.sinColocar.length === 0, 'los listones nuevos deberían entrar en las barras');
  // Tutorial: dos pasos nuevos antes de las cajas, los refuerzos y los rieles se arman ahí y no se repiten
  const tutB = armarTutorial(db, pb, cfgB, electrico3d(cfgB));
  const camT = tutB.muebles.find((m) => m.grupo === 'Cama');
  const idsPasos = camT.pasos.map((x) => x.id);
  exigir(idsPasos.indexOf('cam-11') >= 0 && idsPasos.indexOf('cam-11') < idsPasos.indexOf('cam-12') && idsPasos.indexOf('cam-12') < idsPasos.indexOf('cam-4'), `los pasos de la base reforzada deberían ir antes de las cajas: ${idsPasos}`);
  const enPaso = (id) => new Set((camT.pasos.find((x) => x.id === id).piezas || []).map((r) => r.id));
  const marcos = enPaso('cam-11');
  exigir(['CAM-20', 'CAM-21', 'CAM-22', 'CAM-23', ...bisagrasIds, rielP.id, rielC.id, listonP.id, viga.id].every((id) => marcos.has(id)), 'el paso de los marcos de piso debería traer refuerzos, rieles, listón de piso y viga');
  exigir(postes.every((p) => enPaso('cam-12').has(p.id)), 'el paso de los postes debería traer los 8 postes');
  exigir(!['CAM-20', 'CAM-21', 'CAM-22', 'CAM-23'].some((id) => enPaso('cam-4').has(id)) && !bisagrasIds.some((id) => enPaso('cam-7').has(id)), 'los refuerzos y los rieles no deberían repetirse en las cajas ni en las puertas');
  // Sin la variante, los pasos nuevos no existen
  const camT0 = armarTutorial(b0, planificar(b0.partes, CONFIG_INICIAL), CONFIG_INICIAL, electrico3d(CONFIG_INICIAL)).muebles.find((m) => m.grupo === 'Cama');
  exigir(!camT0.pasos.some((x) => x.id === 'cam-11' || x.id === 'cam-12'), 'sin la base reforzada no debería haber pasos nuevos');
}

// ---- Mueble derecho: tapa el pasarruedas, hueco del inodoro atrás, dos cajones, mesada y alacena atrás ----
{
  const der = data.partes.filter((p) => p.grupo === 'Mueble derecho');
  const van = CONFIG_INICIAL.van;
  const de = CONFIG_INICIAL.derecho;
  const t = CONFIG_INICIAL.materiales.estructura.t;
  const ly = data.layout.derecho;
  const por = (nombre) => der.find((p) => p.nombre === nombre);
  exigir(!data.partes.some((p) => p.grupo === 'Caja del inodoro') && !data.equipos.some((e) => e.id === 'inodoro'), 'la caja del inodoro ya no existe');
  exigir(der.length === 26 && der.map((p) => p.id).join() === Array.from({ length: 26 }, (_, i) => `DER-${String(i + 1).padStart(2, '0')}`).join(), `el mueble derecho debería tener 26 maderas con ids DER-01 a 26 y tiene ${der.length}`);
  // Medidas de afuera: 122 de largo (3 tableros + 84 de pasarruedas + 33,5 de hueco), 125 de alto y 35 de fondo, contra la pared derecha
  exigir(Math.abs(ly.largo - 1220) < 0.01 && ly.largo === 3 * t + de.arco.largo + de.hueco, `el mueble debería medir 1220 mm de largo y mide ${ly.largo}`);
  // La tabla abatible cuelga plegada contra el costado de la cabina, fuera del largo del mueble: no cuenta para sus extremos
  const abat = por('Mesada abatible (cuelga contra el costado de la cabina)');
  const cuerpo = der.filter((p) => p !== abat);
  const x0 = Math.min(...cuerpo.map((p) => p.x));
  const x1 = Math.max(...cuerpo.map((p) => p.x + p.sx));
  exigir(Math.abs(x1 - van.ancho) < 0.01 && Math.abs(x1 - x0 - 350) < 0.01, `el mueble debería ir contra la pared derecha con 350 mm de fondo (hay ${x1 - x0})`);
  exigir(Math.abs(Math.max(...cuerpo.map((p) => p.y + p.sy)) - 1250) < 0.01 && Math.min(...der.map((p) => p.y)) >= 0, 'el mueble debería medir 1250 mm de alto');
  exigir(Math.abs(Math.min(...cuerpo.map((p) => p.z)) - de.zInicio) < 0.01 && Math.abs(Math.max(...cuerpo.map((p) => p.z + p.sz)) - ly.zZ) < 0.01, 'el mueble debería ir desde zInicio hasta su costado del lado de la cabina');
  // De atrás hacia la cabina: costado trasero, hueco del inodoro (33,5 x 43,7), división, pasarruedas (84) y costado de la cabina
  const cT = por('Costado trasero');
  const dv = por('División del hueco y el pasarruedas');
  const cD = por('Costado delantero');
  exigir(Math.abs(dv.z - cT.z - t - de.hueco) < 0.01 && Math.abs(cD.z - dv.z - t - de.arco.largo) < 0.01, 'el hueco mide 335 mm y el pasarruedas 840 mm entre tableros, con el hueco del lado de atrás');
  exigir(Math.abs(ly.zHueco[1] - ly.zHueco[0] - 335) < 0.01 && ly.zHueco[1] <= ly.zArco[0], 'el hueco del inodoro queda antes del pasarruedas (del lado de las puertas de atrás)');
  const piso = por('Piso de los cajones (sobre el hueco y el pasarruedas)');
  exigir(Math.abs(piso.y - 437) < 0.01 && piso.y >= van.archAlto, 'el piso de los cajones tiene que pasar por encima del pasarruedas (437 mm)');
  exigir(Math.abs(dv.y + dv.sy - piso.y) < 0.01 && Math.abs(cT.y) < 0.01, 'el hueco del inodoro mide 437 mm de alto, del piso de la van a la cara de abajo del piso de los cajones');
  // Fila de dos cajones del mismo alto bajo la mesada nivelada; del lado de la cabina no hay nada arriba de la mesada
  const mesada = por('Mesada');
  const fi = por('Frente cajón izquierdo');
  const fd = por('Frente cajón derecho');
  exigir(fi && fd && Math.abs(fi.sy - fd.sy) < 0.01 && Math.abs(fi.sz - fd.sz) < 0.01, 'los dos cajones deberían ser iguales');
  exigir(fd.z < fi.z, 'el cajón derecho (de atrás) va sobre el hueco del inodoro y el izquierdo del lado de la cabina');
  exigir(Math.abs(mesada.y + mesada.sy - de.altoViga) < 0.01 && Math.abs(mesada.z - (cT.z + t)) < 0.01 && Math.abs(mesada.z + mesada.sz - (cD.z + cD.sz)) < 0.01, 'la mesada debería ir de punta a punta a la altura de la viga, por encima del costado de la cabina y a ras de su cara de afuera');
  exigir(fi.y >= piso.y + piso.sy && fi.y + fi.sy <= mesada.y, 'los frentes de los cajones deberían entrar entre el piso y la mesada');
  const divU = por('División de la alacena');
  exigir(Math.abs(divU.z + divU.sz - (cT.z + de.alacena.largo)) < 0.01, 'la alacena mide 585 mm de afuera a afuera, del lado de atrás');
  exigir(der.filter((p) => p.y + p.sy > de.altoViga + 0.01 && p.z > divU.z + divU.sz + 0.01).length === 0, 'del lado de la cabina no debería haber nada arriba de la mesada');
  exigir(Math.abs(cD.y + cD.sy - mesada.y) < 0.01, 'el costado del lado de la cabina llega hasta abajo de la mesada, que lo cubre');
  const tapaAl = por('Tapa de la alacena');
  exigir(Math.abs(tapaAl.z + tapaAl.sz - (divU.z + divU.sz)) < 0.01 && Math.abs(tapaAl.z - (cT.z + t)) < 0.01, 'la tapa de la alacena debería cubrir también el canto de arriba de la división');
  exigir(!der.some((p) => /Hueco abierto|\(hueco abierto\)/.test(p.nombre)), 'el hueco abierto de 7 cm ya no va');
  const pu = por('Alacena - puerta');
  exigir(pu && pu.z >= cT.z + t && pu.z + pu.sz <= divU.z, 'la puerta de la alacena va entre el costado de atrás y su división');
  exigir(!der.some((p) => /mesa plegable|módulo|Panel trasero alto/.test(p.nombre)), 'ya no quedan la mesa plegable ni el módulo viejo');
  // El pasarruedas del 3D cae justo donde el mueble lo espera (el hueco de 33,5 cm entra) y no hay avisos
  exigir(Math.abs(ly.zArco[0] - van.archInicio) < 0.01 && data.avisos.length === 0, `el mueble y el pasarruedas deberían coincidir sin avisos: ${JSON.stringify(data.avisos)}`);
  exigir(data.partes.filter((p) => p.ext).every((p) => p.x + p.sx + CONFIG_INICIAL.cama.extension <= x0 - 100), 'la cama extendida debería dejar al menos 100 mm de paso hasta el mueble derecho');
  // La puerta gira sobre el borde del costado de atrás (el botón queda del lado de la división) y los cajones salen hacia el pasillo
  const abr = planAbrir(data);
  const mP = abr.porParte[pu.id];
  exigir(mP && mP.tipo === 'puerta', 'la puerta de la alacena debería abrirse');
  exigir(abr.porParte[fi.id] && abr.porParte[fi.id].tipo === 'cajon' && abr.porParte[fi.id].v[0] < 0, 'el cajón izquierdo debería salir hacia el pasillo');
  // Puerta del pasarruedas: baja sobre su borde de abajo, con botón push y tope en el ángulo de la config; el listón de las bisagras va detrás
  const puerta = por('Puerta del pasarruedas (bisagras abajo)');
  exigir(puerta && puerta.bisagraAbajo && Math.abs(puerta.z - (dv.z + dv.sz)) <= 2 + 0.01 && Math.abs(puerta.y + puerta.sy - piso.y) < 0.01, 'la puerta del pasarruedas va entre la división y el costado, hasta el piso de los cajones');
  exigir(data.botones.some((b) => b.nombre === puerta.nombre && b.eje === 'x-'), 'la puerta del pasarruedas lleva un botón push hacia el pasillo');
  const mPu = abr.porParte[puerta.id];
  exigir(mPu && mPu.tipo === 'tapa' && Math.abs(Math.abs(mPu.giro) - (de.puerta.angulo * Math.PI) / 180) < 1e-6 && mPu.giro > 0, 'la puerta del pasarruedas debería bajar solo hasta el ángulo de las cintas, hacia el pasillo');
  exigir(Math.abs(mPu.pivote[0] - puerta.x) < 0.01 && Math.abs(mPu.pivote[1] - puerta.y) < 0.01, 'la puerta del pasarruedas gira sobre su borde de abajo, por la cara de afuera');
  const lis = por('Listón de las bisagras (pasarruedas)');
  exigir(lis && lis.mat === 'l30x30' && Math.abs(lis.z - ly.zArco[0]) < 0.01 && Math.abs(lis.z + lis.sz - ly.zArco[1]) < 0.01 && lis.x >= puerta.x + puerta.sx - 0.01 && lis.y === 0, 'el listón de las bisagras va entre la división y el costado, detrás de la puerta, sobre el piso');
  const cinta = data.herrajes.find((h) => h.grupo === 'Mueble derecho' && /^Cinta de tope/.test(h.nombre));
  exigir(cinta && cinta.cantidad === 2 && ly.cinta && ly.cinta.largo > 250 && ly.cinta.largo < 450, `la puerta del pasarruedas lleva dos cintas de tope de un largo razonable (${ly.cinta && ly.cinta.largo})`);
  // La cinta queda tirante justo en el ángulo máximo: a ese ángulo mide lo que dice, y cerrada tiene que quedar floja (más corta)
  {
    const A = (de.puerta.angulo * Math.PI) / 180;
    const dist = (ang) => Math.hypot(ly.cinta.aCostado[0] - (t * Math.cos(ang) - ly.cinta.aPuerta * Math.sin(ang)), ly.cinta.aCostado[1] - (ly.cinta.aPuerta * Math.cos(ang) + t * Math.sin(ang)));
    exigir(Math.abs(dist(A) - ly.cinta.largo) < 1 && dist(0) < ly.cinta.largo - 50, 'la cinta tiene que estar tirante en el ángulo máximo y floja con la puerta cerrada');
  }
  exigir(data.herrajes.some((h) => h.grupo === 'Mueble derecho' && /^Bisagra de cazoleta 35 mm \(puerta del pasarruedas\)/.test(h.nombre) && h.cantidad === 3), 'la puerta del pasarruedas lleva tres bisagras');
  exigir(data.herrajes.some((h) => h.grupo === 'Mueble derecho' && /Bisagra de cazoleta/.test(h.nombre) && h.cantidad === 2), 'la puerta de la alacena lleva dos bisagras');
  // Tabla abatible: cuelga plegada de la cara de afuera del costado de la cabina, con el borde de arriba pegado a la mesada, y abierta queda a ras de ella
  exigir(abat && abat.bisagraArriba === 'z+' && Math.abs(abat.z - (cD.z + cD.sz)) < 0.01 && Math.abs(abat.y + abat.sy - mesada.y) < 0.01 && Math.abs(abat.sx - de.profundidad) < 0.01 && Math.abs(abat.sy - de.mesaAbatible.largo) < 0.01, 'la tabla abatible cuelga plegada contra el costado de la cabina, bajo la mesada');
  const mAb = abr.porParte[abat.id];
  exigir(mAb && mAb.tipo === 'tapaX' && Math.abs(mAb.giro + Math.PI / 2) < 1e-6 && Math.abs(mAb.pivote[0] - mesada.y) < 0.01 && Math.abs(mAb.pivote[1] - abat.z) < 0.01, 'la tabla abatible se levanta 90 grados sobre su borde de arriba, hacia la cabina');
  exigir(Math.abs(mesada.y + abat.sz - de.altoViga) < 0.01, 'abierta, la tabla abatible queda a ras de la mesada');
  exigir(!data.botones.some((b) => b.nombre === abat.nombre), 'la tabla abatible se levanta con la mano, sin botón');
  exigir(data.herrajes.some((h) => h.grupo === 'Mueble derecho' && /^Escuadra plegable/.test(h.nombre) && h.cantidad === 2) && data.herrajes.some((h) => h.grupo === 'Mueble derecho' && /^Imán o pestillo/.test(h.nombre)), 'la tabla abatible lleva dos escuadras plegables y algo que la trabe plegada');
  // Esquinas redondeadas como las placas de la cama, solo en las que quedan libres
  exigir(contorno(mesada).radio === de.radio && contorno(mesada).esquinas === 1 && contorno(tapaAl).esquinas === 1 && contorno(abat).esquinas === 2, 'la mesada y la tapa de la alacena llevan una esquina redondeada y la tabla abatible las dos de abajo');
  exigir(contorno(mesada).cmds.filter((c) => c.t === 'A').length === 1 && Math.abs(contorno(mesada).cmds.find((c) => c.t === 'A').cv + (mesada.sz - de.radio)) < 0.01, 'la esquina redondeada de la mesada es la del pasillo y la cabina');
  // Los frentes tienen botón, los dos cajones salen hacia el pasillo
  // Todo el mueble queda fijo
  for (const p of der.filter((q) => !/^(Frente|Alacena - puerta|Puerta del pasarruedas|Mesada abatible)/.test(q.nombre))) exigir(data.juntas.some((j) => (j.cara === p.id || j.canto === p.id)), `${p.id} (${p.nombre}) debería estar unida a otra madera`);
}
process.exit(fallos ? 1 : 0);
