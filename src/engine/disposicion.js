// Disposición interna del mueble trasero. La usan el mueble (trasero.js) y el eléctrico 3D
// (electrico3d.js) para que los equipos y los cables salgan de las mismas medidas.
//
// Secciones de izquierda a derecha, vistas desde la puerta trasera hacia los asientos
// (x = 0 es la pared izquierda):
//   E  eléctrico (hoy 500 mm de fondo, como las otras; antes era una L de 570 mm): al piso la batería acostada, el inversor, el DC-DC y los
//      fusibles, bajo el plano de la cama; sobre la cama, el tablero con interruptores y enchufes
//      y la heladera de tapa arriba, con la tapa y el panel táctil asomando sobre la mesada
//   K  cocina (500 mm, angosta): dos cajones de cocina y, al piso, un guardado con puerta para el anafe portátil a cartucho y dos cartuchos
//   W  agua (500 mm): fregadero arriba, cajón bajo el fregadero y los bidones al piso (salen de costado, por una tapa abatible)
//
// La cama (superficie a 400 mm, 1800 mm de largo) termina contra el frente de la sección E. Al compartimento eléctrico se
// entra por una puerta en el costado izquierdo; lo que está sobre la cama queda a la vista.

import { planoFondo } from './fondoInclinado.js';

export function disposicionTrasero(cfg) {
  const { van, trasero: tr, equipos: eq, cama: ca } = cfg;
  const t = cfg.materiales.estructura.t;
  const tb = cfg.materiales.medio.t; // el fondo del mueble trasero es de la placa intermedia (12 mm)
  const td = tb; // paredes de los cajones: la misma placa

  const profL = tr.profundidadL ?? tr.profundidad;
  const zF = van.largo - tr.profundidad; // frente de la cocina y del agua
  const zFL = van.largo - profL; // frente de la sección eléctrica (la L)
  const zB = van.largo; // mamparo
  const zIn = zF + t; // primera cara interior, detrás del frente
  const zFondo = zB - tb; // cara interior del fondo
  const x1 = tr.ancho;
  const yBase = tr.zocalo; // cara inferior de la base
  const yPiso = yBase + t; // cara superior de la base
  const yTapa = tr.alto - t; // cara inferior de la tapa
  const d1 = tr.divisor1;
  const d2 = tr.divisor2;

  // Plano de la cama
  const yCamaSup = ca.plataforma;
  const yCamaInf = ca.plataforma - t;
  const yTopeBajo = yCamaInf - 35; // los frentes bajos terminan antes del listón de unión de la cama
  const yInicioAlto = yCamaSup + 20; // los frentes altos empiezan sobre ella

  const sec = {
    E: { x0: t, x1: d1 },
    K: { x0: d1 + t, x1: d2 },
    W: { x0: d2 + t, x1: x1 - t },
  };
  // Hueco de cada frente (los montantes son los bordes de la sección)
  const hueco = {
    E: { x0: sec.E.x0 + 15, x1: sec.E.x1 - 15 },
    K: { x0: sec.K.x0 + 15, x1: sec.K.x1 - 15 },
    W: { x0: sec.W.x0 + 15, x1: sec.W.x1 - 15 },
  };

  const bid = eq.bidon;
  const fri = eq.nevera;
  const bat = eq.bateria;
  const inv = eq.inversor;
  const dc = eq.dcdc;
  const fus = eq.fusibles;
  const anl = eq.anl;

  // --- Sección E: eléctrico ---
  // Todo al piso. Fila del frente (se alcanza por la puerta): fusibles, DC-DC e inversor.
  // Fila del fondo: la batería (con los bornes arriba) y el fusible principal a su lado.
  const zInE = zFL + t; // primera cara interior de la sección E
  const yE = yPiso + 3; // altura de lo que va apoyado en el piso
  const E = {
    zF: zFL,
    zIn: zInE,
    yPiso: yE,
    yEstante: yTopeBajo + 2, // estante que cierra el compartimento eléctrico y es el piso de los cajones
    // Tablero con interruptores y enchufes, sobre la cama
    yTablero: yCamaSup + 40,
    yTableroFin: 570, // arriba del tablero empieza el frente fijo de la heladera
  };
  // Heladera de tapa arriba, sobre el compartimento eléctrico: la parte de arriba (tapa y panel táctil) asoma `sobresale` mm sobre la
  // mesada por un corte de la tapa (sobre el eléctrico). Va 80 mm detrás del frente: ahí bajan los cables del tablero. Atrás queda un hueco de unos 130 mm para el aire y los cables.
  E.yNevera = tr.alto + (fri.sobresale ?? 0) - fri.y;
  E.yEstanteNevera = E.yNevera - t; // estante que la sostiene
  E.zNevera = zInE + 80;
  E.xNevera = t + (d1 - t - fri.x) / 2;
  // Inversor y DC-DC contra el borde derecho; los fusibles a su izquierda.
  // Si la sección es profunda el inversor va de largo sobre z (como los demás equipos). Si es angosta, el inversor,
  // el paso del cable largo y la batería no entran uno detrás de otro: el inversor va atravesado, con el largo sobre x.
  const fondoE = zFondo - zInE;
  E.inversorAtravesado = 15 + inv.z + 70 + bat.z + 60 > fondoE;
  const ivSx = E.inversorAtravesado ? inv.z : inv.x;
  const ivSz = E.inversorAtravesado ? inv.x : inv.z;
  E.inversor = { x: sec.E.x1 - 15 - ivSx, y: yE, z: zInE + 15, sx: ivSx, sy: inv.y, sz: ivSz };
  E.dcdc = { x: E.inversor.x - 10 - dc.x, y: yE, z: zInE + 15, sx: dc.x, sy: dc.y, sz: dc.z };
  E.fusibles = { x: E.dcdc.x - 10 - fus.z, y: yE, z: zInE + 15, sx: fus.z, sy: fus.y, sz: fus.x };
  // Batería contra el fondo, con 70 mm de pasada para los cables. Apoya sobre la almohadilla calefactora y esta
  // sobre una plancha aislante: así el frío del piso no le llega y el calor no se pierde hacia abajo.
  const aisl = eq.aislante;
  const cal = eq.calefactor;
  const xBat = sec.E.x0 + 15;
  const yBat = yE + aisl.y + cal.y;
  // Con el fondo inclinado, a la altura de la batería el fondo queda más atrás que el vertical (abajo se gana mucho fondo): la
  // batería deja sus 70 mm de pasada contra el fondo inclinado medido en su cara de arriba. Con el fondo plano, contra el plano
  const zFondoBat = tr.fondoInclinado ? Math.max(zFondo, planoFondo(cfg).zFrente(yBat + bat.y)) : zFondo;
  const zBat = zFondoBat - 70 - bat.z;
  E.bateria = { x: xBat, y: yBat, z: zBat, sx: bat.x, sy: bat.y, sz: bat.z };
  E.yTopeBateria = yBat + bat.y;
  // La plancha aislante es más grande que la batería (sobresale en el frente y los costados)
  E.aislante = {
    x: xBat - (aisl.x - bat.x) / 2,
    y: yE,
    z: zBat - (aisl.z - bat.z) + (aisl.z - bat.z) / 2,
    sx: aisl.x,
    sy: aisl.y,
    sz: aisl.z,
  };
  E.calefactor = { x: xBat + (bat.x - cal.x) / 2, y: yE + aisl.y, z: zBat + (bat.z - cal.z) / 2, sx: cal.x, sy: cal.y, sz: cal.z };
  // Tres disyuntores de 150 A de rearme manual, al piso con la palanca hacia arriba, entre la fila del frente y la
  // batería: el primero en la línea del DC-DC a la batería, el segundo en la que va a la caja de fusibles y el tercero
  // en la del inversor (después de su fusible ANL).
  const cb = eq.cortacircuitos;
  const zFinFila = Math.max(E.fusibles.z + E.fusibles.sz, E.dcdc.z + E.dcdc.sz, E.inversor.z + E.inversor.sz);
  const zCb = zFinFila + 20;
  E.cb1 = { x: xBat + 10, y: yE, z: zCb, sx: cb.x, sy: cb.y, sz: cb.z };
  E.cb2 = { x: E.cb1.x + cb.x + 10, y: yE, z: zCb, sx: cb.x, sy: cb.y, sz: cb.z };
  // El termostato va en el piso, delante de la batería y del aislante, a la derecha de los disyuntores;
  // la sonda se apoya en la cara de la batería que mira al frente, lejos de la almohadilla
  const ter = eq.termostato;
  E.termostato = { x: E.cb2.x + cb.x + 25, y: yE, z: E.aislante.z - 12 - ter.z, sx: ter.x, sy: ter.y, sz: ter.z };
  // El tercer disyuntor queda a la derecha del termostato, en la misma fila, debajo del fusible ANL del inversor
  E.cb3 = { x: E.termostato.x + ter.x + 10, y: yE, z: zCb, sx: cb.x, sy: cb.y, sz: cb.z };
  // El fusible principal va a la derecha de la batería, pegado al borne positivo
  E.anl = { x: E.bateria.x + bat.x + 12, y: yE, z: E.bateria.z + 20, sx: anl.x, sy: anl.y, sz: anl.z };
  // Borne positivo en el extremo derecho de la batería, en la cara de arriba
  E.borne = { x: E.bateria.x + bat.x - 55, y: E.yTopeBateria, z: E.bateria.z + 40 };
  // Los equipos se alcanzan por la puerta del costado izquierdo, no por abajo de la cama: el estante que cierra el compartimento
  // sube lo que haga falta para dejar lugar a los cables de los bornes (55 mm como mínimo)
  E.yEstante = Math.max(E.yEstante, Math.ceil((E.yTopeBateria + 60) / 5) * 5);
  E.huecoCables = E.yEstanteNevera - (E.yEstante + t); // hueco entre los dos estantes: por ahí corren los cables del tablero
  // Puerta del costado izquierdo (se ve al abrir la puerta lateral de la van): deja a la vista la batería y los equipos
  E.puertaLateral = { y0: yPiso + 5, y1: E.yEstante - 5, z0: zInE + 20, z1: zFondo - 20 };

  // --- Sección K: cocina ---
  const ana = eq.anafe;
  const cart = eq.cartucho;
  const K = {};
  // Al piso hay un guardado detrás de una puerta con la bisagra a la derecha: el anafe portátil de canto y dos cartuchos parados.
  // La puerta arranca después del borde de la cama: al abrirse, el borde libre gira hacia la derecha y nunca pasa bajo la cama.
  const xBordeCama = ca.x0 + ca.ancho;
  K.yAsiento = yBase; // base del guardado
  K.yEstante = K.yAsiento + 405; // estante sobre el guardado: deja 390 mm útiles para el anafe de canto
  K.puerta = { x0: Math.max(hueco.K.x0, xBordeCama + 4), x1: hueco.K.x1 };
  K.anchoCajon = hueco.K.x1 - hueco.K.x0 - 26;
  K.xCajon = hueco.K.x0 + 13;
  K.xCentro = (sec.K.x0 + sec.K.x1) / 2;
  // El anafe entra de canto, pegado a la izquierda de la puerta, y los dos cartuchos quedan parados a su lado, uno detrás del otro
  const xAna = K.puerta.x0 + 6;
  const xCart = xAna + ana.x + 10;
  K.guardado = {
    anafe: { x: xAna, y: yPiso, z: zIn },
    cartuchos: [
      { x: xCart, y: yPiso, z: zIn + 10 },
      { x: xCart, y: yPiso, z: zIn + 10 + cart.z + 10 },
    ],
    fondo: zFondo - zIn, // lo que mide el guardado en profundidad
  };
  // Dos cajones de cocina entre el estante del guardado y el travesaño de arriba (80 mm bajo la tapa)
  const yCajIni = K.yEstante + t + 12;
  K.yCajIni = yCajIni;
  const yCajFin = yTapa - 80;
  const altoCaj = (yCajFin - yCajIni - 15) / 2;
  K.cajones = [
    { nombre: 'Cajón de cocina 1', y0: yCajIni, y1: yCajIni + altoCaj },
    { nombre: 'Cajón de cocina 2', y0: yCajIni + altoCaj + 15, y1: yCajFin },
  ];
  K.fondoCajonCocina = 340; // cortos: los cajones no llegan al fondo

  // --- Sección W: agua ---
  // Los bidones no van en cajón (con unos 40 kg se manejaban mal): apoyan sobre un piso deslizante de 12 mm y salen de costado, por una
  // tapa abatible en el costado derecho que queda frente a la puerta corrediza de la van (solo se abre con esa puerta abierta). Van girados
  // (el largo a lo ancho del mueble) y uno detrás del otro; la canilla y la boca miran a la tapa. El de agua limpia va atrás, cerca de la
  // bomba; el de aguas grises, adelante. Por delante queda una puerta común, para llegar a las mangueras y a la canilla del bidón.
  const W = {
    anchoCajon: hueco.W.x1 - hueco.W.x0 - 26, // el cajón que queda bajo el fregadero
    xCajon: hueco.W.x0 + 13,
  };
  const canBid = bid.canilla ?? 0;
  const sepBid = 5;
  W.yPisoBidones = yPiso + tb; // cara de arriba del piso deslizante, donde apoyan los bidones
  const zBid0 = zIn + 2; // 2 mm de luz contra la puerta de adelante
  const xBid = x1 - t - 10 - canBid - bid.x; // la canilla queda a 10 mm de la tapa abatible
  W.bidones = [
    { nombre: 'limpia', x: xBid, y: W.yPisoBidones, z: zBid0 + bid.z + sepBid, sx: bid.x, sy: bid.y, sz: bid.z },
    { nombre: 'grises', x: xBid, y: W.yPisoBidones, z: zBid0, sx: bid.x, sy: bid.y, sz: bid.z },
  ];
  W.yEstante = W.yPisoBidones + bid.y + 12; // estante sobre los bidones
  // Calado del costado derecho: el borde de abajo es la cara de arriba del piso (los bidones salen sin escalón) y el de arriba deja 8 mm
  // sobre el bidón. A lo largo, desde la cara interior del frente hasta 5 mm detrás del bidón de atrás
  W.tapa = {
    y0: W.yPisoBidones,
    y1: W.yPisoBidones + bid.y + 8,
    z0: zIn,
    z1: zBid0 + 2 * bid.z + sepBid + 5,
  };
  // La abertura de la puerta corrediza de la van termina antes del mamparo: lo que sobra de calado detrás de ahí no pasa
  W.zPuertaFin = van.largo - (van.puertaLateral ? van.puertaLateral.desdeMamparo : 0);
  W.yCajonFregadero = 510;
  W.altoCajonFregadero = 120;
  W.fondoCajonFregadero = 260;
  // El fregadero y la canilla se acomodan desde el borde izquierdo de la sección de agua
  W.xFregadero = sec.W.x0 + 25;
  W.xCanilla = W.xFregadero + eq.fregadero.x + 30;
  W.xBomba = sec.W.x0 + 250;
  W.bomba = { x: W.xBomba, y: W.yEstante + t + 2, z: zF + 345, sx: 164, sy: 80, sz: 90 }; // sobre el estante, atrás del cajón bajo el fregadero

  return { t, tb, td, zF, zFL, zB, zIn, zFondo, x1, yBase, yPiso, yTapa, d1, d2, yCamaSup, yCamaInf, yTopeBajo, yInicioAlto, sec, hueco, E, K, W };
}
