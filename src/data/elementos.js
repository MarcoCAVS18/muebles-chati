// Descripción de cada elemento eléctrico y de agua: qué es, dónde va y qué cuidar al instalarlo.
// La clave es el id del equipo (ver electrico3d.js y trasero.js).

export const ELEMENTOS = {
  bateriaAuto: {
    descripcion: 'Batería de arranque del Jumpy. Es la fuente de toda la instalación: el DC-DC solo carga la de 150 Ah mientras el motor está en marcha.',
    ubicacion: 'Debajo del asiento del acompañante, del lado de la puerta derecha.',
    consejos: ['No tocar el cableado original del auto: el cable nuevo sale del borne positivo con su propio fusible.', 'Revisar que el borne quede cubierto con su capuchón.'],
    busqueda: 'instalar batería auxiliar furgoneta camper desde batería del coche',
  },
  anl: {
    descripcion: 'Fusible ANL que protege el cable largo. Si el cable se pela o se aplasta, el fusible corta antes de que haya un incendio.',
    ubicacion: 'Pegado al borne positivo de la batería del auto (menos de 30 cm).',
    consejos: ['El valor sale de la tabla de cables: tiene que ser menor o igual a lo que aguanta el cable.', 'Usar portafusible ANL con tapa.'],
    busqueda: 'instalar fusible ANL batería auxiliar camper',
  },
  dcdc: {
    descripcion: 'Cargador DC-DC. Toma energía de la batería del auto con el motor en marcha y carga la batería de 150 Ah con el perfil correcto para litio.',
    ubicacion: 'Sección eléctrica (izquierda) del mueble trasero, al piso y adelante, pegado al divisor 1. Se alcanza por la puerta lateral del costado izquierdo.',
    consejos: ['Tiene que ser apto para alternador inteligente (el Jumpy lo es).', 'Ponerlo cerca de la batería de 150 Ah para que el cable de salida sea corto (aquí el cable de salida cruza al disyuntor 1 por el pasacables bajo del divisor).', 'Dejar aire alrededor: se calienta cuando carga fuerte.'],
    busqueda: 'instalar cargador DC-DC camper alternador inteligente',
  },
  bateria: {
    descripcion: 'Batería de litio (LiFePO4) ECO-WORTHY de 12,8 V y 150 Ah, con BMS de 120 A, Bluetooth y corte de carga con frío. Alimenta la heladera, las luces, la bomba y el inversor.',
    ubicacion: 'Sección eléctrica (izquierda) del mueble trasero, al piso, contra el fondo y bajo el plano de la cama, con el inversor y el DC-DC adelante. Los dos bornes salen de costado, de la cara que mira al divisor; sus cables cruzan por la ranura del divisor a la bahía de los disyuntores. Queda lejos del fregadero y de la cocina.',
    consejos: [
      'Fijarla con un marco o correas: no puede moverse al frenar. Los dos bornes quedan en el costado que mira al divisor, con unos 6 cm libres hasta él para el cable.',
      'Apoya sobre la almohadilla calefactora y la plancha aislante: con frío (menos de 0 grados) no se debe cargar.',
      'El BMS es de 120 A: alcanza para el inversor (unos 98 A a plena carga), pero con otros consumos a la vez queda poco margen. La corriente se mira con la aplicación Bluetooth de la batería (no hay shunt).',
      'El fusible principal va lo más cerca posible del borne positivo.',
    ],
    busqueda: 'instalar batería de litio 12v camper furgoneta',
  },
  cortacircuitos1: {
    descripcion: 'Disyuntor de 150 A de rearme manual (montaje en superficie). Corta a mano la línea que carga la batería desde el DC-DC y salta si hay un cortocircuito.',
    ubicacion: 'Al piso de la bahía de los disyuntores (bajo el cajón de cubiertos, se ve al abrir la puerta del frente), el de más atrás de la columna, con la palanca hacia arriba.',
    consejos: [
      'Va en el cable positivo entre el DC-DC y la batería, lo más cerca posible de la batería (aquí, del otro lado del divisor 1).',
      'Es corte manual y último recurso: un disyuntor de 150 A no protege a un cable más fino que lo que aguanta ese valor, así que el fusible de la línea se mantiene. Tampoco protege a la batería: su BMS es de 120 A.',
      'Los tres disyuntores son iguales. Apretar bien los dos bornes y poner la tapa si la trae.',
      'Para dejar la instalación sin energía, bajar la palanca antes de tocar cables.',
    ],
    busqueda: 'instalar disyuntor 150A rearme manual batería camper',
  },
  cortacircuitos2: {
    descripcion: 'Segundo disyuntor de 150 A de rearme manual. Corta a mano todo lo de 12 V que reparte la caja de fusibles (heladera, luces, bomba y calefactor).',
    ubicacion: 'Al piso de la bahía de los disyuntores, el del medio de la columna, al lado de la caja de fusibles.',
    consejos: [
      'Va en el positivo entre la batería y la caja de fusibles. El inversor tiene su propio fusible ANL y su propio disyuntor (el 3) y no pasa por acá.',
      'Con este disyuntor abierto se apaga toda la instalación de 12 V menos el inversor, que se corta con el disyuntor 3.',
      'Es la última protección: cada salida de la caja sigue llevando su fusible.',
    ],
    busqueda: 'instalar disyuntor 150A rearme manual batería camper',
  },
  cortacircuitos3: {
    descripcion: 'Tercer disyuntor de 150 A de rearme manual. Corta a mano la línea del inversor, después de su fusible ANL de 125 A.',
    ubicacion: 'Al piso de la bahía de los disyuntores, el de más adelante de la columna (el que más se toca), a la derecha de la caja de fusibles.',
    consejos: [
      'Va en el positivo entre el fusible ANL y el inversor, en ese orden: primero el fusible, pegado a la batería, y después el disyuntor.',
      'Es corte manual: el que protege el cable es el fusible ANL de 125 A. Con este disyuntor abierto el inversor queda sin energía.',
      'Para dejar el inversor sin energía antes de tocar sus cables, bajar la palanca.',
    ],
    busqueda: 'instalar disyuntor 150A rearme manual inversor camper',
  },
  calefactor: {
    descripcion: 'Almohadilla calefactora de silicona de 12 V y unos 30 W. Mantiene la batería de litio sobre 0 grados para poder cargarla con frío.',
    ubicacion: 'Plana, debajo de la batería y sobre la plancha aislante (queda tapada por la batería).',
    consejos: [
      'Tiene que estar en contacto con toda la cara de abajo de la batería: sin huecos de aire.',
      'La alimenta el termostato por una salida propia de 5 A de la caja de fusibles.',
      'Elegir una almohadilla de silicona con adhesivo y fusible o corte térmico propio.',
    ],
    busqueda: 'calefactor batería litio manta térmica 12v termostato camper',
  },
  termostato: {
    descripcion: 'Termostato de 12 V con sonda. Enciende la almohadilla cuando la batería baja de unos 4 grados y la apaga a unos 10.',
    ubicacion: 'Fijo sobre el divisor, del lado de la batería y justo bajo la ranura. La sonda sale pegada al costado de la batería que mira al divisor.',
    consejos: [
      'Poner la sonda sobre la pared de la batería, lejos de la almohadilla, con cinta térmica o de aluminio: así mide la batería y no el calefactor.',
      'Con 4 y 10 grados queda margen antes de llegar a 0.',
      'Elegir uno que soporte 10 A o más de salida y que sea para 12 V continuo.',
      'Se alimenta siempre: no lleva interruptor.',
    ],
    busqueda: 'termostato 12v con sonda calefactor batería litio camper',
  },
  aislante: {
    descripcion: 'Plancha de espuma aislante de 10 mm. Evita que el frío del piso de la van le llegue a la batería y que el calor de la almohadilla se pierda hacia abajo.',
    ubicacion: 'Entre el piso del mueble y la almohadilla. Sobresale un poco de la batería en el frente y los costados.',
    consejos: [
      'Sirve espuma de goma tipo Armaflex o XPS; si se puede, rodear también los lados de la batería con 10 a 20 mm.',
      'No tapar los bornes ni cerrar la batería sin aire alrededor del cableado.',
      'Material no combustible o autoextinguible, si es posible.',
    ],
    busqueda: 'aislar batería litio frío espuma aislante camper',
  },
  fusiblePrincipal: {
    descripcion: 'Fusible ANL de 125 A del inversor. Protege el cable más grueso de la instalación.',
    ubicacion: 'Al piso de la bahía de los disyuntores, detrás de la caja de fusibles y a la vista al abrir la puerta del frente.',
    consejos: ['Es un fusible ANL de 125 A: queda por encima de lo que pide el inversor a plena carga (unos 98 A) y dentro de lo que aguanta el cable de 35 mm2.', 'Usar un portafusible ANL con tapa, lo más cerca posible del borne positivo de la batería (aquí, del otro lado del divisor).'],
    busqueda: 'fusible principal inversor camper instalación',
  },
  fusibles: {
    descripcion: 'Caja de fusibles de 12 salidas que reparte los 12 V a los equipos. Cada línea lleva su fusible y se puede conectar su negativo individual.',
    ubicacion: 'En la bahía de los disyuntores, al piso y adelante, a la izquierda de los disyuntores: se ve al abrir la puerta del frente. De ahí salen todos los cables de 12 V.',
    consejos: [
      'Rotular cada fusible con lo que protege.',
      'Sobran salidas: dejar lugar libre para sumar líneas más adelante.',
      'Alimentar con el cable de la tabla de cables, pasando por el disyuntor 2 (batería a caja).',
      'Usos hoy: heladera, panel de interruptores y calefactor de la batería (salida propia de 5 A).',
    ],
    busqueda: 'instalar caja de fusibles 12v camper',
  },
  inversor: {
    descripcion: 'Inversor Starkbaer de 1000 W de onda pura que convierte 12 V de la batería en 230 V para los enchufes. Ya comprado. Trae un mando a distancia con pantalla LCD (cable RJ45).',
    ubicacion: 'Sección eléctrica (izquierda) del mueble trasero, al piso y adelante, bajo el tablero y a la izquierda del DC-DC. Se alcanza por la puerta lateral; el mando va en el tablero.',
    consejos: ['Cables de entrada cortos y gruesos, con fusible principal.', 'Dejar ventilación: se calienta con carga.', 'El mando con pantalla se conecta por cable RJ45 directo al inversor, no pasa por el panel de interruptores. Va en el tablero, junto al panel (lugar a confirmar).', 'A la salida de 230 V va el diferencial de 16 A / 30 mA antes de los enchufes.'],
    busqueda: 'instalar inversor 12v 220v camper con mando a distancia',
  },
  panelSwitches: {
    descripcion: 'Panel con 5 interruptores. Cada uno enciende o apaga una parte de la instalación.',
    ubicacion: 'En el tablero del frente de la sección eléctrica, sobre la cama, arriba de la caja de fusibles (a la izquierda del mueble trasero).',
    consejos: ['Cada interruptor lleva su fusible en la caja de fusibles.', 'Los interruptores 1 y 2 prenden dos tiras LED cada uno (centrales y laterales); el 3 es la lámpara flexible y el 4 la bomba. El 5 queda libre (sin asignar).', 'Rotular cada interruptor.'],
    busqueda: 'instalar panel de interruptores 12v camper',
  },
  enchufe1: {
    descripcion: 'Enchufe de 230 V con carga USB-C incluida. Se alimenta del inversor.',
    ubicacion: 'En el tablero del frente de la sección eléctrica, sobre la cama y arriba del inversor, para cargar celular y notebook.',
    consejos: ['Línea de 230 V con diferencial RCBO de 16 A y 30 mA (tipo A) en su caja IP65.', 'Usar cable de 3 hilos con tierra.', 'Mantener el cable de 230 V separado de los de 12 V.'],
    busqueda: 'instalar enchufe 220v con usb camper furgoneta',
  },
  enchufe2: {
    descripcion: 'Segundo enchufe de 230 V con USB-C. Va en derivación del primero.',
    ubicacion: 'En el tablero del frente de la sección eléctrica, al lado del primero.',
    consejos: ['Misma línea que el enchufe 1: no sumar consumos grandes en los dos a la vez.'],
    busqueda: 'instalar enchufe 220v con usb camper furgoneta',
  },
  ledA: {
    descripcion: 'Tira LED de 2 metros pegada al techo, central izquierda: pasa por el costado de la claraboya.',
    ubicacion: 'Techo, a lo largo de la van, a 6 cm del marco de la claraboya (lado de la cama). Empieza y termina igual que las otras tres.',
    consejos: [
      'Usar perfil de aluminio con difusor: la luz sale pareja y la tira no se despega.',
      'Comprobar la polaridad antes de pegar.',
      'Va al interruptor 1 del panel, junto con la tira 2: las dos luces centrales se prenden juntas.',
    ],
    busqueda: 'instalar tira led techo furgoneta camper perfil aluminio',
  },
  ledB: {
    descripcion: 'Tira LED de 2 metros pegada al techo, central derecha: pasa por el otro costado de la claraboya.',
    ubicacion: 'Techo, a lo largo de la van, a 6 cm del marco de la claraboya (lado del mueble derecho).',
    consejos: ['Misma instalación que la tira 1.', 'Va al interruptor 1 del panel, junto con la tira 1.'],
    busqueda: 'instalar tira led techo furgoneta camper perfil aluminio',
  },
  ledC: {
    descripcion: 'Tira LED de 2 metros pegada al techo, lateral izquierda: cerca de la pared de la cama.',
    ubicacion: 'Techo, a lo largo de la van, a unos 25 cm de la pared izquierda. Empieza y termina igual que las centrales.',
    consejos: [
      'Misma instalación que las centrales.',
      'Va al interruptor 2 del panel, junto con la tira 4: las dos luces laterales se prenden juntas.',
      'El techo se curva cerca de las paredes: confirmar en la van que el perfil apoya bien a esa distancia.',
    ],
    busqueda: 'instalar tira led techo furgoneta camper perfil aluminio',
  },
  ledD: {
    descripcion: 'Tira LED de 2 metros pegada al techo, lateral derecha: cerca de la pared del mueble derecho.',
    ubicacion: 'Techo, a lo largo de la van, a unos 25 cm de la pared derecha, sobre la alacena y el mueble derecho.',
    consejos: [
      'Su cable cruza el techo de lado a lado por detrás del inicio de las tiras.',
      'Va al interruptor 2 del panel, junto con la tira 3.',
      'Queda justo sobre la alacena (que llega a 125 cm): dejar espacio para el perfil.',
    ],
    busqueda: 'instalar tira led techo furgoneta camper perfil aluminio',
  },
  lampara: {
    descripcion:
      'Lámpara flexible de lectura de 12 V con cuello articulado, que se puede mover estando acostado. El modelo de referencia (MRYC) trae interruptor táctil y salida USB de 5 V y 2 A en la base. Se conecta a 12 V, no a 230 V.',
    ubicacion:
      'Pared izquierda, sobre la viga sin aislar de 22 cm que queda entre el pasarruedas y la puerta, a unos 68 cm del piso: más o menos el pecho de quien está acostado en la cama. El cable llega desde el panel por el techo y baja por la viga.',
    consejos: [
      'Va al interruptor 3 del panel: ese interruptor la deja sin energía y su propio botón táctil la prende y apaga.',
      'La viga no está aislada: el cable baja dentro de una canaleta o funda corrugada, bien sujeto, sin tocar chapa afilada.',
      'Confirmar con la ficha de la lámpara la tensión (12 V) y la corriente. Se calculó 3 W de luz más 10 W de la salida USB a máxima carga.',
      'Probar la altura acostado antes de fijarla: el colchón cambia la altura del pecho.',
    ],
    busqueda: 'instalar luz de lectura flexible 12v furgoneta camper',
  },
  extractor: {
    descripcion:
      'Claraboya o ventilación de techo que se abre a mano. No tiene ventilador ni conexión eléctrica, por eso no aparece en el panel de interruptores ni en los consumos. Está en el 3D para ubicar las luces LED.',
    ubicacion: 'Techo, sobre la zona del pasillo. Hueco de 280 x 280 mm; con el marco mide 310 x 310 mm.',
    consejos: [
      'Sellar bien el corte del techo con sellador para carrocería y revisar que no gotee.',
      'Abrirla siempre que se use el anafe: es la salida del aire caliente y de los gases de la cocción.',
      'Dejar 6 cm libres entre el marco y las tiras LED.',
    ],
    busqueda: 'instalar claraboya techo furgoneta camper',
  },
  nevera: {
    descripcion: 'Heladera de compresor 12 V de 25 L, de tapa arriba (580 x 338 x 340 mm de alto, medida por Marco). Va en la sección eléctrica (izquierda) del mueble trasero, sobre el compartimento de la batería, con la tapa y el panel táctil asomando de la mesada (unos 50 mm).',
    ubicacion: 'Sección eléctrica, arriba, detrás del frente fijo con rejillas (gris). Se abre hacia arriba por un corte de la tapa, del lado izquierdo (sobre el eléctrico).',
    consejos: [
      'Calar la tapa, sobre el eléctrico, con la plantilla de la heladera (580 x 338 más 2 mm de luz por lado) para que entre justa y no baile, y dejar libre el alto de la tapa abierta.',
      'Mide 580 de ancho y la sección tiene 620, así que sobran 40 mm. Medida con la heladera real: 58 x 33,8 x 34 cm (largo, fondo, alto); asoma 5 cm sobre la placa de 15 mm calada.',
      'Dejar aire alrededor: necesita ventilar el compresor (rejilla abajo y arriba del frente fijo, y el hueco de atrás). Confirmar con el manual cuánto pide de cada lado.',
      'Línea propia en la caja de fusibles, sin interruptor.',
      'Queda lejos del anafe: la cocina está en otra sección.',
    ],
    busqueda: 'instalar nevera compresor 12v furgoneta camper',
  },
  fregadero: {
    descripcion: 'Fregadero encastrado en la tapa, del lado derecho del mueble, lejos de lo eléctrico. Mide 414 mm a lo ancho del mueble y 365 mm de frente a fondo (36,5 x 41,4 cm medidos por Marco, con el borde).',
    ubicacion: 'Sección del agua (derecha) del mueble trasero, arriba. Abajo tiene el cajón y, más abajo, los bidones.',
    consejos: [
      'Calar la tapa con la plantilla del fregadero.',
      'Sellar el borde con silicona.',
      'Desagüe con sifón hacia el bidón de aguas grises (el de adelante), con una manguera de conexión rápida que se suelte antes de sacar el bidón por la tapa abatible.',
      'Medir el ancho real del fregadero: en el 3D es una estimación.',
    ],
    busqueda: 'instalar fregadero y grifo camper',
  },
  canilla: {
    descripcion: 'Canilla integrada al fregadero (viene con él), alimentada por la bomba de agua.',
    ubicacion: 'Sobre el borde del fregadero, atrás a la derecha: no lleva lugar aparte en la tapa.',
    consejos: ['Manguera de grado alimenticio con abrazaderas.'],
    busqueda: 'instalar grifo fregadero camper',
  },
  bomba: {
    descripcion: 'Bomba de agua de 12 V. Saca el agua de los bidones y la manda a la canilla.',
    ubicacion: 'Sección del agua, debajo del fregadero: colgada del costado derecho (ahí se fija), sobre el calado de la tapa abatible de los bidones y bajo el fondo de la cubeta. No se ve.',
    consejos: [
      'Va con el interruptor 4 del panel.',
      'Fijarla al costado con gomas en las patas para que no vibre.',
      'Filtro de agua antes de la bomba.',
      'Se alcanza por la puerta de servicio del frente, igual que las mangueras.',
      'Queda a unos 7 mm del fondo de la cubeta (con 18 cm de profundidad estimada): medir la profundidad real del fregadero antes de fijarla.',
      'El cable de 12 V llega desde el panel (lado izquierdo) por el fondo del mueble: dentro de una funda.',
    ],
    busqueda: 'instalar bomba de agua 12v camper',
  },
  bidon1: {
    descripcion: 'Bidón plano de agua limpia de 20 L (416 x 190 x 408 mm, con canilla). Va parado y girado sobre un piso liso, abajo del fregadero, y sale de costado por la tapa abatible.',
    ubicacion: 'Sección del agua, abajo: atrás, cerca de la bomba. Se saca de costado por la tapa abatible del costado derecho, que da a la puerta corrediza de la van (solo se abre con esa puerta abierta). Por el frente, la puerta de servicio (sobre los bidones) da a las mangueras.',
    consejos: [
      'Un bidón de 20 L lleno pesa unos 20 kg: el piso es una placa de 12 mm con laminado liso para que resbale, y la tapa abatible abierta queda horizontal y lo sostiene al sacarlo.',
      'Cada bidón tiene un tope del lado del divisor; con la tapa cerrada no se mueve. Si querés más seguridad al viajar, agregá una correa.',
      'Antes de sacarlo, soltar la manguera por su conexión rápida.',
      'La boca y la canilla miran a la tapa abatible: salida a la bomba con manguera de grado alimenticio y conexión rápida.',
      'Medir el bidón al llegar, con la tapa puesta y la canilla: el grosor (190 mm) está medido; el 3D usa 416 de largo, 408 de alto y 40 mm de canilla estimados.',
      'Sobre el bidón no hay estante: queda libre hasta la tapa del mueble (con el fregadero y los tubos arriba), así que la tapa o la boca pueden sobresalir.',
    ],
    busqueda: 'instalar depósito de agua camper bidones',
  },
  bidon2: {
    descripcion: 'Bidón plano de aguas grises de 20 L, igual al de agua limpia. Recibe el desagüe del fregadero.',
    ubicacion: 'Sección del agua, abajo: adelante, delante del bidón de agua limpia. Sale primero por la tapa abatible del costado derecho.',
    consejos: [
      'Marcarlo bien (otro color o etiqueta) para no confundirlo con el de agua limpia: nunca se bebe.',
      'Desagüe del fregadero con manguera y conexión rápida: soltarla antes de sacar el bidón.',
      'En invierno se saca el bidón y se vacía entero, sin dejar agua adentro para que no se congele.',
      'Para llenar o vaciar: abrir la puerta de la van, bajar la tapa abatible y sacar el bidón de costado. El de aguas grises se puede vaciar afuera.',
    ],
    busqueda: 'instalar depósito de aguas grises camper',
  },
  anafe: {
    descripcion: 'Anafe portátil de 2 hornallas que funciona con cartuchos de gas. Va fijo en el nido de la cocina, acostado sobre su estante y a la vista por debajo de la tapa de secado; para cocinar se levanta la tapa de secado, que queda parada contra la tabla de respaldo.',
    ubicacion: 'Sección de la cocina, en un nido abierto al pasillo un poco por debajo de la tapa del mueble (con la cara de arriba del anafe a 760 mm del piso de la van). Debajo tiene el cajón de cubiertos, donde viajan los dos cartuchos.',
    consejos: [
      'El nido mide unos 387 mm de fondo a la altura de la cara de arriba del anafe y 300 mm entre los montantes: el anafe tiene que medir hasta 385 de largo y 295 de ancho. El 3D usa 385 x 295 x 80 mm como medida a elegir; un anafe de 475 mm (como el Primus Kinjia, según un dato sin confirmar) ya no entra. Medí el real antes de cortar el estante.',
      'Va sujeto al estante con una cinta con hebilla (o ganchos): se suelta para sacarlo a limpiar. Antes de sacarlo tiene que estar apagado, frío y con el cartucho desconectado.',
      'Cocinar siempre con la tapa de secado levantada y trabada, y con la claraboya abierta.',
      'Queda a 3 mm del fondo de madera: forrar el fondo del nido, el estante y la cara de abajo de la tapa de secado (la que mira a las ollas cuando está parada) con chapa de acero inoxidable o aluminio, con aire detrás.',
      'Dejar libre alrededor del anafe: nada de cortinas ni telas cerca.',
    ],
    busqueda: 'anafe portátil 2 hornallas cartucho camper',
  },
  inodoro: {
    descripcion: 'Inodoro portátil Thetford Porta Potti 145: depósito de agua de enjuague de 15 L arriba y tanque de residuos de 12 L abajo (3,6 kg vacío). Va dentro de una caja de madera cuya tapa es el asiento.',
    ubicacion: 'Contra la pared derecha, justo donde termina el pasarruedas derecho, de cara al hueco que deja la sección de la mesa del mueble derecho.',
    consejos: [
      'La caja mide unos 43 x 48 cm por fuera y el inodoro entra con 10 mm de aire por lado. Con la tapa y el almohadón el asiento queda a unos 40 cm del piso.',
      'Se usa con la tapa del asiento levantada y trabada con el compás, sentado dentro de la caja y de cara al hueco del mueble derecho. Para vaciarlo se saca el inodoro entero hacia arriba y se separa el tanque de residuos.',
      'Fijar la caja a la pared derecha y al piso con escuadras: es un asiento y no tiene que moverse al frenar ni al sentarse.',
      'Poner una tira de goma antideslizante bajo el inodoro y viajar siempre con el tanque de residuos vaciado y bien cerrado.',
    ],
    busqueda: 'inodoro portátil Thetford Porta Potti 145 camper',
  },
  cartucho: {
    descripcion: 'Cartucho de gas para el anafe portátil. Van dos en el cajón de cubiertos de la cocina: uno para conectar al anafe cuando se cocina y uno de repuesto.',
    ubicacion: 'Cajón de cubiertos de la cocina, parados contra la trasera del cajón, debajo del nido del anafe.',
    consejos: [
      'El 3D usa uno tipo CV 300: unos 90 mm de diámetro y 105 de alto. Hay que comprar el tipo que pida el anafe elegido.',
      'Guardarlos siempre parados y desconectados, lejos del calor y del sol.',
      'Cambiar el cartucho afuera de la van o con la claraboya abierta, lejos de cualquier llama, y revisar la junta antes de conectar el nuevo.',
      'Sumar un detector de monóxido de carbono a la altura de la cama.',
    ],
    busqueda: 'cartucho de gas anafe portátil camper seguridad',
  },
};
// El segundo cartucho (el de repuesto) comparte la ficha
ELEMENTOS.cartucho2 = ELEMENTOS.cartucho;

// Datos para cables y mangueras: usan el texto del propio cable
export const BUSQUEDA_CABLES = {
  dc: 'instalación eléctrica 12v furgoneta camper cableado paso a paso',
  ac: 'instalar enchufe 220v camper desde inversor',
  senal: 'inversor con mando a distancia instalación camper',
  agua: 'instalación de agua camper bomba depósito grifo',
};
