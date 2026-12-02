// Sistema eléctrico en 3D: equipos con posición, cables como polilíneas y escenario
// (puerta lateral, vigas y asientos). Todo en mm con los mismos ejes que los muebles.
//
// Camino de la energía:
//   batería del auto (bajo el asiento del acompañante) -> fusible ANL -> cable largo por el piso bajo los asientos
//   -> hueco inferior del mamparo -> DC-DC -> disyuntor 1 (150 A) -> batería de 150 Ah -> fusible ANL de 125 A -> disyuntor 3
//   (150 A) -> inversor -> diferencial 16 A / 30 mA (todavía sin lugar en el 3D) -> enchufes
//   batería -> disyuntor 2 (150 A) -> caja de fusibles de 12 salidas -> heladera y panel de 5 interruptores (el 5 queda libre)
//   -> 4 tiras LED, lámpara flexible y bomba; y una salida propia de 5 A al termostato del calefactor de la batería
//   (almohadilla bajo la batería sobre una plancha aislante, con la sonda pegada a la batería)
//   El mando del inversor (pantalla LCD, cable RJ45) va en el tablero junto al panel de interruptores
//
// Todo lo eléctrico del mueble está en la sección izquierda (E), al piso y bajo el plano de la cama, con la
// batería (bornes arriba). El tablero con interruptores y enchufes queda sobre la cama, en el frente de esa misma
// sección, con la heladera arriba. Los cables del tablero van por el hueco que queda entre el estante del eléctrico y
// el de la heladera.
// El extractor del techo no tiene conexión: se deja en el 3D para ubicar las luces. Las 4 tiras LED van del mismo inicio
// al mismo fin: las dos centrales a cada lado del extractor (interruptor 1) y las dos laterales cerca de las paredes
// (interruptor 2). La lámpara flexible (interruptor 3) está en la pared izquierda, sobre la viga: su cable va por el
// techo y baja por la viga.

import { disposicionTrasero } from './disposicion.js';
import { planoFondo } from './fondoInclinado.js';

export const GRUPO_ELEC = 'Eléctrico';

export function electrico3d(cfg) {
  const { van, equipos: eq, vehiculo: ve, led, extractor: ex, lampara: lamp } = cfg;
  const L = disposicionTrasero(cfg);
  const { zF, zFL, zB: zb, zFondo, yTapa, sec, E, W } = L;
  const bomba = W.bomba;
  const EN = 'Mueble trasero';

  const caja = (id, nombre, x, y, z, sx, sy, sz, extra) => ({ id, nombre, grupo: GRUPO_ELEC, x, y, z, sx, sy, sz, ...extra });

  // --- Batería, inversor y DC-DC en la sección E (eléctrica); disyuntores, caja de fusibles y fusible ANL en la bahía bajo el cajón de cubiertos ---
  const b = E.bateria;
  const bateria = caja('bateria', 'Batería de litio 150 Ah', b.x, b.y, b.z, b.sx, b.sy, b.sz, {
    en: EN,
    color: '#1565c0',
    nota: 'En la sección eléctrica (izquierda), al piso y contra el fondo. Los bornes salen por el costado derecho, los dos juntos, hacia el divisor',
  });
  const xTP = E.borne.x; // borne positivo, en la cara de la derecha de la batería
  const yTP = E.borne.y;
  const zTP = E.borne.z; // z del borne positivo; el negativo está 60 mm más atrás

  const iv = E.inversor;
  const inversor = caja('inversor', 'Inversor 12 V a 230 V', iv.x, iv.y, iv.z, iv.sx, iv.sy, iv.sz, {
    en: EN,
    color: '#455a64',
    nota: 'Ya comprado. En la sección eléctrica, adelante y bajo el tablero, a la izquierda del DC-DC; se alcanza por la puerta lateral',
  });
  const an = E.anl;
  const fusiblePrincipal = caja('fusiblePrincipal', 'Fusible principal del inversor', an.x, an.y, an.z, an.sx, an.sy, an.sz, {
    en: EN,
    color: '#ffb300',
    nota: 'En la bahía de los disyuntores (bajo el cajón de cubiertos), detrás de la caja de fusibles y a la vista al abrir la puerta de la bahía',
  });
  const fs = E.fusibles;
  const fusibles = caja('fusibles', 'Caja de fusibles', fs.x, fs.y, fs.z, fs.sx, fs.sy, fs.sz, {
    en: EN,
    color: '#ef6c00',
    nota: 'Reparte la energía de 12 V. En la bahía de los disyuntores, adelante y a la izquierda, a la vista al abrir la puerta; sus cables suben por el pasacables del divisor 1',
  });
  const dd = E.dcdc;
  const dcdc = caja('dcdc', 'Cargador DC-DC', dd.x, dd.y, dd.z, dd.sx, dd.sy, dd.sz, {
    en: EN,
    color: '#00897b',
    nota: 'Carga la batería de 150 Ah desde la del auto. En la sección eléctrica, adelante y contra el divisor: el cable largo entra por el fondo del mueble, pasa por el pasillo que queda entre la batería y el divisor y llega derecho a su cara de atrás',
  });

  // --- Disyuntores de 150 A de rearme manual (los tres iguales), en una columna en la bahía, a la derecha de la caja de fusibles ---
  const c1 = E.cb1;
  const c2 = E.cb2;
  const c3 = E.cb3;
  const cortacircuitos1 = caja('cortacircuitos1', 'Disyuntor 150 A (DC-DC a batería)', c1.x, c1.y, c1.z, c1.sx, c1.sy, c1.sz, {
    en: EN,
    color: '#212121',
    estado: 'Disyuntor de 150 A con rearme manual (los tres son iguales)',
    nota: 'En la bahía de los disyuntores, el de más atrás de la columna, con la palanca hacia arriba. Corta a mano la línea del DC-DC a la batería',
  });
  const cortacircuitos2 = caja('cortacircuitos2', 'Disyuntor 150 A (batería a caja de fusibles)', c2.x, c2.y, c2.z, c2.sx, c2.sy, c2.sz, {
    en: EN,
    color: '#212121',
    estado: 'Disyuntor de 150 A con rearme manual (los tres son iguales)',
    nota: 'En la bahía de los disyuntores, el del medio de la columna. Corta a mano todo lo de 12 V que reparte la caja de fusibles',
  });
  const cortacircuitos3 = caja('cortacircuitos3', 'Disyuntor 150 A (batería a inversor)', c3.x, c3.y, c3.z, c3.sx, c3.sy, c3.sz, {
    en: EN,
    color: '#212121',
    estado: 'Disyuntor de 150 A con rearme manual (los tres son iguales)',
    nota: 'En la bahía de los disyuntores, el de más adelante de la columna (el que más se toca). Corta a mano la línea del inversor',
  });

  // --- Calefactor de la batería contra el frío: aislante, almohadilla y termostato con sonda ---
  const ai = E.aislante;
  const aislante = caja('aislante', 'Aislante bajo la batería (espuma 10 mm)', ai.x, ai.y, ai.z, ai.sx, ai.sy, ai.sz, {
    en: EN,
    color: '#fdd835',
    estado: 'Falta comprar',
    nota: 'Plancha de espuma aislante de 10 mm entre el piso y la almohadilla; sobresale unos 5 mm a los costados y 15 mm al frente',
  });
  const ca = E.calefactor;
  const calefactor = caja('calefactor', 'Almohadilla calefactora 12 V (30 W)', ca.x, ca.y, ca.z, ca.sx, ca.sy, ca.sz, {
    en: EN,
    color: '#d84315',
    estado: 'Falta comprar',
    nota: 'Plana, bajo la cara de abajo de la batería (queda tapada por ella), sobre el aislante',
  });
  const te = E.termostato;
  const termostato = caja('termostato', 'Termostato con sonda (enciende a 4 grados y apaga a 10)', te.x, te.y, te.z, te.sx, te.sy, te.sz, {
    en: EN,
    color: '#1b5e20',
    estado: 'Falta comprar',
    nota: 'Pegado al divisor 1, del lado de la batería y justo bajo la ranura: su cable de 12 V llega directo desde la bahía. La sonda va pegada al costado de la batería',
  });

  // --- Tablero en el frente de la sección eléctrica, sobre la cama, del lado del divisor ---
  const ps = eq.panelSwitches;
  const ench = eq.enchufe;
  const yTab = L.yCamaSup + 45; // sobre la cama, entre la cama y el primer cajón de cocina
  const panelSwitches = caja('panelSwitches', 'Panel de 5 interruptores', E.xPanel, yTab + 5, zFL - ps.z, ps.x, ps.y, ps.z, {
    color: '#263238',
    nota: 'En el tablero del frente de la sección eléctrica, sobre la cama, a la izquierda de los enchufes',
  });
  const enchufe1 = caja('enchufe1', 'Enchufe 230 V con USB-C (1)', E.xEnchufe1, yTab, zFL - ench.z, ench.x, ench.y, ench.z, {
    color: '#eceff1',
    nota: 'En el tablero del frente de la sección eléctrica, a la derecha del panel de interruptores',
  });
  const enchufe2 = caja('enchufe2', 'Enchufe 230 V con USB-C (2)', E.xEnchufe2, yTab, zFL - ench.z, ench.x, ench.y, ench.z, {
    color: '#eceff1',
    nota: 'En el tablero del frente de la sección eléctrica, al lado del primero',
  });

  // --- Techo: cuatro tiras LED y el extractor (sin conexión) ---
  const yTecho = van.alto;
  const zLed0 = 250;
  const largoLed = led.largoM * 1000;
  const tira = (id, n, xc, nota) =>
    caja(id, `Tira LED ${led.largoM} m (${n})`, xc - 10, yTecho - 8, zLed0, 20, 8, largoLed, { color: '#fff59d', emisivo: true, nota });
  const ledA = tira('ledA', 1, led.x1, 'Techo, central izquierda: pasa por el costado de la claraboya, a 6 cm del marco');
  const ledB = tira('ledB', 2, led.x2, 'Techo, central derecha: pasa por el otro costado de la claraboya, a 6 cm del marco');
  const ledC = tira('ledC', 3, led.x3, 'Techo, lateral izquierda, cerca de la pared de la cama');
  const ledD = tira('ledD', 4, led.x4, 'Techo, lateral derecha, cerca de la pared del mueble derecho');
  const extractor = caja('extractor', 'Extractor de techo (sin conexión)', ex.x - ex.marco / 2, yTecho - 25, ex.z - ex.marco / 2, ex.marco, 25, ex.marco, {
    color: '#cfd8dc',
    nota: `Se abre a mano, sin ventilador. Hueco ${ex.hueco} mm, con el marco ${ex.marco} mm`,
  });

  // --- Lámpara flexible en la pared izquierda, sobre la viga sin aislar, a la altura del pecho de quien está acostado ---
  const lm = eq.lampara;
  const xViga = 22; // la viga sobresale 22 mm de la pared
  const zL = lamp.z;
  const yL = lamp.y; // centro de la base
  const lampara = caja('lampara', 'Lámpara flexible de lectura 12 V', xViga, yL - lm.y / 2, zL - lm.z / 2, lm.x, lm.y, lm.z, {
    color: '#212121',
    nota: 'Pared izquierda, sobre la viga sin aislar de 22 cm que queda entre el pasarruedas y la puerta; a la altura del pecho al estar acostado',
  });
  const yTopeL = lampara.y + lampara.sy; // cara de arriba de la base: ahí entra el cable

  // --- Batería del auto bajo el asiento del acompañante ---
  const ba = eq.bateriaAuto;
  const bateriaAuto = caja('bateriaAuto', 'Batería del auto', ve.bateriaX - ba.x / 2, ve.bateriaY, ve.bateriaZ - ba.z / 2, ba.x, ba.y, ba.z, {
    color: '#b71c1c',
    nota: 'Debajo del asiento del acompañante, lado de la puerta derecha',
  });
  const anlCaja = caja('anl', 'Fusible ANL', bateriaAuto.x - 80, 200, ve.bateriaZ - 10, 60, 40, 40, {
    color: '#ffb300',
    nota: 'A menos de 30 cm del borne positivo de la batería del auto',
  });

  const equipos = [
    bateria, fusibles, fusiblePrincipal, inversor, dcdc, cortacircuitos1, cortacircuitos2, cortacircuitos3, aislante, calefactor, termostato,
    panelSwitches, enchufe1, enchufe2,
    ledA, ledB, ledC, ledD, lampara, extractor, bateriaAuto, anlCaja,
  ];

  // --- Cables (puntos en mm). tipo: dc | ac | senal | agua ---
  const zA = ve.bateriaZ - 10; // cota z del fusible ANL del auto
  const xTerm = bateriaAuto.x + 20; // borne positivo de la batería del auto
  const xEnt = dcdc.x + dcdc.sx - 30; // por donde entra el cable largo al mueble: derecho, por el pasillo entre la batería y el divisor, a la cara de atrás del DC-DC
  const yEnt = 60; // altura de la entrada: pasa por el hueco de 100 mm bajo la curva del mamparo
  const zUnder = 2600; // recorrido bajo los asientos
  const yCan = yTecho - 12; // cota de los cables en el techo
  const zFinA = zLed0 + largoLed;
  const xCeil = xViga + 90; // por el techo el cable de la lámpara corre cerca de la pared izquierda, antes de bajar por la viga
  // Con el fondo inclinado (variante) la cara de adelante del fondo se corre hacia el frente al subir: los cables que van pegados
  // al fondo lo hacen detrás de lo más alto de su recorrido (las tapas), para no entrar en la madera
  const inc = cfg.trasero.fondoInclinado ? planoFondo(cfg) : null;
  const zAtras = inc ? Math.min(zFondo - 5, inc.zFrente(yTapa) - 5) : zFondo - 5; // pegado al fondo del mueble
  // Entrada del cable largo: pasa por el hueco bajo los asientos, por detrás del fondo, y lo atraviesa a yEnt
  const zDetras = inc ? inc.zAtras(yEnt) + 8 : zb + 8;
  const zDentro = inc ? inc.zFrente(95) - 6 : zFondo - 6;
  const zTr = zFL + 2; // cara trasera del tablero
  const yHueco = L.yCamaSup + 70; // altura del medio del tablero: de ahí bajan los cables al hueco entre los estantes
  const yGap = L.E.yEstante + 15 + L.E.huecoCables / 2; // altura de los cables en el hueco entre el estante del eléctrico y el de la heladera
  // La heladera va pegada al frente y casi del ancho de la sección: los cables que suben (luces, lámpara, bomba) lo hacen por la franja que
  // queda entre su costado derecho y el divisor, cada uno por su pasacables en los dos estantes y en la tapa. k = 0 a 5
  const xFranja = E.xNevera + eq.nevera.x;
  const yBombaCable = bomba.y + bomba.sy / 2; // el cable de la bomba cruza los divisores por atrás, bajo el estante del anafe y bajo el fondo del fregadero
  const xSube = (k) => xFranja + 4 + k * 2.6;
  const zSube = (k) => E.zIn + 40 + k * 9;
  // Saca los puntos repetidos seguidos (si dos medidas coinciden, el cable no debe tener un tramo de largo cero)
  const sinRepetidos = (pts) => pts.filter((p, i) => i === 0 || p.some((v, k) => v !== pts[i - 1][k]));
  const xPan = panelSwitches.x;
  const xMando = Math.min(xPan + 100, inversor.x + inversor.sx - 20); // el mando baja sobre el inversor
  const xAc = inversor.x + inversor.sx - 25; // el cable de 230 V sube por la esquina de la derecha del inversor
  const yBat = b.y;
  // Cruces del divisor 1. Ranura de la batería: los tres cables del borne positivo (cada uno a su altura y su z) y el del termostato. Pasacables
  // entre los estantes: por ahí cruzan, cada uno por su carril, los cables de la caja de fusibles y del inversor que van al tablero y a la heladera
  const hr = E.huecosDivisor[0]; // ranura
  const hp = E.huecosDivisor[2]; // pasacables entre estantes
  const { yDc, yInv, zDc, zInv } = E.cruces; // pasacables bajo: cables del DC-DC y del inversor
  const yRanura = (k) => yTP + 9 + k * 14; // k = 0 a 2: tres cables del borne positivo
  const zRanura = (k) => zTP + k * 10;
  const xDivBahia = sec.K.x0 + 4; // pegado al divisor 1, del lado de la bahía
  const xDivE = sec.E.x1 - 4; // del lado de la sección eléctrica
  const yCarril = (k) => hp.y0 + 1.5 + k * 1.8; // carriles del pasacables, bajo el cajón de cubiertos (la bahía termina a 410 mm)
  const zCarril = (k) => E.zIn + hp.z0 + 7 + k * 10;
  const yAlto = dcdc.y + dcdc.sy + 12; // por encima del DC-DC
  const yMedio = 105; // por encima de los disyuntores y del fusible ANL
  const xCalef = ca.x + ca.sx - 8; // por donde el cable del termostato entra a la almohadilla
  // Cable que sube de un equipo de la bahía al carril k, cruza el pasacables y llega al hueco entre estantes de la sección eléctrica
  const haciaE = (k, [x, y, z]) => [
    [x, y, z],
    [x, yCarril(k), z],
    [x, yCarril(k), zCarril(k)],
    [xDivBahia, yCarril(k), zCarril(k)],
    [xDivE, yCarril(k), zCarril(k)],
    [xDivE, yGap + (k - 1.5) * 2, zCarril(k)],
  ];

  const cables = [
    {
      id: 'c_auto_anl',
      nombre: 'Positivo de la batería del auto al fusible ANL',
      tipo: 'dc',
      desde: 'bateriaAuto',
      hasta: 'anl',
      video: 'anl',
      corriente: 'dcdcEntrada',
      puntos: [
        [xTerm, bateriaAuto.y + ba.y + 2, zA + 10],
        [anlCaja.x + 30, bateriaAuto.y + ba.y + 2, zA + 10],
        [anlCaja.x + 30, anlCaja.y + anlCaja.sy, zA + 10],
      ],
      nota: 'Cable cortísimo: el ANL tiene que estar pegado al borne.',
    },
    {
      id: 'c_largo',
      nombre: 'Cable largo bajo los asientos hasta el DC-DC',
      tipo: 'dc',
      desde: 'anl',
      hasta: 'dcdc',
      video: 'cableado',
      corriente: 'dcdcEntrada',
      puntos: [
        [anlCaja.x, 220, zA + 10],
        [anlCaja.x - 20, 220, zA + 10],
        [anlCaja.x - 20, 30, zA + 10],
        [anlCaja.x - 20, 30, zUnder],
        [xEnt, 30, zUnder],
        [xEnt, 30, zDetras],
        [xEnt, yEnt, zDetras],
        [xEnt, yEnt, zDentro],
        [xEnt, 95, zDentro],
        [xEnt, 95, dcdc.z + dcdc.sz + 2],
      ],
      nota: 'Va por el piso bajo los asientos, cruza de lado a lado, entra al mueble por el hueco de 10 cm bajo la curva del mamparo (con pasacables en el fondo, a la altura del pasillo de 60 mm que queda entre la batería y el divisor 1) y llega derecho a la parte de atrás del DC-DC.',
    },
    {
      id: 'c_dcdc_cb1',
      nombre: 'DC-DC al disyuntor 1',
      tipo: 'dc',
      desde: 'dcdc',
      hasta: 'cortacircuitos1',
      video: 'dcdc',
      corriente: 'dcdc',
      puntos: [
        [dcdc.x + dcdc.sx - 20, dcdc.y + dcdc.sy + 1, zDc],
        [dcdc.x + dcdc.sx - 20, yDc, zDc],
        [c1.x + 18, yDc, zDc], // cruza el divisor por el pasacables bajo
        [c1.x + 18, yDc, c1.z + 20],
        [c1.x + 18, c1.y + c1.sy + 1, c1.z + 20],
      ],
      nota: 'Salida del DC-DC al disyuntor 1, que está en la bahía: cruza el divisor 1 por el pasacables bajo y corre por encima de los otros dos disyuntores. Usar el mismo calibre que la entrada.',
    },
    {
      id: 'c_cb1_bat',
      nombre: 'Disyuntor 1 a la batería',
      tipo: 'dc',
      desde: 'cortacircuitos1',
      hasta: 'bateria',
      video: 'dcdc',
      corriente: 'dcdc',
      sinFusible: true,
      puntos: [
        [c1.x + 62, c1.y + c1.sy + 1, c1.z + 50],
        [c1.x + 62, yRanura(0), c1.z + 50],
        [c1.x + 62, yRanura(0), zRanura(0)],
        [xTP, yRanura(0), zRanura(0)], // cruza el divisor por la ranura
        [xTP, yTP + 1, zRanura(0)],
      ],
      nota: 'Del disyuntor al borne positivo de la batería, por la ranura del divisor 1. El fusible de esta línea es el del tramo anterior.',
    },
    {
      id: 'c_bat_fusp',
      nombre: 'Batería al fusible principal',
      tipo: 'dc',
      desde: 'bateria',
      hasta: 'fusiblePrincipal',
      video: 'fusiblePrincipal',
      corriente: 'inversor',
      puntos: sinRepetidos([
        [xTP, yTP + 1, zRanura(1)],
        [xTP, yRanura(1), zRanura(1)],
        [fusiblePrincipal.x + fusiblePrincipal.sx / 2, yRanura(1), zRanura(1)], // cruza el divisor por la ranura
        [fusiblePrincipal.x + fusiblePrincipal.sx / 2, yRanura(1), fusiblePrincipal.z + 20],
        [fusiblePrincipal.x + fusiblePrincipal.sx / 2, fusiblePrincipal.y + fusiblePrincipal.sy + 1, fusiblePrincipal.z + 20],
      ]),
      nota: 'El cable cruza el divisor por la ranura y baja directo a la tapa del fusible ANL. Queda a unos 40 cm del borne: el cable tiene que ser del calibre de la tabla.',
    },
    {
      id: 'c_fusp_cb3',
      nombre: 'Fusible principal al disyuntor 3',
      tipo: 'dc',
      desde: 'fusiblePrincipal',
      hasta: 'cortacircuitos3',
      video: 'inversor',
      corriente: 'inversor',
      puntos: sinRepetidos([
        [fusiblePrincipal.x + fusiblePrincipal.sx / 2, fusiblePrincipal.y + fusiblePrincipal.sy + 1, fusiblePrincipal.z + 10],
        [fusiblePrincipal.x + fusiblePrincipal.sx / 2, yMedio, fusiblePrincipal.z + 10],
        [c3.x + 62, yMedio, fusiblePrincipal.z + 10],
        [c3.x + 62, yMedio, c3.z + 50],
        [c3.x + 62, c3.y + c3.sy + 1, c3.z + 50],
      ]),
      nota: 'Cable corto y grueso: sale del fusible ANL, pasa por encima de los otros disyuntores y baja a la entrada del disyuntor 3.',
    },
    {
      id: 'c_cb3_inv',
      nombre: 'Disyuntor 3 al inversor',
      tipo: 'dc',
      desde: 'cortacircuitos3',
      hasta: 'inversor',
      video: 'inversor',
      corriente: 'inversor',
      sinFusible: true,
      puntos: sinRepetidos([
        [c3.x + 18, c3.y + c3.sy + 1, zInv],
        [c3.x + 18, yInv, zInv],
        [inversor.x + inversor.sx - 1, yInv, zInv], // cruza el divisor por el pasacables bajo y pasa por encima del DC-DC
      ]),
      nota: 'Del disyuntor 3 al inversor: cruza el divisor 1 por el pasacables bajo, pasa por encima del DC-DC y llega a la cara de la derecha del inversor. Es el consumo más fuerte del sistema. El fusible de esta línea es el ANL del tramo anterior; el cable cruza el divisor dos veces (batería, ANL y disyuntor van del otro lado).',
    },
    {
      id: 'c_bat_cb2',
      nombre: 'Batería al disyuntor 2',
      tipo: 'dc',
      desde: 'bateria',
      hasta: 'cortacircuitos2',
      video: 'fusibles',
      corriente: 'carga12',
      puntos: sinRepetidos([
        [xTP, yTP + 1, zRanura(2)],
        [xTP, yRanura(2), zRanura(2)],
        [c2.x + 40, yRanura(2), zRanura(2)], // cruza el divisor por la ranura
        [c2.x + 40, yRanura(2), c2.z + 20],
        [c2.x + 40, c2.y + c2.sy + 1, c2.z + 20],
      ]),
      nota: 'Alimenta todo lo de 12 V que no pasa por el inversor. Cruza el divisor por la ranura y llega al segundo disyuntor por encima de los demás equipos.',
    },
    {
      id: 'c_cb2_caja',
      nombre: 'Disyuntor 2 a la caja de fusibles',
      tipo: 'dc',
      desde: 'cortacircuitos2',
      hasta: 'fusibles',
      video: 'fusibles',
      corriente: 'carga12',
      sinFusible: true,
      puntos: sinRepetidos([
        [c2.x + 18, c2.y + c2.sy + 1, c2.z + 50],
        [c2.x + 18, 100, c2.z + 50],
        [fusibles.x + fusibles.sx / 2, 100, c2.z + 50],
        [fusibles.x + fusibles.sx / 2, fusibles.y + fusibles.sy + 1, c2.z + 50],
      ]),
      nota: 'Del disyuntor a la entrada de la caja de fusibles (12 salidas, cada una con su negativo individual), que está al lado. El fusible de esta línea es el del tramo anterior.',
    },
    {
      id: 'c_caja_nevera',
      nombre: 'Caja de fusibles a la heladera',
      tipo: 'dc',
      desde: 'fusibles',
      hasta: 'nevera',
      video: 'nevera',
      corriente: 'nevera',
      puntos: [
        ...haciaE(0, [fusibles.x + fusibles.sx / 2 + 20, fusibles.y + fusibles.sy + 1, fusibles.z + 125]),
        [xFranja + 3, yGap + (0 - 1.5) * 2, zCarril(0)],
        [xFranja + 3, E.yNevera + 40, zCarril(0)],
        [xFranja, E.yNevera + 40, zCarril(0)],
      ],
      nota: 'Sube bajo el cajón de cubiertos hasta el pasacables del divisor 1, cruza al hueco entre estantes, corre hasta la franja que queda al costado de la heladera, sube por ella (pasacables en el estante de la heladera) y entra por su costado del compresor. Sin interruptor.',
    },
    {
      id: 'c_caja_panel',
      nombre: 'Caja de fusibles al panel de interruptores',
      tipo: 'dc',
      desde: 'fusibles',
      hasta: 'panelSwitches',
      video: 'panelSwitches',
      corriente: 'switches',
      puntos: [
        ...haciaE(1, [fusibles.x + 30, fusibles.y + fusibles.sy + 1, fusibles.z + 15]),
        [xPan + 30, yGap + (1 - 1.5) * 2, zCarril(1)],
        [xPan + 30, yGap + (1 - 1.5) * 2, zFL + 15],
        [xPan + 30, yHueco, zFL + 15],
        [xPan + 30, yHueco, zTr],
      ],
      nota: 'Un solo cable de entrada al panel: sube bajo el cajón de cubiertos, cruza por el pasacables del divisor 1, corre por el hueco entre estantes y sube por un pasacables del estante hasta el panel; de ahí salen los 5 interruptores.',
    },
    {
      id: 'c_panel_ledA',
      nombre: 'Panel a tira LED 1 (central izquierda)',
      tipo: 'dc',
      desde: 'panelSwitches',
      hasta: 'ledA',
      video: 'ledA',
      corriente: 'ledA',
      puntos: [
        [xPan + 10, yHueco, zTr],
        [xPan + 10, yGap + (-10.0), zTr],
        [xSube(0), yGap + (-10.0), zTr],
        [xSube(0), yGap + (-10.0), zSube(0)],
        [xSube(0), yCan, zSube(0)],
        [xSube(0), yCan, zFinA],
        [led.x1, yCan, zFinA],
        [led.x1, yTecho - 8, zFinA],
      ],
      nota: 'Interruptor 1 (luces centrales). Va por el hueco sobre el estante hasta el fondo del mueble, sube por atrás de los cajones, atraviesa la tapa por un pasacables y sigue por el techo hasta el extremo de la tira.',
    },
    {
      id: 'c_panel_ledB',
      nombre: 'Panel a tira LED 2 (central derecha)',
      tipo: 'dc',
      desde: 'panelSwitches',
      hasta: 'ledB',
      video: 'ledB',
      corriente: 'ledB',
      puntos: [
        [xPan + 24, yHueco, zTr],
        [xPan + 24, yGap + (-6.0), zTr],
        [xSube(1), yGap + (-6.0), zTr],
        [xSube(1), yGap + (-6.0), zSube(1)],
        [xSube(1), yCan, zSube(1)],
        [xSube(1), yCan, zFinA + 12],
        [led.x2, yCan, zFinA + 12],
        [led.x2, yTecho - 8, zFinA],
      ],
      nota: 'Interruptor 1, igual que la tira 1: los dos cables salen del mismo borne del interruptor. Comparte el recorrido y el pasacables de la tapa con los otros cables de luz.',
    },
    {
      id: 'c_panel_ledC',
      nombre: 'Panel a tira LED 3 (lateral izquierda)',
      tipo: 'dc',
      desde: 'panelSwitches',
      hasta: 'ledC',
      video: 'ledC',
      corriente: 'ledC',
      puntos: [
        [xPan + 38, yHueco, zTr],
        [xPan + 38, yGap + (-2.0), zTr],
        [xSube(2), yGap + (-2.0), zTr],
        [xSube(2), yGap + (-2.0), zSube(2)],
        [xSube(2), yCan, zSube(2)],
        [xSube(2), yCan, zFinA + 24],
        [led.x3, yCan, zFinA + 24],
        [led.x3, yTecho - 8, zFinA],
      ],
      nota: 'Interruptor 2 (luces laterales). Mismo recorrido que las otras tiras: sube por el fondo del mueble y llega por el extremo de la tira.',
    },
    {
      id: 'c_panel_ledD',
      nombre: 'Panel a tira LED 4 (lateral derecha)',
      tipo: 'dc',
      desde: 'panelSwitches',
      hasta: 'ledD',
      video: 'ledD',
      corriente: 'ledD',
      puntos: [
        [xPan + 52, yHueco, zTr],
        [xPan + 52, yGap + (2.0), zTr],
        [xSube(3), yGap + (2.0), zTr],
        [xSube(3), yGap + (2.0), zSube(3)],
        [xSube(3), yCan, zSube(3)],
        [xSube(3), yCan, zFinA + 36],
        [led.x4, yCan, zFinA + 36],
        [led.x4, yTecho - 8, zFinA],
      ],
      nota: 'Interruptor 2, igual que la tira 3. Cruza el techo de lado a lado por detrás de las tiras, antes de que empiecen, hasta el lado del mueble derecho.',
    },
    {
      id: 'c_panel_lampara',
      nombre: 'Panel a la lámpara flexible (pared izquierda)',
      tipo: 'dc',
      desde: 'panelSwitches',
      hasta: 'lampara',
      video: 'lampara',
      corriente: 'lampara',
      puntos: [
        [xPan + 66, yHueco, zTr],
        [xPan + 66, yGap + (4), zTr],
        [xSube(4), yGap + (4), zTr],
        [xSube(4), yGap + (4), zSube(4)],
        [xSube(4), yCan, zSube(4)],
        [xCeil, yCan, zSube(4)],
        [xCeil, yCan, zL + 22],
        [xViga + 2, yCan, zL + 22],
        [xViga + 2, yTopeL + 1, zL + 22],
      ],
      nota: 'Interruptor 3. Sube con los cables de las tiras, cruza el techo hacia la pared izquierda, sigue por el techo hasta la altura de la viga de 22 cm y baja pegado a ella hasta la lámpara. La viga no está aislada: el cable va dentro de una canaleta o funda corrugada, bien sujeto.',
    },
    {
      id: 'c_panel_bomba',
      nombre: 'Panel a la bomba de agua',
      tipo: 'dc',
      desde: 'panelSwitches',
      hasta: 'bomba',
      video: 'bomba',
      corriente: 'bomba',
      puntos: [
        [xPan + 80, yHueco, zTr],
        [xPan + 80, yGap + 10, zTr],
        [xSube(5), yGap + 10, zTr],
        [xSube(5), yGap + 10, zSube(5)],
        [xSube(5), yBombaCable, zSube(5)],
        [xSube(5), yBombaCable, zAtras],
        [bomba.x + bomba.sx / 2, yBombaCable, zAtras],
        [bomba.x + bomba.sx / 2, yBombaCable, bomba.z + bomba.sz + 1],
      ],
      nota: 'Va por el hueco entre estantes, sube por la franja al costado de la heladera y vuelve por atrás de los cajones, bajo el estante del anafe, cruzando los dos divisores con pasacables hasta la bomba. Es el tramo más largo de 12 V del mueble: pasa detrás de los cajones de cocina, así que va dentro de una funda o canaleta.',
    },
    {
      id: 'c_caja_calef',
      nombre: 'Caja de fusibles al termostato del calefactor',
      tipo: 'dc',
      desde: 'fusibles',
      hasta: 'termostato',
      video: 'fusibles',
      corriente: 'calef',
      puntos: sinRepetidos([
        [fusibles.x + fusibles.sx - 10, fusibles.y + fusibles.sy + 1, fusibles.z + 40],
        [fusibles.x + fusibles.sx - 10, hr.y0 + 6, fusibles.z + 40],
        [fusibles.x + fusibles.sx - 10, hr.y0 + 6, te.z + te.sz / 2],
        [te.x + te.sx / 2, hr.y0 + 6, te.z + te.sz / 2], // cruza el divisor por la ranura
        [te.x + te.sx / 2, te.y + te.sy + 1, te.z + te.sz / 2],
      ]),
      nota: 'Salida propia de la caja de fusibles con fusible de 5 A, por encima de los equipos. Cruza el divisor por la ranura y baja directo al termostato, que está pegado al divisor. Sin interruptor: el termostato decide cuándo se enciende.',
    },
    {
      id: 'c_termo_calef',
      nombre: 'Termostato a la almohadilla calefactora',
      tipo: 'dc',
      desde: 'termostato',
      hasta: 'calefactor',
      video: 'fusibles',
      corriente: 'calef',
      sinFusible: true,
      puntos: [
        [te.x + te.sx / 2, te.y - 1, te.z + te.sz / 2 + 10],
        [te.x + te.sx / 2, ca.y + ca.sy / 2, te.z + te.sz / 2 + 10],
        [xCalef, ca.y + ca.sy / 2, te.z + te.sz / 2 + 10],
      ],
      nota: 'Baja pegado al divisor y entra por el piso, entre el aislante y la batería, hasta la almohadilla. Lo protege el fusible de 5 A de la caja.',
    },
    {
      id: 'c_termo_sonda',
      nombre: 'Sonda del termostato a la batería',
      tipo: 'senal',
      desde: 'termostato',
      hasta: 'bateria',
      video: 'fusibles',
      corriente: 'senal',
      puntos: [
        [te.x - 1, te.y + te.sy / 2, te.z + 15],
        [xTP, te.y + te.sy / 2, te.z + 15],
      ],
      nota: 'La sonda se pega con cinta térmica a la cara derecha de la batería, a media altura y lejos de la almohadilla, para medir la temperatura de la batería y no la del calefactor.',
    },
    {
      id: 'c_panel_mando',
      nombre: 'Mando con pantalla al inversor (cable RJ45)',
      tipo: 'senal',
      sinCompra: true, // el cable RJ45 viene con el mando: no se compra cable de señal
      desde: 'panelSwitches',
      hasta: 'inversor',
      video: 'inversor',
      corriente: 'senal',
      puntos: sinRepetidos([
        [xMando, yHueco, zTr],
        [xMando, yGap + (2 - 1.5) * 2, zTr],
        [xMando, yGap + (2 - 1.5) * 2, inversor.z + 15],
        [xMando, inversor.y + inversor.sy - 1, inversor.z + 15],
      ]),
      nota: 'Cable RJ45 del mando con pantalla LCD (viene con el inversor; confirmar el largo). El mando va en el tablero, junto al panel de interruptores, y enciende, apaga y muestra el estado del inversor sin tocarlo. Baja por el hueco entre estantes y por un pasacables del estante de la sección eléctrica, y llega al inversor por arriba. El interruptor 5 del panel queda libre.',
    },
    {
      id: 'c_inv_ench1',
      nombre: 'Inversor al enchufe 1 (230 V)',
      tipo: 'ac',
      desde: 'inversor',
      hasta: 'enchufe1',
      video: 'enchufe1',
      corriente: 'ac',
      puntos: sinRepetidos([
        [xAc, inversor.y + inversor.sy + 1, inversor.z + 40],
        [xAc, yGap + (3 - 1.5) * 2, inversor.z + 40],
        [enchufe1.x + 25, yGap + (3 - 1.5) * 2, inversor.z + 40],
        [enchufe1.x + 25, yGap + (3 - 1.5) * 2, zFL + 15],
        [enchufe1.x + 25, enchufe1.y + 25, zFL + 15],
        [enchufe1.x + 25, enchufe1.y + 25, zTr],
      ]),
      nota: 'Cable de 3 hilos (fase, neutro y tierra): sube del inversor por un pasacables del estante de la sección eléctrica, corre por el hueco entre estantes y sube por otro pasacables del estante de la heladera hasta el enchufe. Lo protege el diferencial RCBO de 16 A y 30 mA (tipo A) a la salida del inversor; el valor de la tabla es el mínimo calculado.',
    },
    {
      id: 'c_ench1_ench2',
      nombre: 'Derivación del enchufe 1 al enchufe 2',
      tipo: 'ac',
      desde: 'enchufe1',
      hasta: 'enchufe2',
      video: 'enchufe2',
      corriente: 'ac',
      puntos: [
        [enchufe1.x + 50, enchufe1.y + 50, zTr],
        [enchufe1.x + 50, enchufe1.y + 50, zTr + 15], // entre la plancha y la heladera, que queda a 5 mm de la plancha
        [enchufe2.x + 40, enchufe2.y + 50, zTr + 15],
        [enchufe2.x + 40, enchufe2.y + 50, zTr],
      ],
      nota: 'Misma línea de 230 V.',
    },
  ];

  // --- Mangueras de agua ---
  const bl = W.bidones[0]; // bidón de agua limpia, atrás y cerca de la bomba
  const cuello = [bl.x + bl.sx - 30, bl.y + bl.sy, bl.z + bl.sz / 2]; // boca del bidón, del lado de la pared derecha
  const xBombaC = W.xBomba + W.bomba.sx / 2; // centro de la bomba
  const yMang = W.bomba.y + W.bomba.sy / 2; // las mangueras llegan a la bomba a media altura
  const zB = zb;
  const mangueras = [
    {
      id: 'm_bidon_bomba',
      nombre: 'Manguera del bidón de agua limpia a la bomba',
      tipo: 'agua',
      desde: 'bidon1',
      hasta: 'bomba',
      video: 'bomba',
      puntos: [
        [cuello[0], cuello[1], cuello[2]],
        [cuello[0], yMang, cuello[2]], // sube libre por el espacio sobre los bidones
        [xBombaC, yMang, cuello[2]],
        [xBombaC, yMang, W.bomba.z + W.bomba.sz + 1], // entra a la bomba por atrás
      ],
      nota: 'Manguera de grado alimenticio, con conexión rápida para soltarla antes de sacar el bidón. Sube libre por el espacio sobre los bidones y se alcanza por la puerta de servicio del frente.',
    },
    {
      id: 'm_bomba_canilla',
      nombre: 'Manguera de la bomba a la canilla',
      tipo: 'agua',
      desde: 'bomba',
      hasta: 'canilla',
      video: 'canilla',
      puntos: [
        [xBombaC - 25, yMang + 15, W.bomba.z + W.bomba.sz + 1], // sale de la bomba por atrás
        [xBombaC - 25, yMang + 15, W.zCanilla + 15],
        [W.xCanilla + 15, yMang + 15, W.zCanilla + 15],
        [W.xCanilla + 15, W.fregaderoY - 1, W.zCanilla + 15], // se conecta por debajo del fregadero a la canilla integrada
      ],
      nota: 'Va por debajo del fregadero, sobre los bidones, y se conecta por abajo a la canilla integrada del fregadero. Se alcanza por la puerta de servicio del frente.',
    },
  ];

  // --- Escenario: puerta lateral, vigas y asientos ---
  // La mampara entre los asientos ya no está: solo queda su curva, con 10 cm libres abajo para los cables.
  const pl = van.puertaLateral;
  const zPuerta0 = van.largo - pl.desdeMamparo - pl.largo; // la puerta corrediza derecha termina 90 mm antes del mamparo
  const escenario = [
    { clave: 'puertaLateral', nombre: 'Puerta lateral corrediza derecha', x: van.ancho - 8, y: 0, z: zPuerta0, sx: 8, sy: 1100, sz: pl.largo, color: '#80cbc4', opacidad: 0.22 },
    { clave: 'vigaIzq', nombre: 'Viga sin aislar (izquierda)', x: 0, y: 0, z: zPuerta0 - pl.vigas, sx: 22, sy: van.alto, sz: pl.vigas, color: '#a1887f', opacidad: 0.4 },
    { clave: 'vigasDer', nombre: 'Vigas sin aislar (derecha)', x: van.ancho - 22, y: 0, z: zPuerta0 - pl.vigas, sx: 22, sy: van.alto, sz: pl.vigas, color: '#a1887f', opacidad: 0.4 },
    { clave: 'pisoCabina', nombre: 'Piso de la cabina', x: 0, y: -12, z: zb + 8, sx: van.ancho, sy: 12, sz: 900, color: '#6d5a44' },
    // Asiento del acompañante (lado derecho)
    { clave: 'asientoAcompBase', nombre: 'Asiento del acompañante - base', x: 1070, y: 330, z: zb + 120, sx: 560, sy: 120, sz: 480, color: '#37474f', opacidad: 0.35 },
    { clave: 'asientoAcompRespaldo', nombre: 'Asiento del acompañante - respaldo', x: 1070, y: 450, z: zb + 20, sx: 560, sy: 620, sz: 130, color: '#37474f', opacidad: 0.35 },
    // Asiento del conductor (lado izquierdo)
    { clave: 'asientoCondBase', nombre: 'Asiento del conductor - base', x: 150, y: 330, z: zb + 120, sx: 560, sy: 120, sz: 480, color: '#37474f', opacidad: 0.35 },
    { clave: 'asientoCondRespaldo', nombre: 'Asiento del conductor - respaldo', x: 150, y: 450, z: zb + 20, sx: 560, sy: 620, sz: 130, color: '#37474f', opacidad: 0.35 },
  ];
  const decos = [
    { clave: 'pasacables', nombre: 'Pasacables en el fondo del mueble', x: xEnt - 20, y: yEnt - 15, z: inc ? inc.zFrente(yEnt) - 4 : zFondo - 4, sx: 40, sy: 30, sz: 18, color: '#212121' },
  ];
  // Detalles del techo que se ven junto con el eléctrico
  const decosElec = [
    // Cuello flexible y cabeza de la lámpara: apuntan hacia la cama
    { clave: 'cuelloLampara', nombre: 'Cuello flexible de la lámpara', x: xViga + lm.x / 2 - 4, y: yTopeL, z: zL - 4, sx: 8, sy: 140, sz: 8, color: '#424242' },
    { clave: 'cabezaLampara', nombre: 'Cabeza de la lámpara', x: xViga + lm.x / 2 - 4, y: yTopeL + 125, z: zL - 15, sx: 55, sy: 30, sz: 30, color: '#212121' },
    {
      clave: 'huecoExtractor', nombre: 'Hueco del extractor',
      x: ex.x - ex.hueco / 2,
      y: yTecho - 26,
      z: ex.z - ex.hueco / 2,
      sx: ex.hueco,
      sy: 1.2,
      sz: ex.hueco,
      color: '#37474f',
    },
  ];

  return { equipos, cables, mangueras, escenario, decos, decosElec };
}
