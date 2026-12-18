// Configuración inicial. Todas las medidas en milímetros.
// Sistema de coordenadas de la van:
//   x = ancho (0 = pared izquierda, mirando desde la puerta trasera hacia los asientos)
//   y = alto (0 = piso)
//   z = largo (0 = puerta trasera, aumenta hacia los asientos; el mamparo está en z = largo)
//
// La distribución sigue la foto de referencia:
//   - Mueble trasero cruzado de pared a pared, pegado a la zona de los asientos (cabecera de la cama).
//     Vista desde la puerta trasera, de izquierda a derecha:
//       izquierda: electricidad al piso (batería, inversor, DC-DC, fusibles) y arriba interruptores,
//                  enchufes y la heladera, con la tapa asomando de la mesada; esta sección llegaba a 570 mm (la L); con la cama colocada quedó en 500 mm, igual que las otras
//       centro:    el anafe portátil a cartucho fijo en un nido abierto bajo la tapa de secado (una plancha) y un cajón de cubiertos con los dos cartuchos
//       derecha:   grifo y fregadero, con dos bidones al piso (uno de agua limpia y uno de aguas grises) que salen por una tapa abatible del costado
//   - Cama extensible (71 a 120 cm) de plywood: dos módulos (120 y 60) con ventanas y dos placas en peine cuyas varillas salen al pasillo
//   - Mueble derecho alto: tapa el pasarruedas, hueco para el inodoro, dos cajones y alacena

export const CONFIG_INICIAL = {
  // Medidas tomadas por Marco. Lo marcado como ESTIMADO hay que medirlo.
  van: {
    ancho: 1720,
    largo: 2410,
    alto: 1265, // alto de pared: 425 mm del pasarruedas más 840 mm hasta el techo construible (lo usan las luces, los cables y el límite de las piezas)
    altoCentro: 1400, // ESTIMADO, medir: del piso al techo en el centro (el techo es un arco: más alto que la pared). Solo lo usa la tapa de secado abierta
    margenTrasero: 170, // zona del cierre del baúl
    // Pasarruedas (medido): 800 mm de largo, 425 de alto y 185 de profundidad. De atrás hacia adelante:
    // 365 mm libres (el costado del mueble derecho, su hueco del inodoro de 335 mm y la división), pasarruedas, 175 mm de vigas sin aislar, puerta lateral de 980 mm y los asientos.
    // El pasarruedas se corrió 45 mm hacia adelante para que entre el hueco del inodoro de 33,5 cm: las vigas quedan 45 mm más cortas (la puerta no se movió).
    archInicio: 365,
    archLargo: 800,
    archIntrusion: 185,
    archAlto: 425,
    // El izquierdo, con su tapa, queda a 38 cm para que se pueda estar sentado sobre el colchón. El real mide 425 mm:
    // la placa de la cama lleva un corte para que pase el arco (todavía no se dibuja).
    archAltoIzq: 380,
    // Puerta lateral derecha (corrediza): 980 mm de largo, empieza a 90 mm del mamparo
    puertaLateral: { desdeMamparo: 90, largo: 980, vigas: 175 },
    espacioMampara: 100, // la curva de la mampara (ya retirada) deja 100 mm libres abajo para pasar cables
  },

  materiales: {
    estructura: { nombre: 'Contrachapado 15 mm', t: 15, hojaL: 2440, hojaA: 1220, densidad: 680 },
    fondo: { nombre: 'Contrachapado 9 mm', t: 9, hojaL: 2440, hojaA: 1220, densidad: 640 },
    // Placa intermedia del mueble trasero: fondos, pisos, laterales, traseras y delanteras de los cajones y los tres estantes sueltos (sale de los retazos de 12 mm)
    medio: { nombre: 'Contrachapado 12 mm', t: 12, hojaL: 2440, hojaA: 1220, densidad: 650 },
    // Madera que se pega sobre la tapa del pasarruedas izquierdo para llegar a la altura de la cama: alcanza con un retazo
    fina: { nombre: 'Madera de 5 mm', t: 5, hojaL: 2440, hojaA: 1220, densidad: 650, retazo: true },
  },

  listones: {
    l45x45: { nombre: 'Listón 45x45 mm', a: 45, b: 45, largo: 2400, densidad: 500 },
    l30x30: { nombre: 'Listón 30x30 mm', a: 30, b: 30, largo: 2400, densidad: 500 },
    // Vigas del piso del mueble trasero (los apoyos bajo la base): van acostadas, 47 de ancho y 10 de alto. El largo de la barra es una suposición
    l47x10: { nombre: 'Viga 47x10 mm', a: 47, b: 10, largo: 2400, densidad: 500 },
  },

  corte: { kerf: 3, recorte: 5, rotar: false },

  // Mueble cruzado detrás de los asientos, de pared a pared. Secciones de izquierda a derecha:
  // eléctrica (la L, más profunda), cocina y agua. Las posiciones x son la cara izquierda de cada
  // divisor (el divisor tiene el espesor de la placa).
  trasero: {
    ancho: 1560, // MEDIDO por Marco: libre, con aislación y revestimiento (solo vale para el mueble; el resto de la van sigue con 1720)
    profundidad: 500, // cocina y agua: el frente NO se mueve, la cama ya está colocada contra él (el fondo se acorta, ver fondoMedido)
    profundidadL: 500, // sección izquierda: llega hasta la cabecera de la cama. MEDIDO por Marco con la cama ya colocada: 50 cm (antes 57)
    alto: 759, // el costado TRA-01 mide 744 mm de alto (hasta abajo de la tapa) + 15 mm de la tapa
    zocalo: 10, // lo que levantan del piso las vigas del piso (47 x 10 acostadas): la base queda a 10 mm
    // Interiores de 620 (eléctrica con la heladera arriba), 330 (cocina) y 550 (agua con los bidones girados): suman 1500
    divisor1: 635, // fin de la sección eléctrica
    divisor2: 980, // fin de la cocina
    // Variante: el fondo se inclina para seguir la separación metálica y los asientos (perfil medido en data/perfilMamparo.js).
    // Apagada por defecto: con ella el mueble gana fondo abajo y pierde unos milímetros arriba
    fondoInclinado: true, // el fondo sigue la inclinación de la separación y los asientos (se puede apagar para volver al fondo plano)
    aireFondo: 10, // mm que queda entre el fondo inclinado y el metal o los asientos (solo si no hay fondoMedido)
    // MEDIDO por Marco con el costado TRA-01 (744 de alto): 533 mm de fondo abajo y 388 arriba, desde el frente. Con esto el fondo no
    // llega al mamparo: queda un aire de unos 10 cm contra la separación y los asientos. Borrar la línea para que el fondo se ajuste solo
    fondoMedido: { abajo: 533, arriba: 388 },
    // Tabla de respaldo sobre la tapa de la cocina y el agua (del divisor 1 a la pared derecha): separa de los asientos, lleva el vinilo de
    // mosaico y tapa el fuego del anafe. respaldoAlto: lo que sube sobre la tapa (0 = sin tabla). respaldoAire: lo que queda entre su
    // cara de atrás y el plano de los asientos
    respaldoAlto: 200,
    respaldoAire: 10,
  },

  // Cama extensible de 71 a 120 cm, hecha con dos placas en peine: cada una se corta con ranuras abiertas hacia el pasillo y
  // los pedazos que salen de las ranuras son las varillas móviles. Cerrada parece una placa plana; abierta, las varillas
  // salen 49 cm y quedan intercaladas con los dedos de la placa
  cama: {
    x0: 10,
    ancho: 710, // cama cerrada
    extension: 490, // se agranda hasta 1200
    radio: 50, // radio de las esquinas
    largo: 1800, // largo de la cama, de pared a pared del mueble trasero: las dos tapas de los extremos están adentro
    plataforma: 400, // altura de la cara superior: pasarruedas izquierdo (380) + madera sobre él (5) + placa (15)
    largoCabecera: 1200, // largo del módulo de la cabecera (el otro, de 600 mm, va al pie)
    // Variante: base de piso reforzada, como la armó Marco en el taller. Cada módulo lleva un marco de piso de listones de 45 x 45
    // (sus dos refuerzos y dos rieles, uno al borde del pasillo y otro sobre la cara del pasarruedas) y de ahí salen postes
    // verticales hasta los listones de pared y los largueros. Apagada por defecto: no cambia ninguna pieza del modelo actual
    baseReforzada: false,
    // Peine: ranuras abiertas hacia el pasillo (el fondo lleva esquinas redondeadas). Todas las ranuras miden ranura.ancho en las
    // dos placas y el peine queda centrado en cada placa (misma madera en los dos extremos); con ranura.ancho en 0, el ancho sale
    // de repartir las varillas en la bahía. El dedo fijo que queda entre dos ranuras mide lo mismo (dedo: 1 = igual que la ranura)
    varillasPie: 3,
    varillasCabecera: 6,
    ranura: { ancho: 100, dedo: 1, radio: 20 },
    lomo: 60, // lomo fijo contra la pared, de donde salen los dedos de la placa
    lomoMovil: 80, // lomo de las varillas, del lado del pasillo
    luzVarilla: 4, // luz de cada varilla dentro de su ranura, a cada lado (con 2 mm se chocaban al extender): varilla de 92 mm en ranura de 100
    alturaCorredera: 30, // alto máximo de las correderas: van al listón de 30 x 30 de las varillas
    // Ventanas de los costados fijos (llegan 5 mm bajo los listones de las correderas), cerradas por una puerta que baja hasta
    // el piso (bisagras abajo). zocalo y cabezal = madera que queda abajo y arriba de la ventana; margen = lo que deja la
    // ventana a cada lado; apoyoCajon = sección del listón de los refuerzos de piso
    ventana: { radio: 40, zocalo: 40, cabezal: 40, margen: 58, apoyoCajon: 45 },
  },

  // Mueble derecho: contra la pared derecha, tapa el pasarruedas derecho. Mirándolo de frente, de derecha a izquierda (de atrás hacia la cabina): el hueco libre del
  // inodoro y el pasarruedas (con una puerta con bisagras abajo). Arriba una fila de dos cajones y la mesada; solo del lado de atrás, arriba de la mesada, una alacena
  // con puerta. Medidas de Marco (tableros de 15 mm): 122 de largo en total (3 tableros + 84 del pasarruedas + 33,5 del hueco), 125 de alto y 35 de fondo.
  derecho: {
    zInicio: 0, // cara de atrás del mueble, medida desde las puertas de atrás (de ahí salen el hueco, la división y el pasarruedas)
    profundidad: 350, // fondo (a lo ancho de la van)
    alto: 1250, // alto total (llega hasta arriba solo del lado de la alacena)
    arco: { largo: 840, alto: 437 }, // el pasarruedas derecho que tapa el mueble (MEDIDO)
    hueco: 335, // largo libre del hueco del inodoro, del lado de las puertas de atrás, pegado al pasarruedas (alto = el del pasarruedas) (MEDIDO)
    altoViga: 715, // cara de arriba de la mesada: la viga de la pared de la van va de 735 a 715 mm, el mueble sigue la parte más baja
    alacena: { largo: 585 }, // alacena de arriba, del lado de atrás: largo de afuera a afuera
    radio: 50, // esquinas redondeadas de las tapas, del lado del pasillo (como las placas de la cama)
    puerta: { angulo: 45 }, // la puerta del pasarruedas baja sobre su borde de abajo; dos cintas de tope la frenan a este ángulo (grados desde cerrada, ESTIMADO, pensado para la cama cerrada)
    mesaAbatible: { largo: 400 }, // tabla abatible sobre el costado de la cabina: cuelga plegada y se levanta a la horizontal (largo hacia la cabina)
  },

  // Datos del vehículo (ESTIMADOS)
  vehiculo: {
    bateriaX: 1350, // centro de la batería del auto, bajo el asiento del acompañante
    bateriaZ: 2760,
    bateriaY: 130,
  },

  // Dimensiones de equipos en el orden de los ejes de la van (x ancho, y alto, z profundidad hacia el fondo del mueble).
  // MEDIDAS por Marco: batería, inversor, DC-DC, caja de fusibles, interruptores, enchufes y bomba (la bomba está en disposicion.js).
  // El resto sigue ESTIMADO: confirmar con cada ficha.
  equipos: {
    bateria: { x: 295, y: 278, z: 200 }, // 29,5 x 27,8 x 20 cm (ancho, alto, profundidad), bornes arriba
    fusibles: { x: 140, y: 50, z: 90 }, // caja de 9 x 14 cm (el alto es ESTIMADO); va apoyada con el lado de 14 cm hacia el fondo
    inversor: { x: 255, y: 190, z: 95 }, // 25,5 x 19 x 9,5 cm: de frente a la puerta de los equipos
    dcdc: { x: 185, y: 123, z: 67 }, // 18,5 x 12,3 x 6,7 cm: de frente a la puerta de los equipos
    // Bidón plano de 20 L con canilla (Camping4u / Scandihills). Va girado: el largo a lo ancho del mueble y los dos uno detrás del otro;
    // salen de costado por la tapa abatible. El grosor (190 mm) y el alto (unos 430 mm, aproximado) los MIDIÓ Marco; el largo y la canilla siguen ESTIMADOS (foto)
    bidon: { x: 416, y: 430, z: 190, canilla: 40 }, // largo, alto, grosor
    // Heladera de 25 L, de tapa arriba, MEDIDA por Marco: 580 de largo, 338 de fondo y 340 de alto. luz: lo que sobra por lado en el
    // calado de la tapa del mueble, por donde asoma la tapa de la heladera: entra justa y no baila. sobresale: lo que asoma la parte de
    // arriba (la tapa y el panel táctil) sobre la tapa del mueble: 50 mm medidos (asoma 5 cm sobre la placa de 15 mm calada)
    nevera: { x: 580, y: 340, z: 338, luz: 2, sobresale: 50 }, // MEDIDA por Marco: 33,8 x 58 x 34 cm (de alto); asoma 5 cm sobre la placa de 15 calada
    fregadero: { x: 414, y: 180, z: 365 }, // MEDIDO por Marco: el fregadero entero mide 36,5 x 41,4 cm; va con los 41,4 a lo ancho del mueble y los 36,5 de frente a fondo (el mueble tiene unos 40 cm). La profundidad de la cubeta bajo el borde (180) es ESTIMADA de una foto
    // Anafe portátil de 2 hornallas a cartucho (sin gas fijo). Va fijo y acostado en el nido de la cocina, bajo la tapa de secado.
    // ESTIMADO, a elegir: con el mueble de unos 40 cm de fondo, a la altura de su cara de arriba el nido mide unos 387 mm de fondo y 300 mm
    // entre los montantes, así que el anafe tiene que medir hasta 385 de largo y 295 de ancho (un Primus Kinjia, de unos 475 x 295 x 79 mm,
    // ya no entra). Medidas del anafe: x grosor (queda de alto al acostarlo), y ancho, z largo
    anafe: { x: 80, y: 295, z: 385 },
    // Cartucho de gas CV 300 Plus: 90 mm de diámetro y 105 de alto (dato de Reimo). Van dos parados en el cajón de cubiertos: uno para conectar y uno de repuesto
    cartucho: { x: 90, y: 105, z: 90 },
    bateriaAuto: { x: 278, y: 190, z: 175 },
    anl: { x: 60, y: 40, z: 40 },
    // Protección de la batería contra el frío (ESTIMADOS: confirmar con cada producto). Van debajo y al lado de la batería.
    calefactor: { x: 150, y: 3, z: 150 }, // almohadilla de silicona 12 V de 30 W, plana (x ancho, y espesor, z fondo)
    aislante: { x: 305, y: 10, z: 230 }, // plancha de espuma aislante bajo la almohadilla; sobresale de la batería
    termostato: { x: 60, y: 35, z: 22 }, // módulo con sonda: enciende a 4 grados y apaga a 10
    // Disyuntor de 150 A de rearme manual, de montaje en superficie (medida ESTIMADA: confirmar con el producto). Se monta con la cara hacia arriba
    cortacircuitos: { x: 80, y: 45, z: 70 },
    panelSwitches: { x: 165, y: 40, z: 25 }, // panel de 16,5 x 4 cm (la profundidad es ESTIMADA)
    enchufe: { x: 50, y: 50, z: 25 }, // 5 x 5 cm (la profundidad es ESTIMADA)
    lampara: { x: 25, y: 60, z: 60 }, // base de la lámpara flexible (profundidad, alto, ancho); el cuello y la cabeza se ven aparte
  },

  // Cuatro tiras de 2 m en el techo, todas con el mismo inicio y fin: dos centrales a 6 cm del marco del extractor
  // (una a cada lado) y dos laterales cerca de las paredes. x es el centro de cada tira.
  led: { tiras: 4, largoM: 2, wPorM: 9.6, x1: 635, x2: 1085, x3: 250, x4: 1470 },

  // Lámpara flexible de lectura, en la pared izquierda sobre la viga sin aislar (la de 22 cm entre el pasarruedas y la
  // puerta). z es el centro de la lámpara desde la puerta trasera e y la altura de la base: más o menos el pecho de
  // quien está acostado (cama a 39,5 cm, colchón y unos 20 cm más). El cable llega por el techo y baja por la viga.
  lampara: { z: 1230, y: 680 },

  // Ventilación de techo: se abre a mano, no tiene conexión eléctrica ni ventilador
  extractor: { x: 860, z: 1650, hueco: 280, marco: 310 },
};

// Consumos ESTIMADOS: editar con los valores reales de cada producto.
export const CARGAS_INICIALES = [
  { id: 'nevera', nombre: 'Heladera compresor 12 V', w: 45, horas: 24, ciclo: 0.35, tipo: '12V' },
  { id: 'ledA', nombre: 'Tira LED 1 del techo (central izquierda, 2 m)', w: 19, horas: 4, ciclo: 1, tipo: '12V' },
  { id: 'ledB', nombre: 'Tira LED 2 del techo (central derecha, 2 m)', w: 19, horas: 4, ciclo: 1, tipo: '12V' },
  { id: 'ledC', nombre: 'Tira LED 3 del techo (lateral izquierda, 2 m)', w: 19, horas: 4, ciclo: 1, tipo: '12V' },
  { id: 'ledD', nombre: 'Tira LED 4 del techo (lateral derecha, 2 m)', w: 19, horas: 4, ciclo: 1, tipo: '12V' },
  // 3 W de luz más 10 W de la salida USB (5 V, 2 A) a máxima carga; se prende pocas horas
  { id: 'lampara', nombre: 'Lámpara flexible de lectura 12 V (pared izquierda)', w: 13, horas: 0.5, ciclo: 1, tipo: '12V' },
  { id: 'bomba', nombre: 'Bomba de agua 12 V', w: 48, horas: 0.15, ciclo: 1, tipo: '12V' },
  // Solo trabaja con frío (la batería se mantiene sobre 4 grados): 8 h en el día y un quinto del tiempo encendida
  { id: 'calefBateria', nombre: 'Calefactor de la batería (solo con frío, 30 W)', w: 30, horas: 8, ciclo: 0.2, tipo: '12V' },
  { id: 'usbc', nombre: 'Carga de celulares por USB-C (230 V)', w: 40, horas: 3, ciclo: 0.6, tipo: '230V' },
  { id: 'notebook', nombre: 'Notebook (toma 230 V)', w: 60, horas: 3, ciclo: 0.7, tipo: '230V' },
];

export const ELECTRICA_INICIAL = {
  bateriaAh: 150,
  bateriaV: 12.8,
  profundidadDescarga: 0.9, // LiFePO4
  cargadorNominalA: 40,
  cargadorRealA: 30, // lo que entrega el alternador inteligente (ESTIMADO)
  cargadorVCarga: 14.4, // tensión de carga del DC-DC (perfil litio); sirve para calcular la corriente de entrada
  cargadorVEntrada: 13, // tensión de la batería del auto con el motor en marcha, ya con la caída del cable
  cargadorEfic: 0.95, // rendimiento del DC-DC (ESTIMADO)
  tensionDiseno: 12, // las corrientes de los cables y fusibles se calculan a esta tensión
  inversorEsperaW: 20, // consumo propio del inversor encendido sin carga (ESTIMADO, ver su ficha)
  inversorEsperaH: 4, // horas por día con el inversor encendido
  inversor: true, // ya comprado
  inversorW: 1000, // ESTIMADO: poné la potencia real del inversor comprado
  eficienciaInversor: 0.85,
  caidaMaxPct: 3,
  margenCable: 1.15, // sobrante de cable en cada tramo
  switches: ['Luces centrales del techo (tiras 1 y 2, junto a la claraboya)', 'Luces laterales del techo (tiras 3 y 4, junto a las paredes)', 'Lámpara flexible (lado izquierdo)', 'Bomba de agua', 'Libre (sin asignar)'],
};
