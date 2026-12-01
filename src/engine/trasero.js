// Mueble cruzado detrás de los asientos, de pared a pared, con frentes planos y puertas a ras.
// Origen: x = 0 es la pared izquierda, el fondo apoya contra el mamparo (z = largo).
// Las secciones (ver disposicion.js), de izquierda a derecha: E eléctrico (la L, más profunda, con la
// heladera arriba), K cocina (angosta, con el guardado del anafe portátil detrás de una puerta) y W agua.
// Los equipos eléctricos se alcanzan por una puerta en el costado izquierdo (la que se ve al abrir la puerta lateral
// de la van), no por debajo de la cama: el frente de la sección eléctrica queda cerrado, contra la tapa de la cama.
import { cajon } from './cajon.js';
import { frenteZ } from './frentes.js';
import { disposicionTrasero } from './disposicion.js';
import { planoFondo } from './fondoInclinado.js';

export function trasero(ctx, G) {
  const { cfg, t, tm } = ctx;
  const tb = tm; // fondo y paredes de los cajones: la placa intermedia (12 mm)
  const { trasero: tr, equipos: eq } = cfg;
  const L = disposicionTrasero(cfg);
  const { zF, zFL, zB, zIn, zFondo, x1, yBase, yPiso, yTapa, d1, d2, sec, hueco, E, K, W } = L;
  const prof = tr.profundidad;
  const profL = zB - zFL;
  const largoInt = prof - t - tb; // profundidad interior de la cocina y el agua
  const largoIntE = profL - t - tb; // profundidad interior de la sección eléctrica

  ctx.layout.trasero = L;

  // Variante opcional: fondo inclinado (ver fondoInclinado.js). Con ella apagada todo queda exactamente como antes.
  const inc = tr.fondoInclinado ? planoFondo(cfg) : null;
  if (inc) ctx.layout.fondoInclinado = { grados: inc.grados, aire: inc.aire, gananciaPiso: inc.gananciaPiso, perdidaTecho: inc.perdidaTecho, largoFondo: inc.largoFondo };
  // Dónde termina una pieza horizontal cuya cara de arriba está a la altura yTop: contra la cara de adelante del fondo
  const zFinHasta = (yTop) => (inc ? Math.floor(inc.zFrente(yTop)) : zFondo);
  // Largo de una pieza horizontal que va de zIni hasta el fondo (el original es el largo del fondo plano)
  const largoHasta = (zIni, yTop, original) => (inc ? zFinHasta(yTop) - zIni : original);
  // Pieza vertical (costado o divisor) con el borde de atrás inclinado: da su largo máximo y el contorno
  const bordeInclinado = (zIni, y0, alto) => {
    const uAb = zFinHasta(y0) - zIni;
    const uAr = zFinHasta(y0 + alto) - zIni;
    return {
      sz: uAb,
      silueta: {
        plano: 'zy',
        tipo: 'atrasInclinado',
        w: uAb,
        h: alto,
        uAb,
        uAr,
        grados: inc.grados,
        esquinas: 0,
        radio: 0,
        cmds: [
          { t: 'M', u: 0, v: 0 },
          { t: 'L', u: uAb, v: 0 },
          { t: 'L', u: uAr, v: alto },
          { t: 'L', u: 0, v: alto },
          { t: 'L', u: 0, v: 0 },
        ],
      },
    };
  };
  // El fondo inclinado se define parado (ancho x largo sobre la pendiente x espesor) y el 3D lo gira sobre su borde de abajo
  const fondoInc = (nombre, x, sx) => {
    const zp = Math.round(inc.zAtras(yBase) * 10) / 10;
    return ctx.parte({
      grupo: G,
      nombre,
      mat: 'medio',
      x,
      y: yBase,
      z: zp - tb,
      sx,
      sy: Math.round(inc.largoFondo * 10) / 10,
      sz: tb,
      inclinada: { y: yBase, z: zp, ang: inc.ang },
    });
  };

  // Los bornes de la batería necesitan lugar para el cable entre ella y el estante que cierra el compartimento
  const aireBornes = E.yEstante - (E.bateria.y + E.bateria.sy);
  if (aireBornes < 55) {
    ctx.aviso(`La batería queda a ${Math.round(aireBornes)} mm del estante del compartimento eléctrico: faltan ${Math.round(55 - aireBornes)} mm para los cables de los bornes.`);
  }
  // Los bidones salen de costado por la abertura de la puerta corrediza de la van: el de atrás tiene que quedar dentro de ella
  const finBidonAtras = Math.max(...W.bidones.map((b) => b.z + b.sz));
  if (finBidonAtras > W.zPuertaFin - 3) {
    ctx.aviso(`El bidón de atrás llega hasta z ${Math.round(finBidonAtras)} mm y la abertura de la puerta corrediza de la van termina en ${Math.round(W.zPuertaFin)} mm: no pasa por la tapa abatible (se pasa ${Math.round(finBidonAtras - W.zPuertaFin + 3)} mm con 3 mm de luz).`);
  }
  // El anafe entra de canto por el hueco de su puerta y cabe en el guardado, sin rozar los montantes
  const fondoGuardado = zFinHasta(yPiso + eq.anafe.y) - zIn;
  if (eq.anafe.x + 6 > K.puerta.x1 - K.puerta.x0) {
    ctx.aviso(`El anafe de canto (${eq.anafe.x} mm de grosor) no pasa por el hueco de su puerta (${Math.round(K.puerta.x1 - K.puerta.x0)} mm): la puerta arranca después del borde de la cama.`);
  }
  if (eq.anafe.z > fondoGuardado) {
    ctx.aviso(`El anafe (${eq.anafe.z} mm de largo) no entra en el guardado (${Math.round(fondoGuardado)} mm de fondo).`);
  }
  if (eq.anafe.y + 15 > K.yEstante - yPiso) {
    ctx.aviso(`El anafe parado de canto (${eq.anafe.y} mm de alto) no entra bajo el estante del guardado (${Math.round(K.yEstante - yPiso)} mm).`);
  }

  const P = (nombre, x, y, z, sx, sy, sz, mat = 'estructura') => ctx.parte({ grupo: G, nombre, mat, x, y, z, sx, sy, sz });

  // Costados, fondo, base y zócalo
  // El costado izquierdo lleva calada la puerta del compartimento eléctrico (la puerta es la pieza que sale del calado)
  const pl = E.puertaLateral;
  ctx.parte({
    grupo: G,
    nombre: 'Costado izquierdo',
    mat: 'estructura',
    x: 0,
    y: 0,
    z: zFL,
    sx: t,
    sy: tr.alto - t,
    sz: profL - tb,
    ...(inc ? bordeInclinado(zFL, 0, tr.alto - t) : {}),
    huecos: [{ tipo: 'puerta', a0: pl.y0, a1: pl.y1, b0: pl.z0 - zFL, b1: pl.z1 - zFL, r: 6 }],
  });
  // El costado derecho lleva calada la tapa abatible de los bidones (da a la puerta corrediza de la van): la tapa es la pieza que sale del calado
  const caladoBidones = { tipo: 'puerta', a0: W.tapa.y0, a1: W.tapa.y1, b0: W.tapa.z0 - zF, b1: W.tapa.z1 - zF, r: 6 };
  ctx.parte({
    grupo: G,
    nombre: 'Costado derecho',
    mat: 'estructura',
    x: x1 - t,
    y: 0,
    z: zF,
    sx: t,
    sy: tr.alto - t,
    ...(inc ? bordeInclinado(zF, 0, tr.alto - t) : { sz: prof - tb }),
    huecos: [caladoBidones],
  });
  // El fondo va en dos mitades, una por módulo (el mueble se arma en dos módulos que se unen adentro de la van)
  if (inc) fondoInc('Fondo eléctrico (inclinado)', t, d1);
  else P('Fondo eléctrico (contra el mamparo)', t, yBase, zB - tb, d1, tr.alto - t - yBase, tb, 'medio');
  P('Base (eléctrico)', t, yBase, L.E.zIn, d1 + t - t, t, largoHasta(L.E.zIn, yBase + t, largoIntE));
  P('Base (cocina y agua)', d1 + t, yBase, zIn, x1 - t - (d1 + t), t, largoHasta(zIn, yBase + t, largoInt));
  P('Zócalo frontal (eléctrico)', t, 0, zFL, d1 + t - t, yBase, t);
  P('Zócalo frontal (cocina y agua)', d1 + t, 0, zF, x1 - t - (d1 + t), yBase, t);

  // Divisores entre secciones: el primero es el de la sección eléctrica
  const altoDiv = yTapa - yPiso;
  if (inc) {
    ctx.parte({ grupo: G, nombre: 'Divisor eléctrico y cocina', mat: 'estructura', x: d1, y: yPiso, z: E.zIn, sx: t, sy: altoDiv, ...bordeInclinado(E.zIn, yPiso, altoDiv) });
    ctx.parte({ grupo: G, nombre: 'Divisor cocina y agua', mat: 'estructura', x: d2, y: yPiso, z: zIn, sx: t, sy: altoDiv, ...bordeInclinado(zIn, yPiso, altoDiv) });
  } else {
    P('Divisor eléctrico y cocina', d1, yPiso, E.zIn, t, altoDiv, largoIntE);
    P('Divisor cocina y agua', d2, yPiso, zIn, t, altoDiv, largoInt);
  }

  // Estantes. Los tres sueltos (el que cierra el eléctrico, el del guardado y el de los bidones) no cargan peso y salen de los retazos de
  // 12 mm: la cara de arriba queda a la altura de siempre y se sube la de abajo. El de la heladera carga unos 35 kg: sigue de 15 mm
  const dEst = t - tb;
  const Pe = (nombre, x, y, z, sx, sz) => P(nombre, x, y + dEst, z, sx, tb, sz, 'medio');
  Pe('Estante que cierra el compartimento eléctrico', sec.E.x0, E.yEstante, E.zIn, sec.E.x1 - sec.E.x0, largoHasta(E.zIn, E.yEstante + t, largoIntE));
  // El estante de la heladera empieza 10 mm antes que ella: delante queda libre para que bajen los cables del tablero
  P('Estante de la heladera', sec.E.x0, E.yEstanteNevera, E.zNevera - 10, sec.E.x1 - sec.E.x0, t, largoHasta(E.zNevera - 10, E.yEstanteNevera + t, largoIntE - (E.zNevera - 10 - E.zIn)));
  Pe('Estante sobre el guardado del anafe (bajo los cajones de cocina)', sec.K.x0, K.yEstante, zIn, sec.K.x1 - sec.K.x0, largoHasta(zIn, K.yEstante + t, largoInt));
  Pe('Estante sobre los bidones', sec.W.x0, W.yEstante, zIn, sec.W.x1 - sec.W.x0, largoHasta(zIn, W.yEstante + t, largoInt));

  // Tapa: un solo tablero de pared a pared, atornillado desde arriba a los costados, divisores y marcos. Sobre la sección eléctrica
  // llega hasta la sección eléctrica (hoy 500 mm de fondo, igual que la cocina y el agua; si se vuelve a poner una L más profunda queda un escalón en el lado del frente).
  // Va después de unir los dos módulos adentro de la van, así que no se arma con ninguno de los dos.
  const escalon = zF - zFL; // lo que la L sobresale del resto del mueble
  const fri0 = cfg.equipos.nevera;
  const uEscalon = d1 + t; // desde ahí hacia la derecha el tablero es más corto
  ctx.parte({
    grupo: G,
    nombre: 'Tapa (un solo tablero)',
    mat: 'estructura',
    x: 0,
    y: yTapa,
    z: zFL,
    sx: x1,
    sy: t,
    sz: profL,
    // Calado de la heladera: la tapa de la heladera asoma por acá. Lleva la luz justa por lado para que entre sin bailar
    huecos: [
      {
        tipo: 'calado',
        nombre: 'la heladera',
        aparato: 'nevera',
        luz: fri0.luz,
        a0: E.xNevera - fri0.luz,
        a1: E.xNevera + fri0.x + fri0.luz,
        b0: E.zNevera - zFL - fri0.luz,
        b1: E.zNevera - zFL + fri0.z + fri0.luz,
        r: 8,
      },
    ],
    ...(escalon > 0.5 ? { silueta: {
      plano: 'xz',
      tipo: 'escalonL',
      w: x1,
      h: profL,
      uEscalon,
      escalon,
      esquinas: 0,
      radio: 0,
      // En el plano xz la forma se dibuja con v hacia atrás (v negativo): el frente de la L queda en v = 0
      cmds: [
        { t: 'M', u: 0, v: 0 },
        { t: 'L', u: uEscalon, v: 0 },
        { t: 'L', u: uEscalon, v: -escalon },
        { t: 'L', u: x1, v: -escalon },
        { t: 'L', u: x1, v: -profL },
        { t: 'L', u: 0, v: -profL },
        { t: 'L', u: 0, v: 0 },
      ],
    } } : {}),
  });

  // Frentes planos con puertas a ras. En la sección eléctrica los frentes bajos terminan antes del plano
  // de la cama y el tablero cubre desde ahí: el travesaño del medio es donde se atornilla la cama.
  const yTopeE = L.yTopeBajo;
  frenteZ(ctx, {
    grupo: G,
    zf: zFL,
    ya: yBase,
    yb: yTapa,
    xa: sec.E.x0,
    xb: d1,
    hx0: hueco.E.x0,
    hx1: hueco.E.x1,
    marco: 'Frente eléctrico',
    tope: 'Frente de la heladera - travesaño superior',
    huecos: [
      // Frente fijo: los equipos se alcanzan por la puerta del costado izquierdo
      { nombre: 'Frente fijo del eléctrico (tapa de los equipos)', y0: yBase, y1: yTopeE, marcoBajo: 'Frente eléctrico - travesaño' },
      // Frente fijo de la heladera, con rejillas: la heladera se abre por arriba. Se saca con tornillos para llegar al compresor.
      { nombre: 'Frente fijo de la heladera (con rejillas)', y0: E.yTableroFin, y1: yTapa - 25, color: '#cfd8dc', abre: 'nevera', marcoBajo: 'Tablero del panel y los enchufes' },
    ],
  });
  const f = { grupo: G, zf: zF, ya: yBase, yb: yTapa };
  // Puerta del guardado del anafe: sube hasta el estante y arranca después del borde de la cama, con la bisagra a la derecha
  frenteZ(ctx, {
    ...f,
    yb: K.yCajIni,
    xa: d1 + t,
    xb: d2,
    hx0: K.puerta.x0,
    hx1: K.puerta.x1,
    marco: 'Frente cocina (guardado)',
    tope: 'Frente cocina (guardado) - travesaño',
    huecos: [{ nombre: 'Puerta del guardado del anafe (bisagra a la derecha)', y0: yBase, y1: K.yEstante - 3, color: '#ffcc80' }],
  });
  frenteZ(ctx, {
    ...f,
    ya: K.yCajIni,
    xa: d1 + t,
    xb: d2,
    hx0: hueco.K.x0,
    hx1: hueco.K.x1,
    marco: 'Frente cocina',
    huecos: K.cajones.map((c) => ({ nombre: `Frente ${c.nombre.toLowerCase()}`, y0: c.y0, y1: c.y1 })),
  });
  frenteZ(ctx, {
    ...f,
    xa: d2,
    xb: x1 - t,
    hx0: hueco.W.x0,
    hx1: hueco.W.x1,
    marco: 'Frente agua',
    huecos: [
      { nombre: 'Puerta de los bidones (bisagra a la derecha)', y0: yBase, y1: W.yEstante - 3, color: '#b3e5fc' },
      { nombre: 'Frente cajón bajo el fregadero', y0: W.yCajonFregadero, y1: 760 },
    ],
  });

  // Cajones (se tiran hacia el pasillo)
  for (const c of K.cajones) {
    cajon(ctx, {
      grupo: G,
      nombre: c.nombre,
      x: K.xCajon,
      y: c.y0 + 5,
      z: zIn + tb,
      ancho: K.anchoCajon,
      alto: c.y1 - c.y0 - 25,
      fondo: K.fondoCajonCocina, // cortos: no llegan al fondo
      dir: 'z-',
      fino: true,
    });
  }
  // Bidones: sin cajón. La tapa abatible sale del calado del costado derecho (bisagra abajo, por la cara de afuera: abierta queda horizontal, a
  // la altura del piso, y sirve de rellano para apoyar el bidón al sacarlo). El piso deslizante es una placa de 12 mm con laminado liso;
  // detrás de cada bidón, del lado del divisor, va un tope de 12 mm para que no se corran al viajar. Estas cuatro piezas ocupan los
  // lugares que tenía la caja del cajón (TRA-45 a 48): así casi todas las demás maderas conservan su número (solo se corren las tres últimas,
  // porque ya no hay delantera de ese cajón).
  const luzTapa = 2;
  const nombreTapa = 'Tapa abatible de los bidones (bisagra abajo)';
  ctx.parte({
    grupo: G,
    nombre: nombreTapa,
    mat: 'estructura',
    x: x1 - t,
    y: W.tapa.y0 + luzTapa,
    z: W.tapa.z0 + luzTapa,
    sx: t,
    sy: W.tapa.y1 - W.tapa.y0 - 2 * luzTapa,
    sz: W.tapa.z1 - W.tapa.z0 - 2 * luzTapa,
    color: '#b3e5fc',
    lado: 1,
    bisagraAbajo: true,
  });
  // Botón push cerca del borde de arriba de la tapa, al centro, hacia la puerta corrediza
  ctx.boton({ grupo: G, nombre: nombreTapa, eje: 'x+', x: x1, y: W.tapa.y1 - luzTapa - 60, z: (W.tapa.z0 + W.tapa.z1) / 2 });
  ctx.parte({
    grupo: G,
    nombre: 'Piso deslizante de los bidones (placa de 12 mm con laminado liso)',
    mat: 'medio',
    x: sec.W.x0,
    y: yPiso,
    z: zIn,
    sx: sec.W.x1 - sec.W.x0,
    sy: tb,
    sz: W.zPuertaFin - zIn,
  });
  for (const b of W.bidones) {
    ctx.parte({
      grupo: G,
      nombre: `Tope del bidón de ${b.nombre === 'limpia' ? 'agua limpia' : 'aguas grises'} (placa de 12 mm, del lado del divisor)`,
      mat: 'medio',
      x: b.x - tb,
      y: W.yPisoBidones,
      z: b.z,
      sx: tb,
      sy: 60,
      sz: b.sz,
    });
  }
  cajon(ctx, {
    grupo: G,
    nombre: 'Cajón bajo el fregadero',
    x: W.xCajon,
    y: W.yCajonFregadero,
    z: zIn + tb,
    ancho: W.anchoCajon,
    alto: W.altoCajonFregadero,
    fondo: W.fondoCajonFregadero,
    dir: 'z-',
    fino: true,
  });

  // Lo que sigue se agrega al final para no mover los ids de las demás piezas.
  // Segunda mitad del fondo (cocina y agua), contra el mamparo
  if (inc) fondoInc('Fondo cocina y agua (inclinado)', d1 + t, x1 - t - (d1 + t));
  else P('Fondo cocina y agua (contra el mamparo)', d1 + t, yBase, zB - tb, x1 - t - (d1 + t), tr.alto - t - yBase, tb, 'medio');
  // Apoyos bajo las bases: la base queda a yBase del piso, y sin apoyo se pandea con la carga de los bidones y la batería.
  // Son tiras de canto (de recorte de la hoja de 15 mm) en el sentido del ancho: adelante, al medio y atrás. Cruzan los
  // listones del piso, que van a lo largo de la van, y ahí se atornillan.
  const apoyos = (sufijo, x, sx, zIni) => {
    const zAtras = zFinHasta(yBase) - t;
    for (const [lugar, z] of [
      ['adelante', zIni],
      ['al medio', (zIni + zAtras) / 2],
      ['atrás', zAtras],
    ]) {
      P(`Apoyo bajo la base, ${lugar} (${sufijo})`, x, 0, z, sx, yBase, t);
    }
  };
  apoyos('eléctrico', t, d1, E.zIn);
  apoyos('cocina y agua', d1 + t, x1 - t - (d1 + t), zIn);
  // Panel delantero de cada cajón (12 mm): la caja arranca detrás de él (zIn + 12) justamente para que entre este panel.
  // Va delante de los laterales, ancho completo; el frente (que cierra a ras del marco) se atornilla a él desde adentro.
  const delantera = (nombre, x, y, ancho, alto) => P(`${nombre} - delantera`, x, y, zIn, ancho, alto, tb, 'medio');
  for (const c of K.cajones) delantera(c.nombre, K.xCajon, c.y0 + 5, K.anchoCajon, c.y1 - c.y0 - 25);
  delantera('Cajón bajo el fregadero', W.xCajon, W.yCajonFregadero, W.anchoCajon, W.altoCajonFregadero);
  // Puerta del costado izquierdo: es la pieza que sale del calado del costado, con 2 mm de luz. Se ve al abrir la puerta lateral
  // de la van y deja a la vista la batería y todos los equipos. Abre hacia afuera, con la bisagra del lado del mamparo.
  {
    const luz = 2;
    ctx.parte({
      grupo: G,
      nombre: 'Puerta lateral del compartimento eléctrico',
      mat: 'estructura',
      x: 0,
      y: pl.y0 + luz,
      z: pl.z0 + luz,
      sx: t,
      sy: pl.y1 - pl.y0 - 2 * luz,
      sz: pl.z1 - pl.z0 - 2 * luz,
      color: '#ffe082',
      abre: 'bateria',
      lado: -1,
    });
    ctx.boton({ grupo: G, nombre: 'Puerta lateral del compartimento eléctrico', eje: 'x-', x: 0, y: (pl.y0 + pl.y1) / 2, z: pl.z0 + luz + 45 });
  }

  // Los dos módulos se arman afuera y se unen adentro de la van, contra la cara derecha del divisor 1.
  // El módulo de la cocina y el agua no tiene pared izquierda: la pared es el divisor del módulo eléctrico.

  // Botones push en cada frente. Las puertas llevan el botón cerca del borde libre (la bisagra queda del lado contrario),
  // los cajones lo llevan al centro.
  const bt = (nombre, x, y, z) => ctx.boton({ grupo: G, nombre, eje: 'z-', x, y, z });
  const centro = (h) => (h.x0 + h.x1) / 2;
  // La puerta del guardado tiene la bisagra a la derecha: el botón va cerca del borde izquierdo
  bt('Puerta del guardado del anafe (bisagra a la derecha)', K.puerta.x0 + 2 + 45, K.yEstante - 3 - 60, zF);
  for (const c of K.cajones) bt(`Frente ${c.nombre.toLowerCase()}`, centro(hueco.K), (c.y0 + c.y1) / 2, zF);
  // La puerta de los bidones tiene la bisagra a la derecha (del lado de la van, lejos de la puerta del anafe, que también la tiene a la
  // derecha pero en el otro extremo del divisor: con las dos bisagras juntas las hojas se cruzan al abrir): el botón va cerca del borde izquierdo
  bt('Puerta de los bidones (bisagra a la derecha)', hueco.W.x0 + 2 + 45, W.yEstante - 3 - 60, zF);
  bt('Frente cajón bajo el fregadero', centro(hueco.W), (W.yCajonFregadero + 760) / 2, zF);

  // Tabla de respaldo: de pie sobre la tapa, del divisor 1 a la pared derecha (la cocina y el agua; detrás de la heladera no va). Separa
  // la mesada de los asientos, lleva el vinilo de mosaico en la cara de adelante y tapa el fuego del anafe. Es la última pieza del
  // mueble: así no se corre ningún número de las demás
  const altoResp = tr.respaldoAlto ?? 0;
  if (altoResp > 0) {
    const aireResp = tr.respaldoAire ?? 10;
    const xResp = d1 + t; // desde la cara derecha del divisor 1
    const zResp = zB - aireResp - t; // la cara de atrás queda a aireResp del plano de los asientos
    ctx.parte({ grupo: G, nombre: 'Tabla de respaldo (cocina y agua)', mat: 'estructura', x: xResp, y: tr.alto, z: zResp, sx: x1 - xResp, sy: altoResp, sz: t });
    // Vinilo de mosaico en la cara de adelante (solo se ve en el 3D; el vinilo se compra aparte)
    ctx.deco({ grupo: G, nombre: 'Vinilo de mosaico (cara de adelante de la tabla de respaldo)', x: xResp, y: tr.alto, z: zResp - 0.9, sx: x1 - xResp, sy: altoResp, sz: 0.8, color: '#d9d2c3' });
  }

  // Uniones
  // Los montantes miden 15 mm de ancho: un 4x40 los atraviesa, por eso los marcos llevan tornillos 4x25

  // Fijación a la van
  ctx.unir(G, 'piso', x1 - 2 * t, 'Zócalo y base al piso de la van');
  ctx.unir(G, 'pared', tr.alto + profL, 'Costado izquierdo a la pared izquierda');
  ctx.unir(G, 'pared', tr.alto + prof, 'Costado derecho a la pared derecha');
  if (inc) {
    ctx.unir(G, 'pared', x1, 'Fondo inclinado al mamparo de los asientos (escuadras en la parte alta, donde roza)');
    // El fondo inclinado no entra en el cálculo automático de uniones (su posición real es girada): se cuentan acá. Va pegado y
    // atornillado a los cantos de atrás de las bases y los divisores; los estantes no se pegan (apoyan en soportes)
    const cos = Math.cos(inc.ang);
    const cantos = [
      ['base del eléctrico', d1],
      ['base de la cocina y el agua', x1 - t - (d1 + t)],
      ['divisor 1', altoDiv / cos],
      ['divisor 2', altoDiv / cos],
    ];
    const largoCantos = cantos.reduce((a, [, l]) => a + l, 0);
    ctx.unir(G, 'cola', largoCantos, 'Fondo inclinado pegado a los cantos de atrás de las dos bases y los dos divisores');
    ctx.unir(G, 'directo', largoCantos, 'Tornillos por la cara del fondo inclinado, uno cada 100 mm, a las bases y los divisores', {
      herraje: 'Tornillo aglomerado 3,5x20 mm',
      cantidad: Math.ceil(largoCantos / 100),
    });
  } else {
    ctx.unir(G, 'pared', x1, 'Fondo al mamparo de los asientos (escuadras en la parte alta)');
  }
  ctx.anclaje(G, 'Piso de la van', 'Escuadras L a la base y tornillos al listón del piso, con butilo', 8, 'Sellar los agujeros');
  ctx.anclaje(G, 'Pared izquierda', 'Escuadras L al costado izquierdo', 4, 'Remache o autoperforante');
  ctx.anclaje(G, 'Pared derecha', 'Escuadras L al costado derecho', 4, 'Remache o autoperforante; revisar que no tape la puerta corrediza');
  ctx.anclaje(
    G,
    'Mamparo',
    inc ? 'Escuadras L al fondo inclinado, en la parte alta, contra el mamparo' : 'Escuadras L al fondo, arriba y abajo',
    6,
    inc ? 'Abajo el fondo no toca el metal: queda con aire. Dejar el pasacables del eléctrico sin tapar' : 'Dejar el pasacables del eléctrico sin tapar',
  );

  // Herrajes
  ctx.herraje(G, 'Bisagra de cazoleta 35 mm (puertas a ras)', 6, 'Dos en la puerta del guardado del anafe (bisagra a la derecha), dos en la puerta de los bidones (bisagra a la derecha) y dos en la puerta lateral del compartimento eléctrico');
  ctx.herraje(G, 'Bisagra continua (de piano) de 400 mm', 1, 'Tapa abatible de los bidones: va en el canto de abajo, por la cara de afuera del costado derecho. Tiene que aguantar un bidón de 20 kg al sacarlo');
  ctx.herraje(G, 'Cadena o cinta limitadora (la tapa queda horizontal)', 2, 'Sostienen la tapa abatible de los bidones abierta, a la altura del piso, para apoyar el bidón al sacarlo');
  ctx.herraje(G, 'Laminado liso (melamina o HPL) de 550 x 400 mm', 1, 'Se pega sobre el piso deslizante de los bidones, con el lado liso arriba, para que resbalen');
  ctx.herrajeBotones(G); // un botón push por frente: reemplaza al tirador y al imán
  ctx.herraje(G, 'Conector rápido para manguera de agua (macho y hembra)', 2, 'Uno en la manguera de cada bidón: se sueltan para sacar el bidón por la tapa abatible');
  ctx.herraje(G, 'Soporte regulable de estante', 12, 'Estantes sueltos: el que cierra el eléctrico, el de la cocina y el del agua. El de la heladera es fijo (cola y tornillos)');
  ctx.herraje(G, 'Sifón y desagüe para fregadero', 1, 'Con la salida hacia un bidón de aguas grises o al piso');
  ctx.herraje(G, 'Detector de monóxido de carbono', 1, 'Cocinar con un anafe a cartucho dentro de la van produce monóxido: se usa con ventilación y con el detector instalado');
  ctx.herraje(G, 'Extintor de polvo ABC de 1 kg', 1, 'Cerca de la puerta, lejos de la cocina');
  ctx.herraje(G, 'Rejilla de ventilación de la heladera', 2, 'Una abajo y una arriba del frente fijo, para el aire del compresor');
  ctx.herraje(G, 'Rejilla de ventilación para el inversor y el DC-DC', 2, 'En la puerta lateral del compartimento eléctrico: se calientan con carga');

  // ---- Equipos que no son eléctricos ----
  const E_ = (e) => ctx.equipo({ grupo: G, ...e });
  const fri = eq.nevera;
  const freg = eq.fregadero;
  const bid = eq.bidon;
  const ana = eq.anafe;
  const cart = eq.cartucho;

  // Agua (derecha)
  E_({
    id: 'fregadero',
    nombre: 'Fregadero',
    x: W.xFregadero,
    y: yTapa - freg.y,
    z: zF + 20,
    sx: freg.x,
    sy: freg.y + t + 3,
    sz: freg.z,
    color: '#b0bec5',
    nota: 'Encastrado en la tapa, sección del agua (derecha), arriba de los dos cajones',
  });
  ctx.deco({
    grupo: G,
    nombre: 'Cubeta del fregadero',
    x: W.xFregadero + 15,
    y: tr.alto + 3.1,
    z: zF + 35,
    sx: freg.x - 30,
    sy: 0.8,
    sz: freg.z - 30,
    color: '#90a4ae',
  });
  // El bidón 1 es el de agua limpia (atrás, cerca de la bomba) y el 2 el de aguas grises (adelante)
  const papeles = [
    { nombre: 'Bidón de agua limpia (20 L, plano)', color: '#4fc3f7', nota: 'Atrás, sobre el piso deslizante, girado: la boca y la canilla miran a la tapa abatible del costado derecho. Sale de costado por esa tapa' },
    { nombre: 'Bidón de aguas grises (20 L, plano)', color: '#a1887f', nota: 'Adelante, sobre el piso deslizante, girado: recibe el desagüe del fregadero. Sale de costado por la tapa abatible' },
  ];
  W.bidones.forEach((b, i) => {
    E_({
      id: `bidon${i + 1}`,
      nombre: papeles[i].nombre,
      x: b.x,
      y: b.y,
      z: b.z,
      sx: b.sx,
      sy: b.sy,
      sz: b.sz,
      color: papeles[i].color,
      estado: `A comprar: plano con canilla de ${bid.x} x ${bid.z} x ${bid.y} mm (Camping4u o Scandihills). El grosor está medido; confirmar el resto al llegar`,
      nota: papeles[i].nota,
    });
  });
  E_({
    id: 'bomba',
    nombre: 'Bomba de agua 12 V',
    ...W.bomba,
    color: '#26a69a',
    nota: 'Sobre el estante de los bidones, atrás del cajón bajo el fregadero',
  });
  E_({
    id: 'canilla',
    nombre: 'Canilla',
    x: W.xCanilla,
    y: tr.alto,
    z: altoResp > 0 ? zB - (tr.respaldoAire ?? 10) - t - 15 - 30 : zB - 45, // con la tabla de respaldo, 15 mm delante de ella
    sx: 30,
    sy: 100,
    sz: 30,
    color: '#cfd8dc',
    nota: 'Sobre la tapa, al lado del fregadero',
  });

  // Heladera (izquierda, arriba del eléctrico): de tapa arriba. Su alto completo (tapa y panel táctil incluidos) es el de la medida; asoma
  // `sobresale` mm sobre la mesada por el calado de la tapa
  E_({
    id: 'nevera',
    nombre: 'Heladera de compresor (Alpicool K25, 25 L)',
    x: E.xNevera,
    y: E.yNevera,
    z: E.zNevera,
    sx: fri.x,
    sy: fri.y,
    sz: fri.z,
    color: '#3d6b8f', // más oscura que los frentes y la tapa para que se vea como un objeto
    estado: 'A comprar: Alpicool K25 de 25 L (unas 2 000 kr)',
    nota: `Sección eléctrica, arriba, apoyada en su estante fijo; la tapa y el panel táctil asoman ${fri.sobresale ?? 0} mm por el calado de la tapa del mueble (izquierda)`,
  });

  // Cocina (centro): dos cajones de cocina y, al piso, el guardado con puerta. El anafe se usa suelto sobre la tapa
  E_({
    id: 'anafe',
    nombre: 'Anafe portátil de 2 hornallas a cartucho',
    x: K.guardado.anafe.x,
    y: K.guardado.anafe.y,
    z: K.guardado.anafe.z,
    sx: ana.x,
    sy: ana.y,
    sz: ana.z,
    color: '#78909c',
    estado: 'A comprar: confirmar medidas',
    nota: 'Guardado de canto detrás de la puerta de la cocina. Se saca y se usa suelto sobre la tapa, con el cartucho conectado',
  });
  K.guardado.cartuchos.forEach((c, i) => {
    E_({
      id: i === 0 ? 'cartucho' : 'cartucho2',
      nombre: i === 0 ? 'Cartucho de gas CV 300 (conectado)' : 'Cartucho de gas CV 300 (repuesto)',
      x: c.x,
      y: c.y,
      z: c.z,
      sx: cart.x,
      sy: cart.y,
      sz: cart.z,
      color: '#ef6c00',
      estado: 'A comprar',
      nota: 'Parado en el guardado, al lado del anafe',
    });
  });
}
