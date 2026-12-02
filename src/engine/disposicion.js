// Disposición interna del mueble trasero. La usan el mueble (trasero.js) y el eléctrico 3D
// (electrico3d.js) para que los equipos y los cables salgan de las mismas medidas.
//
// Secciones de izquierda a derecha, vistas desde la puerta trasera hacia los asientos
// (x = 0 es la pared izquierda):
//   E  eléctrico (hoy 500 mm de fondo, como las otras; antes era una L de 570 mm): al piso la batería acostada, el inversor, el DC-DC y los
//      fusibles, bajo el plano de la cama; sobre la cama, el tablero con interruptores y enchufes
//      y la heladera de tapa arriba, con la tapa y el panel táctil asomando sobre la mesada
//   K  cocina (500 mm, angosta): el anafe portátil a cartucho fijo en un nido abierto al pasillo, bajo la tapa de secado (una plancha que se abre
//      hacia arriba, con bisagra atrás), y debajo un cajón de cubiertos
//   W  agua (500 mm): fregadero arriba, una puerta de servicio bajo el fregadero (bomba y tubos) y los bidones al piso (salen de costado, por una tapa abatible)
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

  // --- Sección E: la batería con el inversor y el DC-DC, y la bahía de los disyuntores bajo el cajón de cubiertos ---
  // La batería va con el inversor y el DC-DC en la sección de la izquierda (se ven por la puerta del costado izquierdo). Sus bornes salen por
  // la cara angosta de la derecha, los dos juntos, y sus cables pasan por una ranura del divisor 1 a la bahía: el hueco que queda bajo el
  // cajón de cubiertos. En la bahía van lo que se toca en el día a día y si pasa algo: los tres disyuntores, la caja de fusibles y el fusible
  // ANL, con una puerta de frente (TRA-18) que solo abre con la cama recogida. Los cables del inversor y del DC-DC a los disyuntores cruzan
  // el divisor por un pasacables bajo, y los que suben a la heladera, al tablero, al techo y a la bomba salen por otro, entre los dos
  // estantes de la sección eléctrica.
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
  // mesada por un corte de la tapa (sobre el eléctrico). Con el mueble de unos 40 cm de fondo va pegada al frente (5 mm de aire): los
  // cables del tablero suben por la franja que queda entre su costado derecho y el divisor.
  E.yNevera = tr.alto + (fri.sobresale ?? 0) - fri.y;
  E.yEstanteNevera = E.yNevera - t; // estante que la sostiene
  E.zNevera = zInE + 5;
  E.xNevera = t + (d1 - t - fri.x) / 2;
  const pfE = tr.fondoInclinado ? planoFondo(cfg) : null;
  const zFondoA = (yTop) => (pfE ? pfE.zFrente(yTop) : zFondo); // cara de adelante del fondo a la altura yTop
  // Batería contra el fondo (20 mm de aire, medidos a la altura de su cara de arriba) y a 60 mm del divisor, que es lo que piden los cables
  // de los bornes laterales. Apoya sobre la almohadilla calefactora y esta sobre una plancha aislante: así el frío del piso no le llega y el
  // calor no se pierde hacia abajo.
  const aisl = eq.aislante;
  const cal = eq.calefactor;
  E.aireBornes = 60;
  const xBat = sec.E.x1 - E.aireBornes - bat.x;
  const yBat = yE + aisl.y + cal.y;
  const zBat = zFondoA(yBat + bat.y) - 20 - bat.z;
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
  // Bornes en la cara de la derecha, arriba: positivo adelante y negativo atrás, a 60 mm uno del otro
  E.borne = { x: xBat + bat.x, y: yBat + bat.y - 80, z: zBat + 70 };
  E.borneNegativo = { x: xBat + bat.x, y: yBat + bat.y - 80, z: zBat + 130 };
  // Termostato: pegado a la cara del divisor que mira a la batería, justo bajo la ranura, así su cable de 12 V entra directo desde la bahía
  const ter = eq.termostato;
  E.termostato = { x: sec.E.x1 - ter.z, y: E.borne.y - 45 - ter.y, z: zBat + 20, sx: ter.z, sy: ter.y, sz: ter.x };

  // --- Inversor y DC-DC: adelante en la sección de la batería, el DC-DC contra el divisor (sus cables van a la bahía y el cable largo llega
  // por el fondo, por el pasillo de 60 mm que queda entre la batería y el divisor) y el inversor a su izquierda, bajo el tablero ---
  const zFr = zInE + 15; // fila de adelante
  E.dcdc = { x: sec.E.x1 - 15 - dc.x, y: yE, z: zFr, sx: dc.x, sy: dc.y, sz: dc.z };
  E.inversor = { x: E.dcdc.x - 12 - inv.x, y: yE, z: zFr, sx: inv.x, sy: inv.y, sz: inv.z };
  // Alturas y z por donde cruzan al divisor los cables del DC-DC al disyuntor 1 y del disyuntor 3 al inversor (el segundo pasa por encima del DC-DC)
  E.cruces = { yDc: E.dcdc.y + dc.y + 14, yInv: E.dcdc.y + dc.y + 34, zDc: zFr + 30, zInv: zFr + 55 };

  // --- Bahía (bajo el cajón de cubiertos, entre los divisores 1 y 2) ---
  // La puerta de frente de la bahía abre hacia afuera con la bisagra a la derecha: su borde libre no puede pasar la cama recogida, que termina
  // con su portal (cama.x0 + ancho + espesor). Lo que queda a la izquierda es una plancha fija angosta.
  const camaX1 = (cfg.cama ? cfg.cama.x0 + cfg.cama.ancho : 0) + t;
  const xV0 = Math.max(hueco.K.x0, camaX1);
  E.puertaBahia = hueco.K.x1 - xV0 >= 150 ? { x0: xV0, x1: hueco.K.x1 } : null;
  const xW0 = (E.puertaBahia ? E.puertaBahia.x0 : hueco.K.x0) + 7; // 7 mm de aire contra el borde de la puerta
  // Caja de fusibles adelante, contra la izquierda de la puerta, y el fusible ANL detrás de ella
  E.fusibles = { x: xW0, y: yE, z: zFr, sx: fus.z, sy: fus.y, sz: fus.x };
  E.anl = { x: xW0, y: yE, z: E.fusibles.z + fus.x + 15, sx: anl.x, sy: anl.y, sz: anl.z };
  // Tres disyuntores de 150 A de rearme manual, al piso con la palanca hacia arriba, en una columna al lado de la caja de fusibles: el del
  // inversor adelante (es el que más se toca), el de la caja de fusibles en el medio y el del DC-DC atrás
  const cb = eq.cortacircuitos;
  const sepCb = 10;
  const xCb = xW0 + fus.z + 12;
  E.cb3 = { x: xCb, y: yE, z: zFr, sx: cb.x, sy: cb.y, sz: cb.z };
  E.cb2 = { x: xCb, y: yE, z: E.cb3.z + cb.z + sepCb, sx: cb.x, sy: cb.y, sz: cb.z };
  E.cb1 = { x: xCb, y: yE, z: E.cb2.z + cb.z + sepCb, sx: cb.x, sy: cb.y, sz: cb.z };
  // Tablero sobre la cama, en el frente de la sección E, del lado del divisor: así los cables que bajan a la bahía y suben por la franja
  // de la heladera hacen poco recorrido
  const enc = eq.enchufe;
  const pan = eq.panelSwitches;
  E.xEnchufe2 = sec.E.x1 - 25 - enc.x;
  E.xEnchufe1 = E.xEnchufe2 - 8 - enc.x;
  E.xPanel = E.xEnchufe1 - 17 - pan.x;
  // Los equipos se alcanzan por la puerta del costado izquierdo, no por abajo de la cama: el estante que cierra el compartimento sube lo
  // que haga falta para dejar aire sobre la batería (60 mm como mínimo)
  E.yEstante = Math.max(E.yEstante, Math.ceil((E.yTopeBateria + 60) / 5) * 5);
  E.huecoCables = E.yEstanteNevera - (E.yEstante + t); // hueco entre los dos estantes: por ahí corren los cables del tablero
  // Puerta del costado izquierdo (se ve al abrir la puerta lateral de la van): deja a la vista la batería
  E.puertaLateral = { y0: yPiso + 5, y1: E.yEstante - 5, z0: zInE + 20, z1: Math.floor(tr.fondoInclinado ? Math.min(zFondo, planoFondo(cfg).zFrente(E.yEstante - 5)) : zFondo) - 20 };
  // Huecos del divisor 1 entre la sección de la batería y la bahía. Medidas: y desde el piso de la van, z desde el frente interior
  // (la pieza empieza en yPiso y en zInE). 1) ranura de la batería: por ahí pasan sus cables y el del termostato; 2) pasacables bajo, adelante:
  // por ahí cruzan los cables gruesos del DC-DC y del inversor a los disyuntores; 3) pasacables entre los dos estantes: por ahí cruzan al
  // tablero y a la heladera los cables de la caja de fusibles y el del mando del inversor
  E.huecosDivisor = [
    { nombre: 'Ranura de los cables de la batería', y0: E.borne.y - 45, y1: E.borne.y + 50, z0: E.borne.z - zInE - 40, z1: E.borneNegativo.z - zInE + 40, r: 10 },
    { nombre: 'Pasacables de los cables del DC-DC y del inversor', y0: E.cruces.yDc - 15, y1: E.cruces.yInv + 15, z0: E.cruces.zDc - 15 - zInE, z1: E.cruces.zInv + 15 - zInE, r: 10 },
    { nombre: 'Pasacables entre los estantes', y0: E.yEstante + t + 3, y1: E.yEstante + t + 33, z0: 20, z1: 90, r: 10 },
  ];
  E.bajoK = { x0: sec.K.x0, x1: sec.K.x1, y0: yPiso, y1: null }; // el techo de la bahía es el cajón de cubiertos: y1 se completa en la sección K

  // --- Sección K: cocina ---
  // Sin guardado ni puerta: el anafe va fijo (enganchado) en un nido abierto al pasillo, un poco por debajo del tope del mueble, acostado sobre
  // un estante. Lo cubre la tapa de secado: una plancha que sale de la tapa (TRA-13) y se abre hacia arriba, de modo que cerrada es mesada
  // para secar los platos y abiertas dejan cocinar. El frente del nido queda a la vista (sin tapa ni puerta), así que el anafe se ve por
  // debajo de la tapa de secado. Debajo del nido queda un cajón de cubiertos y, más abajo, una plancha fija que cierra el frente del compartimento eléctrico, que sigue por ahí.
  const ana = eq.anafe;
  const cart = eq.cartucho;
  const incK = tr.fondoInclinado ? planoFondo(cfg) : null;
  const zFinK = (yTop) => (incK ? Math.floor(incK.zFrente(yTop)) : zFondo); // hasta dónde llega una pieza horizontal cuya cara de arriba está a yTop
  const K = {};
  K.xCentro = (sec.K.x0 + sec.K.x1) / 2;
  K.anchoCajon = hueco.K.x1 - hueco.K.x0 - 26;
  K.xCajon = hueco.K.x0 + 13;
  // Estante del anafe: la cara de arriba queda a la altura que deja 75 mm de aire entre el anafe acostado y la tapa (con la tapa a 744 mm,
  // a 589 mm del piso de la van)
  K.yEstante = yTapa - 75 - ana.x - t; // como los demás estantes, la altura de la placa de 15 mm: la de 12 mm sube su cara de abajo
  K.yAnafe = K.yEstante + t;
  K.yTopeAnafe = K.yAnafe + ana.x; // el anafe acostado: su grosor pasa a ser el alto
  K.aireSobreAnafe = yTapa - K.yTopeAnafe;
  // El anafe acostado se apoya contra el fondo, medido a la altura de su cara de arriba (ahí el fondo inclinado deja menos lugar), con 3 mm de aire
  K.fondoNido = zFinK(K.yTopeAnafe) - zIn; // profundidad útil del nido a esa altura
  K.anafe = { x: K.xCentro - ana.y / 2, y: K.yAnafe, z: zFinK(K.yTopeAnafe) - ana.z - 3, sx: ana.y, sy: ana.x, sz: ana.z };
  // Cajón de cubiertos bajo el nido y travesaño (el frente de 25 mm entre el cajón y el estante: frena el anafe y tapa el canto del estante)
  K.ySilla = K.yAnafe - 25;
  // arriba de la plancha fija que cierra el volumen de abajo: ahí empieza el frente del cajón. Mide hasta 185 mm de alto (entran los cartuchos
  // parados), pero se acorta para quedar 10 mm sobre la plataforma de la cama: abierto, el cajón pasa por encima de ella
  K.yPlancha = Math.max(K.ySilla - 185, (cfg.cama?.plataforma ?? 0) + 10);
  K.cajon = { nombre: 'Cajón de cubiertos', y0: K.yPlancha, y1: K.ySilla };
  E.bajoK.y1 = K.cajon.y0;
  K.fondoCajonCocina = 340; // corto: no llega al fondo
  // Los dos cartuchos viajan dentro del cajón de cubiertos (se conectan al anafe al cocinar): parados contra la trasera del cajón
  const yPisoCaj = K.cajon.y0 + 5 + tb; // cara de arriba del piso del cajón
  const zTrasCaj = zIn + tb + K.fondoCajonCocina - tb; // cara de adelante de la trasera del cajón
  K.cartuchos = [0, 1].map((i) => ({ x: K.xCajon + tb + 8 + i * (cart.x + 10), y: yPisoCaj, z: zTrasCaj - 6 - cart.z }));
  // Tapa de secado: una muesca de la tapa, abierta al frente, entre los montantes. De ahí sale una sola plancha, con bisagra atrás (sobre la cara
  // de arriba), que sube hasta quedar parada contra la tabla de respaldo. Cerrada queda a ras de la tapa; 2 mm de luz a los lados y atrás
  const luzTapa = 2;
  const zFinMuesca = zFinK(yTapa) - luzTapa; // la muesca llega hasta 2 mm antes del fondo
  K.muesca = { x0: hueco.K.x0, x1: hueco.K.x1, z0: zFL, z1: zFinMuesca };
  K.tapaSecado = {
    nombre: 'Tapa de secado (bisagra atrás)',
    x: K.muesca.x0 + luzTapa,
    sx: K.muesca.x1 - K.muesca.x0 - 2 * luzTapa,
    z: zFL,
    sz: zFinMuesca - luzTapa - zFL,
  };
  K.alturaTapaAbierta = tr.alto + K.tapaSecado.sz; // parada a 90°, el borde de adelante llega a esta altura desde el piso
  K.techoCentro = van.altoCentro ?? van.alto; // el techo en el centro: más alto que la pared, el arco sube hacia el medio
  // Listones que sostienen los dos bordes de la tapa de secado, debajo de la tapa: 15 mm van contra la tapa y 15 sobresalen hacia la muesca
  K.listones = [
    { nombre: 'Listón de apoyo de la tapa de secado (izquierdo)', x: sec.K.x0, sx: 30 },
    { nombre: 'Listón de apoyo de la tapa de secado (derecho)', x: sec.K.x1 - 30, sx: 30 },
  ].map((l) => ({ ...l, y: yTapa - t, sy: t, z: zIn, sz: zFinMuesca - zIn }));

  // --- Sección W: agua ---
  // Los bidones no van en cajón (con unos 40 kg se manejaban mal): apoyan sobre un piso deslizante de 12 mm y salen de costado, por una
  // tapa abatible en el costado derecho que queda frente a la puerta corrediza de la van (solo se abre con esa puerta abierta). Van girados
  // (el largo a lo ancho del mueble) y uno detrás del otro; la canilla y la boca miran a la tapa. El de agua limpia va atrás, cerca de la
  // bomba; el de aguas grises, adelante. Por delante queda una puerta común, para llegar a las mangueras y a la canilla del bidón.
  const W = {};
  const canBid = bid.canilla ?? 0;
  const sepBid = 5;
  W.yPisoBidones = yPiso + tb; // cara de arriba del piso deslizante, donde apoyan los bidones
  const zBid0 = zIn + 2; // 2 mm de luz contra la puerta de adelante
  const xBid = x1 - t - 10 - canBid - bid.x; // la canilla queda a 10 mm de la tapa abatible
  W.bidones = [
    { nombre: 'limpia', x: xBid, y: W.yPisoBidones, z: zBid0 + bid.z + sepBid, sx: bid.x, sy: bid.y, sz: bid.z },
    { nombre: 'grises', x: xBid, y: W.yPisoBidones, z: zBid0, sx: bid.x, sy: bid.y, sz: bid.z },
  ];
  W.yTopeBidones = W.yPisoBidones + bid.y; // cara de arriba de los bidones: arriba no hay estante, queda todo abierto hasta la tapa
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
  // Sobre los bidones no hay estante ni puerta propia: el frente del agua es una plancha fija desde la base hasta 3 mm sobre los bidones, y de ahí
  // hasta 40 mm bajo la tapa una puerta de servicio, para llegar a las mangueras, a la bomba y a los tubos de PVC
  W.yPuertaFregadero = W.yTopeBidones + 3; // el borde de abajo de la puerta: apenas sobre los bidones
  W.yPuertaFregaderoFin = yTapa - 40; // deja un travesaño de 40 mm bajo la tapa
  // El fregadero se arrima a la pared derecha (3 mm): la bomba va debajo de él, contra esa misma pared
  W.xFregadero = sec.W.x1 - 3 - eq.fregadero.x;
  W.fregaderoY = tr.alto + 3 - eq.fregadero.y; // fondo de la cubeta: la profundidad se cuenta desde el borde, que asoma 3 mm sobre la tapa
  // El fregadero trae la canilla integrada: va sobre su borde, atrás a la derecha, y no ocupa lugar aparte en la tapa. Mide 30 x 30 mm de planta.
  W.xCanilla = W.xFregadero + eq.fregadero.x - 70;
  W.zCanilla = zF + 20 + eq.fregadero.z - 50; // el fregadero empieza a z = zF + 20
  // La bomba va bajo el fregadero, sin estante: colgada del costado derecho, de canto contra esa pared (se fija con sus patas). Sus 90 mm
  // de ancho quedan en vertical y los 80 de alto salen de la pared; 164 de largo. Se coloca sobre el calado de la tapa abatible (que llega 8 mm
  // sobre los bidones) y bajo el fondo de la cubeta: no se ve y queda al lado de la boca del bidón de agua limpia
  W.xBomba = sec.W.x1 - 3 - 80;
  W.bomba = { x: W.xBomba, y: W.tapa.y1 + 10, z: zF + 100, sx: 80, sy: 90, sz: 164 };

  return { t, tb, td, zF, zFL, zB, zIn, zFondo, x1, yBase, yPiso, yTapa, d1, d2, yCamaSup, yCamaInf, yTopeBajo, yInicioAlto, sec, hueco, E, K, W };
}
