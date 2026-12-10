// Lista de cortes, plano de placas, peso y lista de compras.
import { optimizarPlacas, optimizarListones } from './packer.js';
import { resumenFijaciones } from './fijaciones.js';
import { NOMBRE_BOTON } from './contexto.js';
import { medidasDe } from './medidas.js';

const r1 = (n) => Math.round(n * 10) / 10;

export function listaDeCortes(partes, cfg) {
  const placas = {};
  const listones = {};
  const avisos = [];

  for (const p of partes) {
    if (p.salidaDe) continue; // sale de otra placa (las varillas móviles salen de las ranuras de la placa fija)
    if (p.tipo === 'liston') {
      const dims = [p.sx, p.sy, p.sz].sort((a, b) => b - a);
      (listones[p.mat] = listones[p.mat] || []).push({
        id: p.id,
        grupo: p.grupo,
        nombre: p.nombre,
        largo: r1(dims[0]),
      });
    } else {
      const dims = medidasDe(p, cfg);
      const t = dims[2];
      const esperado = cfg.materiales[p.mat].t;
      if (Math.abs(t - esperado) > 0.6) {
        avisos.push(`${p.id}: el espesor (${r1(t)} mm) no coincide con el material (${esperado} mm).`);
      }
      // Lo que se corta a medida, contra lo armado, se acomoda en la hoja en bruto: la medida del modelo más el margen para recortar
      const am = p.aMedida;
      (placas[p.mat] = placas[p.mat] || []).push({
        id: p.id,
        grupo: p.grupo,
        nombre: p.nombre,
        L: r1(dims[0] + (am ? am.margen[0] : 0)),
        A: r1(dims[1] + (am ? am.margen[1] : 0)),
        t: r1(t),
        ...(am ? { aMedida: am.momento, Lm: r1(dims[0]), Am: r1(dims[1]) } : {}),
      });
    }
  }
  return { placas, listones, avisos };
}

export function planificar(partes, cfg) {
  const lista = listaDeCortes(partes, cfg);
  const planPlacas = {};
  for (const [mat, piezas] of Object.entries(lista.placas)) {
    planPlacas[mat] = optimizarPlacas(piezas, cfg.materiales[mat], cfg.corte);
  }
  const planListones = {};
  for (const [mat, piezas] of Object.entries(lista.listones)) {
    planListones[mat] = optimizarListones(piezas, cfg.listones[mat].largo, cfg.corte.kerf);
  }
  return { lista, planPlacas, planListones };
}

export function pesoEstimado(partes, cfg) {
  let kg = 0;
  for (const p of partes) {
    if (p.salidaDe) continue; // ya está dentro del volumen de la placa de la que sale
    const vol = (p.sx * p.sy * p.sz) / 1e9; // m3
    const dens = p.tipo === 'liston' ? cfg.listones[p.mat].densidad : cfg.materiales[p.mat].densidad;
    kg += vol * dens;
  }
  return kg;
}

// instalacion: la lista exacta de terminales, WAGO y materiales que arma el cableado paso a paso (engine/cableado.js)
export function listaDeCompras(data, plan, cfg, resElec, elec3d, instalacion = null) {
  const filas = [];
  for (const [mat, res] of Object.entries(plan.planPlacas)) {
    const m = cfg.materiales[mat];
    if (m.retazo) {
      // Una pieza suelta que sale de un retazo: no hace falta comprar la hoja entera
      const piezas = data.partes.filter((p) => p.mat === mat && !p.salidaDe);
      filas.push({
        categoria: 'Madera',
        item: `${m.nombre}: retazo de ${piezas.map((p) => [p.sx, p.sy, p.sz].sort((a, b) => b - a).slice(0, 2).join(' x ')).join(' y ')} mm`,
        cantidad: piezas.length,
        nota: 'Alcanza con un retazo: no hace falta comprar la hoja entera.',
      });
      continue;
    }
    filas.push({
      categoria: 'Madera',
      item: `${m.nombre} - hoja ${m.hojaL} x ${m.hojaA} mm`,
      cantidad: res.hojas.length,
      nota: `Aprovechamiento ${Math.round(res.aprovechamientoTotal * 100)} %. Sumar una hoja de margen si querés errores de corte.`,
    });
  }
  for (const [mat, res] of Object.entries(plan.planListones)) {
    const l = cfg.listones[mat];
    filas.push({
      categoria: 'Madera',
      item: `${l.nombre} x ${l.largo} mm`,
      cantidad: res.barras.length,
      nota: '',
    });
  }
  // Herrajes agrupados por nombre
  const mapa = new Map();
  for (const h of data.herrajes) {
    const k = h.nombre;
    mapa.set(k, (mapa.get(k) || 0) + h.cantidad);
  }
  for (const [item, cantidad] of mapa) {
    // Los botones push se venden en packs de 10 con sus pestillos
    const nota = item === NOMBRE_BOTON ? `Se vende en packs de 10 con sus pestillos y tornillos: ${Math.ceil(cantidad / 10)} pack(s)` : '';
    filas.push({ categoria: 'Herrajes', item, cantidad, nota });
  }
  const fij = resumenFijaciones(data.uniones, data.anclajes, data.juntas);
  for (const f of fij.totales) {
    filas.push({ categoria: 'Fijaciones', item: f.nombre, cantidad: f.cantidad, nota: f.nota });
  }
  for (const e of data.equipos) {
    filas.push({ categoria: 'Equipos', item: e.nombre, cantidad: 1, nota: e.estado || 'Ya comprado' });
  }
  if (elec3d) {
    for (const e of elec3d.equipos) {
      filas.push({ categoria: 'Equipos', item: e.nombre, cantidad: 1, nota: e.estado || 'Ya comprado' });
    }
  }
  if (resElec) {
    for (const c of resElec.cableCompras) {
      filas.push({ categoria: 'Cables y protecciones', item: c.item, cantidad: `${c.metros} m`, nota: 'Largo medido en el 3D, con 15 % de sobrante' });
    }
    // Fusibles por cable que lleva protección propia
    const fus = new Map();
    let hayAc = false;
    for (const t of resElec.tramos) {
      // La señal no lleva fusible; los tramos marcados sinFusible ya los protege el fusible o el disyuntor del tramo anterior
      if (t.tipo === 'senal' || t.sinFusible) continue;
      if (t.tipo === 'ac') {
        // De 230 V: una sola protección para la línea (las dos tomas comparten el diferencial del inversor), no un fusible
        hayAc = true;
        continue;
      }
      const k = `Fusible ${t.fusible} A`;
      fus.set(k, (fus.get(k) || 0) + 1);
    }
    for (const [item, cantidad] of fus) {
      filas.push({ categoria: 'Cables y protecciones', item, cantidad, nota: 'Uno por línea; la caja de fusibles reparte las de 12 V' });
    }
    if (hayAc) {
      filas.push({ categoria: 'Cables y protecciones', item: 'Diferencial con protección RCBO 16 A, 30 mA, tipo A (Schneider Resi9 R9D01616)', cantidad: 1, nota: 'A la salida del inversor, antes de las tomas. Confirmar con el manual del inversor si une neutro y tierra' });
      filas.push({ categoria: 'Cables y protecciones', item: 'Caja IP65 de 5 módulos para riel DIN', cantidad: 1, nota: 'Para el diferencial. Todavía sin lugar en el 3D' });
    }
    filas.push({ categoria: 'Cables y protecciones', item: 'Barra colectora negativa 250 A (4 espárragos M8)', cantidad: 1, nota: 'Une los negativos de la batería, el inversor, el DC-DC y la caja de fusibles. Posición propuesta en la bahía (Armado, Cableado)' });
    filas.push({ categoria: 'Cables y protecciones', item: 'Cinta térmica para la sonda del termostato y bridas', cantidad: 1, nota: 'Para pegar la sonda a la batería y sujetar la almohadilla' });
    if (instalacion && instalacion.length) {
      // Lo exacto: cada terminal, WAGO y material, contado punta por punta en el cableado paso a paso
      for (const h of instalacion) filas.push({ categoria: 'Terminales y conectores', item: h.nombre, cantidad: h.cantidad, nota: h.nota || 'Contado en el cableado paso a paso (Armado, Cableado)' });
    } else {
      filas.push({ categoria: 'Cables y protecciones', item: 'Terminales de ojal y termocontraíbles', cantidad: 1, nota: 'Un surtido para todos los calibres' });
    }
    filas.push({ categoria: 'Cables y protecciones', item: 'Pasacables de goma 20 mm', cantidad: 13, nota: 'Estantes, divisores, tablero, fondo y mamparo' });
    filas.push({ categoria: 'Cables y protecciones', item: 'Manguera de grado alimenticio, abrazaderas y T', cantidad: 1, nota: 'Bidones, bomba y canilla' });
  }
  return filas;
}
