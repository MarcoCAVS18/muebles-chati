// Mueble derecho: un mueble contra la pared derecha que tapa el pasarruedas derecho.
// Mirándolo de frente, de derecha a izquierda (de las puertas de atrás hacia la cabina): el hueco libre del inodoro y el pasarruedas, que se cierra con una
// puerta con las bisagras abajo (botón push; dos cintas de tope la frenan para que no baje del todo).
// Arriba de los dos va una fila de dos cajones y, encima, la mesada. Solo del lado derecho (atrás), arriba de la mesada, va una alacena con puerta.
// Del lado izquierdo (cabina) no hay nada arriba de la mesada. La mesada corre por encima del costado de la cabina y, de ese costado, cuelga plegada una tabla abatible
// que se levanta a la horizontal y queda en línea con la mesada (para cortar verdura y secar platos).
// Las tapas (la mesada y la de la alacena) llevan la esquina del lado de la cabina redondeada, como las placas de la cama.
// No lleva panel contra la pared: la pared de la van es el fondo. Los costados y las divisiones apoyan en el piso de la van.
// La viga de la pared de la van baja unos 20 mm hacia un lado: la mesada del mueble va nivelada, a la altura de la parte más baja.
import { cajon } from './cajon.js';

export function derecho(ctx, G) {
  const { cfg, t, tb } = ctx;
  const { van, derecho: de } = cfg;

  const D = de.profundidad;
  const xF = van.ancho - D; // frente hacia el pasillo
  const xW = van.ancho; // pared derecha

  // A lo largo de la van (z, de atrás hacia la cabina): costado trasero, hueco del inodoro, división, pasarruedas y costado delantero.
  // El mueble arranca en zInicio (la cara de atrás del costado trasero, medida desde las puertas de atrás) y todo lo demás sale de ahí.
  const z0 = de.zInicio;
  const zN0 = z0 + t; // empieza el hueco del inodoro
  const zN1 = zN0 + de.hueco; // termina el hueco (y empieza la división)
  const zA0 = zN1 + t; // empieza el pasarruedas
  const zA1 = zA0 + de.arco.largo; // termina el pasarruedas (y empieza el costado delantero)
  const z1 = zA1 + t; // extremo del mueble del lado de la cabina
  // El pasarruedas del 3D tiene que caer justo donde el mueble lo espera: si no, la medida de atrás hasta el pasarruedas no coincide
  if (Math.abs(zA0 - van.archInicio) > 5) {
    ctx.aviso(`El mueble derecho espera el pasarruedas a ${Math.round(zA0)} mm de las puertas de atrás (costado, hueco ${de.hueco} mm y división) y la van lo tiene a ${van.archInicio} mm: medí cuánto hay del borde de atrás del piso hasta el pasarruedas.`);
  }

  // Alturas (y)
  const yArco = de.arco.alto; // cara de abajo del piso de los cajones
  const yPiso = yArco + t; // cara de arriba del piso
  const yViga = de.altoViga; // cara de arriba de la mesada
  const yVigaB = yViga - t; // cara de abajo de la mesada
  const yTope = de.alto - t; // cara de abajo de la tapa de la alacena

  // División entre los dos cajones: al centro de la fila. La alacena de arriba ocupa el lado de atrás (largo de afuera a afuera)
  const zC = zN0 + (zA1 - zN0 - t) / 2;
  const zU = z0 + de.alacena.largo - t;

  ctx.layout.derecho = { xF, zA: z0, zZ: z1, zArco: [zA0, zA1], zHueco: [zN0, zN1], yViga, yHueco: yArco, largo: z1 - z0 };

  const P = (nombre, x, y, z, sx, sy, sz, extra = {}) => ctx.parte({ grupo: G, nombre, mat: 'estructura', x, y, z, sx, sy, sz, ...extra });
  const LST = (nombre, x, y, z, sx, sy, sz) => ctx.parte({ grupo: G, nombre, tipo: 'liston', mat: 'l30x30', x, y, z, sx, sy, sz });
  // Las tapas llevan redondeada solo la esquina del lado del pasillo y de la cabina (las otras caen contra un costado o la pared)
  const R = de.radio;

  // Costados y divisiones (de pie, apoyan en el piso de la van). El de atrás sube hasta arriba por la alacena
  P('Costado trasero', xF, 0, z0, D, de.alto, t);
  P('División del hueco y el pasarruedas', xF, 0, zN1, D, yArco, t);
  P('Costado delantero', xF, 0, zA1, D, yVigaB, t); // llega hasta abajo de la mesada, que lo tapa por arriba

  // Piso de los cajones: tapa el hueco del inodoro y el pasarruedas por arriba
  P('Piso de los cajones (sobre el hueco y el pasarruedas)', xF, yArco, zN0, D, t, zA1 - zN0);
  P('División entre cajones', xF, yPiso, zC, D, yVigaB - yPiso, t);
  // Mesada: la que absorbe la inclinación de la viga de la pared. Corre por encima del costado de la cabina y termina a ras de su cara de afuera
  P('Mesada', xF, yVigaB, zN0, D, t, z1 - zN0, { radio: R, esquinasEn: 'x-z+' });

  // Alacena del lado de atrás, sobre la mesada
  P('División de la alacena', xF, yViga, zU, D, yTope - yViga, t);
  P('Tapa de la alacena', xF, yTope, zN0, D, t, zU + t - zN0, { radio: R, esquinasEn: 'x-z+' }); // cubre también la división
  P('Alacena - fondo', xW - tb, yViga, zN0, tb, yTope - yViga, zU - zN0, { mat: 'fondo' });
  P('Alacena - estante', xF + t + 2, yViga + (yTope - yViga - t) / 2, zN0, xW - tb - (xF + t + 2), t, zU - zN0);

  // Frentes a ras, metidos entre los costados con 2 mm de luz
  const luz = 2;
  const F = (nombre, y0, y1, za, zb, extra = {}) => P(nombre, xF, y0, za + luz, t, y1 - y0, zb - za - 2 * luz, extra);
  // Puerta del pasarruedas: baja sobre su borde de abajo (bisagras de cazoleta en un listón detrás), con dos cintas que la frenan en el ángulo máximo
  const anguloMax = (de.puerta.angulo * Math.PI) / 180;
  const nombrePuerta = 'Puerta del pasarruedas (bisagras abajo)';
  F(nombrePuerta, 5, yArco, zA0, zA1, { bisagraAbajo: true, anguloAbrir: anguloMax });
  F('Frente cajón izquierdo', yPiso + luz, yVigaB - luz, zC + t, zA1);
  F('Frente cajón derecho', yPiso + luz, yVigaB - luz, zN0, zC);
  F('Alacena - puerta', yViga + luz, yTope - luz, zN0, zU);

  // Cajones, se tiran hacia el pasillo (x-). La caja arranca detrás del panel delantero (15 mm), pegado a la cara de atrás del frente
  const yCaj = yPiso + 10;
  const altoCaj = 200;
  const fondoCaj = xW - 10 - (xF + 2 * t);
  const bahias = [
    ['Cajón izquierdo', zC + t, zA1],
    ['Cajón derecho', zN0, zC],
  ];
  for (const [nombre, za, zb] of bahias) {
    const zCaj = za + 13;
    const anchoCaj = zb - za - 26;
    cajon(ctx, { grupo: G, nombre, x: xF + 2 * t, y: yCaj, z: zCaj, ancho: anchoCaj, alto: altoCaj, fondo: fondoCaj, dir: 'x-' });
    // Panel delantero de cada cajón (ancho completo, delante de los laterales); el frente se atornilla a él desde adentro
    P(`${nombre} - delantera`, xF + t, yCaj, zCaj, t, altoCaj, anchoCaj);
  }

  // Listón de las bisagras de la puerta del pasarruedas: entre la división y el costado, detrás de la puerta, a ras de su borde de abajo
  LST('Listón de las bisagras (pasarruedas)', xF + t, 0, zA0, 30, 30, zA1 - zA0);

  // Tabla abatible sobre el costado de la cabina: cuelga plegada contra su cara de afuera, con el borde de arriba pegado a la mesada, y se levanta
  // sobre su borde de arriba hasta quedar horizontal, en línea con la mesada. La sostienen las escuadras plegables
  const Lm = de.mesaAbatible.largo;
  P('Mesada abatible (cuelga contra el costado de la cabina)', xF, yVigaB - Lm, z1, D, Lm, t, { bisagraArriba: 'z+', redondeo: R, esquinasEn: 'y-' });

  // Botones push hacia el pasillo (x-): cajones al centro y puerta cerca del borde libre (la bisagra queda del lado del costado trasero)
  const bt = (nombre, y, z) => ctx.boton({ grupo: G, nombre, eje: 'x-', x: xF, y, z });
  bt('Frente cajón izquierdo', (yPiso + yVigaB) / 2, (zC + t + zA1) / 2);
  bt('Frente cajón derecho', (yPiso + yVigaB) / 2, (zN0 + zC) / 2);
  bt('Alacena - puerta', yViga + 80, zU - luz - 45);
  bt(nombrePuerta, yArco - 45, (zA0 + zA1) / 2); // al centro, cerca del borde de arriba: se tira de ahí

  // Uniones
  ctx.unir(G, 'piso', 3 * D, 'Costados y división al piso de la van');
  ctx.unir(G, 'pared', 2 * de.alto + yArco + yViga, 'Costados, divisiones y mesada a la pared derecha');
  ctx.unir(G, 'pared', zU - zN0, 'Fondo de la alacena a la pared derecha');
  ctx.anclaje(G, 'Piso de la van', 'Escuadras L en los costados y en la división', 6, 'Sellar los agujeros');
  ctx.anclaje(G, 'Pared derecha', 'Escuadras L en los costados, las divisiones y el fondo de la alacena', 8, 'Remache o autoperforante');
  ctx.anclaje(G, 'Viga de la pared', 'La mesada va atornillada a la viga de la van; donde quede luz (hasta unos 20 mm) va una cuña de madera', 4, '');

  // Herrajes
  ctx.herraje(G, 'Bisagra de cazoleta 35 mm', 2, 'Puerta de la alacena x2');
  // Cintas de tope: una punta va en la cara de adentro de la puerta, a 300 mm del borde de abajo; la otra, en la cara de adentro del costado o de la división,
  // a 120 mm de la cara de afuera y 120 mm sobre el borde de abajo de la puerta. Con la puerta abierta al ángulo máximo, la cinta queda tirante
  const aC = 300;
  const uP = 120;
  const hP = 120;
  const cosA = Math.cos(anguloMax);
  const sinA = Math.sin(anguloMax);
  const largoCinta = Math.round(Math.hypot(uP - (t * cosA - aC * sinA), hP - (aC * cosA + t * sinA)));
  ctx.layout.derecho.cinta = { largo: largoCinta, aPuerta: aC, aCostado: [uP, hP], angulo: de.puerta.angulo };
  ctx.herraje(G, 'Bisagra de cazoleta 35 mm (puerta del pasarruedas)', 3, 'Sobre el borde de abajo de la puerta, atornilladas al listón de las bisagras: una a 100 mm de cada punta y una al centro');
  ctx.herraje(
    G,
    'Cinta de tope de la puerta del pasarruedas',
    2,
    `Cinta de nylon o poliéster de 25 mm, ${largoCinta} mm entre tornillos (más el doblez de cada punta). Una punta va en la cara de adentro de la puerta a ${aC} mm del borde de abajo y la otra en la cara de adentro de la división y del costado, a ${uP} mm de la cara de afuera y ${hP} mm sobre el borde de abajo de la puerta. Frena la puerta a ${de.puerta.angulo}° de la vertical`
  );
  ctx.herraje(G, 'Bisagra de piano o de mesa abatible, 350 mm', 1, 'Une la tabla abatible con la cara de afuera del costado de la cabina, por debajo de la mesada');
  ctx.herraje(G, 'Escuadra plegable para mesa abatible (las que ya tiene Marco)', 2, 'Sostienen la tabla abatible levantada, atornilladas a la cara de afuera del costado de la cabina');
  ctx.herraje(G, 'Imán o pestillo para la tabla abatible plegada', 2, 'Para que la tabla no se abra sola al frenar o en un bache');
  ctx.herrajeBotones(G); // un botón push por frente: reemplaza al tirador y al imán
}
