// Mueble cruzado detrás de los asientos, de pared a pared, con frentes planos y puertas a ras.
// Origen: x = 0 es la pared izquierda, el fondo apoya contra el mamparo (z = largo).
// Las secciones (ver disposicion.js), de izquierda a derecha: E eléctrico (la L, más profunda, con la
// heladera arriba), K cocina (angosta, con el anafe portátil fijo en un nido abierto al pasillo bajo la tapa de secado, y un cajón de
// cubiertos debajo) y W agua.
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
  if (inc) ctx.layout.fondoInclinado = { grados: inc.grados, medido: inc.medido, aire: inc.aire, gananciaPiso: inc.gananciaPiso, perdidaTecho: inc.perdidaTecho, largoFondo: inc.largoFondo };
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

  // El fondo medido no puede tocar la separación metálica ni los asientos
  if (inc && inc.aireMinimo < 0) {
    ctx.aviso(`El fondo del costado (533/388 mm medidos) pisa la separación o los asientos por ${Math.round(-inc.aireMinimo)} mm.`);
  }
  // Los bornes de la batería salen por su costado derecho y necesitan lugar para el cable entre ella y el divisor
  const aireBornes = sec.E.x1 - (E.bateria.x + E.bateria.sx);
  if (aireBornes < 55) {
    ctx.aviso(`La batería queda a ${Math.round(aireBornes)} mm del divisor 1: faltan ${Math.round(55 - aireBornes)} mm para los cables de los bornes laterales.`);
  }
  // La bahía (bajo el cajón de cubiertos) tiene que alojar los tres disyuntores, la caja de fusibles y el ANL, con la puerta de frente
  if (!E.puertaBahia) {
    ctx.aviso('La bahía de los disyuntores no tiene puerta: con la cama recogida queda menos de 150 mm libres a la derecha de su portal.');
  } else if (E.cb1.x + E.cb1.sx > E.puertaBahia.x1 - 2) {
    ctx.aviso('Los disyuntores y la caja de fusibles no entran en el ancho de la puerta de la bahía.');
  }
  // El inversor y el DC-DC van adelante en la sección de la batería, sin pisarse ni pasar de la pared izquierda
  if (E.inversor.x < sec.E.x0) {
    ctx.aviso('El inversor y el DC-DC no entran juntos en el ancho de la sección eléctrica.');
  }
  // Los bidones salen de costado por la abertura de la puerta corrediza de la van: el de atrás tiene que quedar dentro de ella
  const finBidonAtras = Math.max(...W.bidones.map((b) => b.z + b.sz));
  if (finBidonAtras > W.zPuertaFin - 3) {
    ctx.aviso(`El bidón de atrás llega hasta z ${Math.round(finBidonAtras)} mm y la abertura de la puerta corrediza de la van termina en ${Math.round(W.zPuertaFin)} mm: no pasa por la tapa abatible (se pasa ${Math.round(finBidonAtras - W.zPuertaFin + 3)} mm con 3 mm de luz).`);
  }
  // El anafe va acostado y fijo en el nido: entra por el frente entre los montantes, cabe de largo contra el fondo (que a la altura de su cara
  // de arriba deja menos lugar) y deja aire bajo la tapa de secado
  if (eq.anafe.y + 4 > hueco.K.x1 - hueco.K.x0) {
    ctx.aviso(`El anafe (${eq.anafe.y} mm de ancho) no pasa por el frente del nido (${Math.round(hueco.K.x1 - hueco.K.x0)} mm entre los montantes).`);
  }
  if (K.anafe.z < zF) {
    ctx.aviso(`El anafe (${eq.anafe.z} mm de largo) no entra en el nido: a la altura de su cara de arriba (${Math.round(K.yTopeAnafe)} mm) hay ${Math.round(K.fondoNido)} mm de fondo desde el frente interior y el anafe asoma ${Math.round(zF - K.anafe.z)} mm del plano del frente.`);
  }
  if (K.aireSobreAnafe < 40) {
    ctx.aviso(`Sobre el anafe quedan ${Math.round(K.aireSobreAnafe)} mm hasta la tapa de secado: no alcanza para los mandos ni para ver la llama.`);
  }
  if (K.alturaTapaAbierta > K.techoCentro - 30) {
    ctx.aviso(`La tapa de secado abierta llega a ${Math.round(K.alturaTapaAbierta)} mm del piso y el techo en el centro está a ${Math.round(K.techoCentro)} mm: no queda aire para abrirla.`);
  }
  if (eq.cartucho.y > K.cajon.y1 - K.cajon.y0 - 25 - 12 - 4) {
    ctx.aviso(`El cartucho de gas (${eq.cartucho.y} mm de alto) no entra parado en el cajón de cubiertos.`);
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
  // El fondo es una sola plancha de costado a costado (con el fondo inclinado queda parada y girada sobre su borde de abajo)
  if (inc) fondoInc('Fondo (inclinado)', t, x1 - 2 * t);
  else P('Fondo (contra el mamparo)', t, yBase, zB - tb, x1 - 2 * t, tr.alto - t - yBase, tb, 'medio');
  // La base también es una sola plancha de costado a costado. Si la sección eléctrica sale más al frente que el resto (escalón), la
  // plancha lleva ese escalón en el lado del frente, igual que la tapa
  const escBase = zIn - L.E.zIn;
  const largoBase = largoHasta(L.E.zIn, yBase + t, largoIntE);
  ctx.parte({
    grupo: G,
    nombre: 'Base',
    mat: 'estructura',
    x: t,
    y: yBase,
    z: L.E.zIn,
    sx: x1 - 2 * t,
    sy: t,
    sz: largoBase,
    ...(escBase > 0.5
      ? {
          silueta: {
            plano: 'xz',
            tipo: 'escalonL',
            w: x1 - 2 * t,
            h: largoBase,
            uEscalon: d1,
            escalon: escBase,
            esquinas: 0,
            radio: 0,
            cmds: [
              { t: 'M', u: 0, v: 0 },
              { t: 'L', u: d1, v: 0 },
              { t: 'L', u: d1, v: -escBase },
              { t: 'L', u: x1 - 2 * t, v: -escBase },
              { t: 'L', u: x1 - 2 * t, v: -largoBase },
              { t: 'L', u: 0, v: -largoBase },
              { t: 'L', u: 0, v: 0 },
            ],
          },
        }
      : {}),
  });
  P('Zócalo frontal (eléctrico)', t, 0, zFL, d1 + t - t, yBase, t);
  P('Zócalo frontal (cocina y agua)', d1 + t, 0, zF, x1 - t - (d1 + t), yBase, t);

  // Divisores entre secciones: el primero es el de la sección eléctrica
  const altoDiv = yTapa - yPiso;
  // Huecos del divisor 1: la ranura de los cables de la batería y el pasacables entre los dos estantes de la sección eléctrica
  const huecosD1 = E.huecosDivisor.map((h) => ({ tipo: 'ventana', a0: h.y0 - yPiso, a1: h.y1 - yPiso, b0: h.z0, b1: h.z1, r: h.r }));
  if (inc) {
    ctx.parte({ grupo: G, nombre: 'Divisor eléctrico y cocina', mat: 'estructura', x: d1, y: yPiso, z: E.zIn, sx: t, sy: altoDiv, ...bordeInclinado(E.zIn, yPiso, altoDiv), huecos: huecosD1 });
    ctx.parte({ grupo: G, nombre: 'Divisor cocina y agua', mat: 'estructura', x: d2, y: yPiso, z: zIn, sx: t, sy: altoDiv, ...bordeInclinado(zIn, yPiso, altoDiv) });
  } else {
    ctx.parte({ grupo: G, nombre: 'Divisor eléctrico y cocina', mat: 'estructura', x: d1, y: yPiso, z: E.zIn, sx: t, sy: altoDiv, sz: largoIntE, huecos: huecosD1 });
    P('Divisor cocina y agua', d2, yPiso, zIn, t, altoDiv, largoInt);
  }

  // Estantes. Los tres sueltos (el que cierra el eléctrico, el del anafe y el de los bidones) no cargan peso y salen de los retazos de
  // 12 mm: la cara de arriba queda a la altura de siempre y se sube la de abajo. El de la heladera carga unos 35 kg: sigue de 15 mm
  const dEst = t - tb;
  const Pe = (nombre, x, y, z, sx, sz) => P(nombre, x, y + dEst, z, sx, tb, sz, 'medio');
  Pe('Estante que cierra el compartimento eléctrico', sec.E.x0, E.yEstante, E.zIn, sec.E.x1 - sec.E.x0, largoHasta(E.zIn, E.yEstante + t, largoIntE));
  // El estante de la heladera llega hasta el frente (la heladera va pegada a él y los cables del tablero lo atraviesan por pasacables)
  P('Estante de la heladera', sec.E.x0, E.yEstanteNevera, E.zIn, sec.E.x1 - sec.E.x0, t, largoHasta(E.zIn, E.yEstanteNevera + t, largoIntE));
  Pe('Estante del anafe (sobre el cajón de cubiertos)', sec.K.x0, K.yEstante, zIn, sec.K.x1 - sec.K.x0, largoHasta(zIn, K.yEstante + t, largoInt));

  // Tapa: un solo tablero de pared a pared, atornillado desde arriba a los costados, divisores y marcos. Sobre la sección eléctrica
  // llega hasta la sección eléctrica (hoy 500 mm de fondo, igual que la cocina y el agua; si se vuelve a poner una L más profunda queda un escalón en el lado del frente).
  // Va al final, con el mueble ya en su lugar en la van: se corta a medida contra lo armado.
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
    silueta: {
      plano: 'xz',
      tipo: escalon > 0.5 ? 'escalonL' : 'muescaNido',
      w: x1,
      h: profL,
      uEscalon,
      escalon,
      // Muesca abierta al frente sobre la cocina: de ella sale la tapa de secado
      muesca: { u0: K.muesca.x0, u1: K.muesca.x1, fondo: K.muesca.z1 - zF },
      esquinas: 0,
      radio: 0,
      // En el plano xz la forma se dibuja con v hacia atrás (v negativo): el frente de la L queda en v = 0
      cmds: [
        { t: 'M', u: 0, v: 0 },
        ...(escalon > 0.5 ? [{ t: 'L', u: uEscalon, v: 0 }, { t: 'L', u: uEscalon, v: -escalon }] : []),
        { t: 'L', u: K.muesca.x0, v: escalon > 0.5 ? -escalon : 0 },
        { t: 'L', u: K.muesca.x0, v: -(zF - zFL) - (K.muesca.z1 - zF) },
        { t: 'L', u: K.muesca.x1, v: -(zF - zFL) - (K.muesca.z1 - zF) },
        { t: 'L', u: K.muesca.x1, v: escalon > 0.5 ? -escalon : 0 },
        { t: 'L', u: x1, v: escalon > 0.5 ? -escalon : 0 },
        { t: 'L', u: x1, v: -profL },
        { t: 'L', u: 0, v: -profL },
        { t: 'L', u: 0, v: 0 },
      ],
    },
  });

  // Frente de la sección eléctrica: una sola plancha de montante a montante, de la base a la tapa. No lleva puertas ni cajones: tapa los
  // equipos y la heladera, y lleva los huecos del panel de interruptores, de los enchufes y de las dos rejillas (se marcan con las piezas
  // en la mano). A la batería, el inversor y el DC-DC se entra por la puerta lateral del costado izquierdo; la plancha se saca con tornillos para llegar al compresor.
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
    tope: 'Frente fijo del eléctrico y la heladera (una sola plancha)',
    huecos: [],
  });
  const f = { grupo: G, zf: zF, ya: yBase, yb: yTapa };
  // Frente de la cocina: dos montantes que suben hasta la tapa, una plancha fija abajo, el frente del cajón de cubiertos y un travesaño.
  // Arriba del travesaño no hay nada: el nido del anafe queda abierto al pasillo y el anafe se ve por debajo de la tapa de secado
  frenteZ(ctx, {
    ...f,
    xa: d1 + t,
    xb: d2,
    hx0: hueco.K.x0,
    hx1: hueco.K.x1,
    marco: 'Frente cocina',
    sinTope: true,
    // Abajo del cajón: una plancha fija angosta a la izquierda y, a su derecha, la puerta de la bahía de los disyuntores (la puerta se crea después)
    huecos: [{
      nombre: `Frente ${K.cajon.nombre.toLowerCase()}`,
      y0: K.cajon.y0,
      y1: K.cajon.y1,
      marcoBajo: 'Frente cocina - plancha fija bajo el cajón de cubiertos',
      ...(E.puertaBahia ? { marcoBajoX: [hueco.K.x0, E.puertaBahia.x0] } : {}),
    }],
  });
  P('Frente cocina - travesaño del anafe', hueco.K.x0, K.ySilla, zF, hueco.K.x1 - hueco.K.x0, K.yAnafe - K.ySilla, t);
  // Puerta de la bahía de cables (disyuntores, caja de fusibles y fusible ANL): bisagra a la derecha, con 2 mm de luz. Su borde libre queda a la
  // derecha del portal de la cama recogida, así abre sin tocarla; con la cama extendida el frente queda tapado
  if (E.puertaBahia) {
    const luzB = 2;
    ctx.parte({
      grupo: G,
      nombre: 'Puerta de la bahía de cables (bisagra a la derecha)',
      x: E.puertaBahia.x0 + luzB,
      sx: E.puertaBahia.x1 - E.puertaBahia.x0 - 2 * luzB,
      y: yBase + luzB,
      sy: K.cajon.y0 - yBase - 2 * luzB,
      z: zF,
      sz: t,
      color: '#ffe082',
    });
  }
  // Frente del agua: una sola plancha de divisor a costado, de la base a la tapa, con un calado para la puerta de servicio (mangueras, bomba y
  // tubos). Sin montantes ni travesaños: la puerta es la pieza que sale del calado, con 2 mm de luz por lado.
  {
    const luzP = 2;
    const xaA = d2;
    const xbA = x1 - t;
    ctx.parte({
      grupo: G,
      nombre: 'Frente agua - plancha con calado para la puerta de servicio',
      x: xaA,
      sx: xbA - xaA,
      y: yBase,
      sy: yTapa - yBase,
      z: zF,
      sz: t,
      huecos: [{ tipo: 'puerta', a0: hueco.W.x0 - xaA, a1: hueco.W.x1 - xaA, b0: W.yPuertaFregadero - yBase, b1: W.yPuertaFregaderoFin - yBase, r: 6 }],
    });
    ctx.parte({
      grupo: G,
      nombre: 'Puerta de servicio (bisagra a la derecha)',
      x: hueco.W.x0 + luzP,
      sx: hueco.W.x1 - hueco.W.x0 - 2 * luzP,
      y: W.yPuertaFregadero + luzP,
      sy: W.yPuertaFregaderoFin - W.yPuertaFregadero - 2 * luzP,
      z: zF,
      sz: t,
      color: '#b3e5fc',
    });
  }

  // Cajones (se tiran hacia el pasillo)
  cajon(ctx, {
    grupo: G,
    nombre: K.cajon.nombre,
    x: K.xCajon,
    y: K.cajon.y0 + 5,
    z: zIn + tb,
    ancho: K.anchoCajon,
    alto: K.cajon.y1 - K.cajon.y0 - 25,
    fondo: K.fondoCajonCocina, // corto: no llega al fondo
    dir: 'z-',
    fino: true,
  });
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

  // Apoyos bajo la base: la base queda a yBase del piso, y sin apoyo se pandea con la carga de los bidones y la batería.
  // Son vigas acostadas (47 de ancho y 10 de alto) en el sentido del ancho del mueble: adelante, al medio y atrás. Cruzan los
  // listones del piso, que van a lo largo de la van, y ahí se atornillan.
  const viga = cfg.listones.l47x10;
  if (Math.abs(yBase - viga.b) > 0.5) {
    ctx.aviso(`Las vigas del piso miden ${viga.b} mm de grosor y el zócalo está en ${yBase} mm: la base no apoya justo en ellas.`);
  }
  const apoyos = (sufijo, x, sx, zIni) => {
    const zAtras = zFinHasta(yBase) - viga.a;
    for (const [lugar, z] of [
      ['adelante', zIni],
      ['al medio', (zIni + zAtras) / 2],
      ['atrás', zAtras],
    ]) {
      ctx.parte({ grupo: G, nombre: `Apoyo bajo la base, ${lugar} (${sufijo})`, tipo: 'liston', mat: 'l47x10', x, y: 0, z, sx, sy: yBase, sz: viga.a });
    }
  };
  apoyos('eléctrico', t, d1, E.zIn);
  apoyos('cocina y agua', d1 + t, x1 - t - (d1 + t), zIn);
  {
    // Cola en toda la cara de las vigas y un tornillo cada 150 mm desde arriba de la base (6 vigas).
    const largoVigas = 3 * (d1 + (x1 - t - (d1 + t)));
    ctx.unir(G, 'cola', largoVigas, 'Vigas del piso pegadas bajo la base');
    ctx.unir(G, 'directo', largoVigas, 'Tornillos desde la cara de arriba de la base a cada viga, uno cada 150 mm', {
      herraje: 'Tornillo aglomerado 3,5x20 mm',
      cantidad: 3 * (Math.ceil(d1 / 150) + Math.ceil((x1 - t - (d1 + t)) / 150)),
    });
  }
  // Panel delantero de cada cajón (12 mm): la caja arranca detrás de él (zIn + 12) justamente para que entre este panel.
  // Va delante de los laterales, ancho completo; el frente (que cierra a ras del marco) se atornilla a él desde adentro.
  const delantera = (nombre, x, y, ancho, alto) => P(`${nombre} - delantera`, x, y, zIn, ancho, alto, tb, 'medio');
  delantera(K.cajon.nombre, K.xCajon, K.cajon.y0 + 5, K.anchoCajon, K.cajon.y1 - K.cajon.y0 - 25);
  // Puerta del costado izquierdo: es la pieza que sale del calado del costado, con 2 mm de luz. Se ve al abrir la puerta lateral
  // de la van y deja a la vista la batería, el inversor y el DC-DC. Abre hacia afuera, con la bisagra del lado del mamparo.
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

  // Botones push en cada frente. Las puertas llevan el botón cerca del borde libre (la bisagra queda del lado contrario),
  // los cajones lo llevan al centro.
  const bt = (nombre, x, y, z) => ctx.boton({ grupo: G, nombre, eje: 'z-', x, y, z });
  const centro = (h) => (h.x0 + h.x1) / 2;
  bt(`Frente ${K.cajon.nombre.toLowerCase()}`, centro(hueco.K), (K.cajon.y0 + K.cajon.y1) / 2, zF);
  // La puerta de servicio tiene la bisagra a la derecha (del lado de la van): el botón va cerca del borde izquierdo
  bt('Puerta de servicio (bisagra a la derecha)', hueco.W.x0 + 2 + 45, (W.yPuertaFregadero + W.yPuertaFregaderoFin) / 2, zF);
  // La puerta de la bahía de cables tiene la bisagra a la derecha: el botón va cerca del borde izquierdo
  if (E.puertaBahia) bt('Puerta de la bahía de cables (bisagra a la derecha)', E.puertaBahia.x0 + 2 + 30, (yBase + K.cajon.y0) / 2, zF);

  // Tapa de secado: una sola plancha que sale de la muesca de la tapa (TRA-13) y queda a ras con ella. Cuelga de una bisagra continua en el
  // borde de atrás, sobre la cara de arriba, y se levanta por el frente con el dedo, por la agarradera: abierta queda parada (90°) contra la
  // tabla de respaldo y deja cocinar; cerrada es mesada para secar los platos. Se apoya en un listón por debajo de la tapa a cada lado (sin
  // ellos la bisagra cargaría sola con los platos). Va antes de la tabla de respaldo, que sigue siendo la última pieza.
  const ts = K.tapaSecado;
  ctx.parte({
    grupo: G,
    nombre: ts.nombre,
    mat: 'estructura',
    x: ts.x,
    y: yTapa,
    z: ts.z,
    sx: ts.sx,
    sy: t,
    sz: ts.sz,
    color: '#ffcc80',
    bisagraTecho: 'z+',
    // Agarradera a lo ancho, centrada y a 20 mm del borde del frente
    huecos: [{ tipo: 'agarradera', a0: ts.sx / 2 - 50, a1: ts.sx / 2 + 50, b0: 20, b1: 44, r: 11 }],
  });
  for (const l of K.listones) P(l.nombre, l.x, l.y, l.z, l.sx, l.sy, l.sz);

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
    // atornillado a los cantos de atrás de la base y los divisores; los estantes no se pegan (apoyan en soportes)
    const cos = Math.cos(inc.ang);
    const cantos = [
      ['base', x1 - 2 * t],
      ['divisor 1', altoDiv / cos],
      ['divisor 2', altoDiv / cos],
    ];
    const largoCantos = cantos.reduce((a, [, l]) => a + l, 0);
    ctx.unir(G, 'cola', largoCantos, 'Fondo inclinado pegado a los cantos de atrás de la base y los dos divisores');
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
  ctx.herraje(G, 'Bisagra de cazoleta 35 mm (puertas a ras)', 6, 'Dos en la puerta de servicio del agua (bisagra a la derecha), dos en la puerta de la bahía de cables (bisagra a la derecha) y dos en la puerta lateral del compartimento eléctrico');
  ctx.herraje(G, 'Bisagra continua (de piano) de 300 mm', 1, 'Tapa de secado: en el borde de atrás y sobre la cara de arriba (a ras con la tapa, fresada 1 mm si querés que no sobresalga). Abierta pasa de 90°: que abra 180°');
  ctx.herraje(G, 'Compás o brazo limitador para tapa', 1, 'Traba la tapa de secado parada (90°): sin él se cierra sola sobre las ollas');
  ctx.herraje(G, 'Cinta con hebilla (o ganchos) para fijar el anafe', 2, 'Sujeta el anafe al estante del nido: se suelta para sacarlo a limpiar');
  ctx.herraje(G, 'Bisagra continua (de piano) de 400 mm', 1, 'Tapa abatible de los bidones: va en el canto de abajo, por la cara de afuera del costado derecho. Tiene que aguantar un bidón de 20 kg al sacarlo');
  ctx.herraje(G, 'Cadena o cinta limitadora (la tapa queda horizontal)', 2, 'Sostienen la tapa abatible de los bidones abierta, a la altura del piso, para apoyar el bidón al sacarlo');
  ctx.herraje(G, 'Laminado liso (melamina o HPL) de 550 x 400 mm', 1, 'Se pega sobre el piso deslizante de los bidones, con el lado liso arriba, para que resbalen');
  ctx.herrajeBotones(G); // un botón push por frente: reemplaza al tirador y al imán
  ctx.herraje(G, 'Conector rápido para manguera de agua (macho y hembra)', 2, 'Uno en la manguera de cada bidón: se sueltan para sacar el bidón por la tapa abatible');
  ctx.herraje(G, 'Soporte regulable de estante', 12, 'Estantes sueltos: el que cierra el eléctrico, el del anafe y el del agua. El de la heladera es fijo (cola y tornillos)');
  ctx.herraje(G, 'Sifón y desagüe para fregadero', 1, 'Con la salida hacia un bidón de aguas grises o al piso');
  ctx.herraje(G, 'Detector de monóxido de carbono', 1, 'Cocinar con un anafe a cartucho dentro de la van produce monóxido: se usa con ventilación y con el detector instalado');
  ctx.herraje(G, 'Extintor de polvo ABC de 1 kg', 1, 'Cerca de la puerta, lejos de la cocina');
  ctx.herraje(G, 'Rejilla de ventilación de la heladera', 2, 'Una abajo y una arriba, en la plancha del frente a la altura de la heladera, para el aire del compresor');
  ctx.herraje(G, 'Rejilla de ventilación para el inversor y el DC-DC', 2, 'En la puerta lateral del compartimento eléctrico: se calientan con carga');

  // ---- Equipos que no son eléctricos ----
  const E_ = (e) => ctx.equipo({ grupo: G, ...e });
  const fri = eq.nevera;
  const freg = eq.fregadero;
  const bid = eq.bidon;
  const cart = eq.cartucho;

  // Agua (derecha)
  E_({
    id: 'fregadero',
    nombre: 'Fregadero',
    x: W.xFregadero,
    y: W.fregaderoY, // la profundidad de la cubeta se cuenta desde el borde, que asoma 3 mm sobre la tapa
    z: zF + 20,
    sx: freg.x,
    sy: freg.y,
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
    nota: 'Bajo el fregadero, colgada del costado derecho, sobre el calado de la tapa abatible',
  });
  E_({
    id: 'canilla',
    nombre: 'Canilla',
    x: W.xCanilla,
    y: tr.alto + 3, // arriba del borde del fregadero (que asoma 3 mm sobre la tapa)
    z: W.zCanilla,
    sx: 30,
    sy: 100,
    sz: 30,
    color: '#cfd8dc',
    nota: 'Integrada al fregadero: va sobre su borde, atrás a la derecha (no lleva lugar aparte en la tapa)',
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

  // Cocina (centro): el anafe fijo en el nido, acostado sobre su estante, a la vista por debajo de la tapa de secado; un cajón de cubiertos debajo
  E_({
    id: 'anafe',
    nombre: 'Anafe portátil de 2 hornallas a cartucho',
    x: K.anafe.x,
    y: K.anafe.y,
    z: K.anafe.z,
    sx: K.anafe.sx,
    sy: K.anafe.sy,
    sz: K.anafe.sz,
    color: '#78909c',
    estado: 'A comprar: confirmar medidas',
    nota: 'Fijo en el nido de la cocina, acostado sobre el estante y a la vista por debajo de la tapa de secado. Para cocinar se levanta la tapa de secado',
  });
  K.cartuchos.forEach((c, i) => {
    E_({
      id: i === 0 ? 'cartucho' : 'cartucho2',
      nombre: i === 0 ? 'Cartucho de gas CV 300 (para conectar)' : 'Cartucho de gas CV 300 (repuesto)',
      x: c.x,
      y: c.y,
      z: c.z,
      sx: cart.x,
      sy: cart.y,
      sz: cart.z,
      color: '#ef6c00',
      estado: 'A comprar',
      nota: 'Parado en el cajón de cubiertos, contra la trasera',
      cajon: K.cajon.nombre.toLowerCase(), // sale con el cajón al abrir
    });
  });
}
