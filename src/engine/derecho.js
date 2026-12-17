// Mueble derecho: un mueble alto contra la pared derecha que tapa el pasarruedas derecho.
// De atrás hacia adelante y abajo: el pasarruedas (con un frente ciego), un hueco libre para el inodoro y, encima, una fila de dos cajones.
// Arriba de la viga: a la izquierda (hacia atrás) un hueco abierto poco profundo y a la derecha una alacena con puerta de bisagras.
// No lleva panel contra la pared: la pared de la van es el fondo. Los costados y las divisiones apoyan en el piso de la van.
// La viga de la pared de la van baja unos 20 mm hacia un lado: el mueble lleva su propia viga nivelada, a la altura de la parte más baja.
import { cajon } from './cajon.js';

export function derecho(ctx, G) {
  const { cfg, t, tb } = ctx;
  const { van, derecho: de } = cfg;

  const D = de.profundidad;
  const xF = van.ancho - D; // frente hacia el pasillo
  const xW = van.ancho; // pared derecha

  // A lo largo de la van (z): costado trasero, pasarruedas, división, hueco del inodoro y costado delantero
  const z0 = van.archInicio - t; // cara de atrás del costado trasero: el pasarruedas empieza justo después
  const zA0 = z0 + t; // empieza el pasarruedas
  const zA1 = zA0 + de.arco.largo; // termina el pasarruedas (y empieza la división)
  const zN0 = zA1 + t; // empieza el hueco del inodoro
  const zN1 = zN0 + de.hueco; // termina el hueco (y empieza el costado delantero)
  const z1 = zN1 + t; // extremo delantero del mueble

  // Alturas (y)
  const yArco = de.arco.alto; // cara de abajo del piso de los cajones
  const yPiso = yArco + t; // cara de arriba del piso
  const yViga = de.altoViga; // cara de arriba de la viga nivelada
  const yVigaB = yViga - t; // cara de abajo de la viga
  const yTope = de.alto - t; // cara de abajo de las tapas

  // División entre los dos cajones: al centro de la fila. Y división de arriba: cierra el hueco abierto (largo de afuera a afuera)
  const zC = zA0 + (zN1 - zA0 - t) / 2;
  const zU = z0 + de.abierto.largo - t;
  const fondoAb = de.abierto.fondo;

  ctx.layout.derecho = { xF, zA: z0, zZ: z1, zArco: [zA0, zA1], zHueco: [zN0, zN1], yViga, yHueco: yArco, largo: z1 - z0 };

  const P = (nombre, x, y, z, sx, sy, sz, mat = 'estructura') => ctx.parte({ grupo: G, nombre, mat, x, y, z, sx, sy, sz });

  // Costados y divisiones (de pie, apoyan en el piso de la van)
  P('Costado trasero (bajo)', xF, 0, z0, D, yViga, t);
  P('Costado trasero (hueco abierto)', xF, yViga, z0, fondoAb, de.alto - yViga, t);
  P('División del pasarruedas y el hueco', xF, 0, zA1, D, yArco, t);
  P('Costado delantero', xF, 0, zN1, D, de.alto, t);

  // Piso de los cajones: tapa el pasarruedas y el hueco del inodoro por arriba
  P('Piso de los cajones (sobre el pasarruedas)', xF, yArco, zA0, D, t, zN1 - zA0);
  P('División entre cajones', xF, yPiso, zC, D, yVigaB - yPiso, t);
  // Viga nivelada: la que absorbe la inclinación de la viga de la pared
  P('Viga nivelada', xF, yVigaB, zA0, D, t, zN1 - zA0);

  // Parte de arriba: el hueco abierto (izquierda) y la alacena (derecha)
  P('División de la alacena', xF, yViga, zU, D, yTope - yViga, t);
  P('Tapa del hueco abierto', xF, yTope, zA0, fondoAb, t, zU - zA0);
  P('Tapa de la alacena', xF, yTope, zU + t, D, t, zN1 - zU - t);
  P('Hueco abierto - fondo', xF + fondoAb - tb, yViga, zA0, tb, yTope - yViga, zU - zA0, 'fondo');
  P('Alacena - fondo', xW - tb, yViga, zU + t, tb, yTope - yViga, zN1 - zU - t, 'fondo');
  P('Alacena - estante', xF + t + 2, yViga + (yTope - yViga - t) / 2, zU + t, xW - tb - (xF + t + 2), t, zN1 - zU - t);

  // Frentes a ras, metidos entre los costados con 2 mm de luz
  const luz = 2;
  const F = (nombre, y0, y1, za, zb) => P(nombre, xF, y0, za + luz, t, y1 - y0, zb - za - 2 * luz);
  F('Frente ciego (tapa el pasarruedas)', 5, yArco, zA0, zA1);
  F('Frente cajón izquierdo', yPiso + luz, yVigaB - luz, zA0, zC);
  F('Frente cajón derecho', yPiso + luz, yVigaB - luz, zC + t, zN1);
  F('Alacena - puerta', yViga + luz, yTope - luz, zU + t, zN1);

  // Cajones, se tiran hacia el pasillo (x-). La caja arranca detrás del panel delantero (15 mm), pegado a la cara de atrás del frente
  const yCaj = yPiso + 10;
  const altoCaj = 200;
  const fondoCaj = xW - 10 - (xF + 2 * t);
  const bahias = [
    ['Cajón izquierdo', zA0, zC],
    ['Cajón derecho', zC + t, zN1],
  ];
  for (const [nombre, za, zb] of bahias) {
    const zCaj = za + 13;
    const anchoCaj = zb - za - 26;
    cajon(ctx, { grupo: G, nombre, x: xF + 2 * t, y: yCaj, z: zCaj, ancho: anchoCaj, alto: altoCaj, fondo: fondoCaj, dir: 'x-' });
    // Panel delantero de cada cajón (ancho completo, delante de los laterales); el frente se atornilla a él desde adentro
    P(`${nombre} - delantera`, xF + t, yCaj, zCaj, t, altoCaj, anchoCaj);
  }

  // Botones push hacia el pasillo (x-): cajones al centro y puerta cerca del borde libre (la bisagra queda del lado del costado delantero)
  const bt = (nombre, y, z) => ctx.boton({ grupo: G, nombre, eje: 'x-', x: xF, y, z });
  bt('Frente cajón izquierdo', (yPiso + yVigaB) / 2, (zA0 + zC) / 2);
  bt('Frente cajón derecho', (yPiso + yVigaB) / 2, (zC + t + zN1) / 2);
  bt('Alacena - puerta', yViga + 80, zU + t + luz + 45);

  // Uniones
  ctx.unir(G, 'piso', 3 * D, 'Costados y división al piso de la van');
  ctx.unir(G, 'pared', 2 * (de.alto + yArco) + yViga, 'Costados, divisiones y viga a la pared derecha');
  ctx.unir(G, 'pared', zN1 - zU - t, 'Fondo de la alacena a la pared derecha');
  ctx.anclaje(G, 'Piso de la van', 'Escuadras L en los costados y en la división', 6, 'Sellar los agujeros');
  ctx.anclaje(G, 'Pared derecha', 'Escuadras L en los costados, las divisiones y el fondo de la alacena', 8, 'Remache o autoperforante');
  ctx.anclaje(G, 'Viga de la pared', 'La viga nivelada va atornillada a la viga de la van; donde quede luz (hasta unos 20 mm) va una cuña de madera', 4, '');

  // Herrajes
  ctx.herraje(G, 'Bisagra de cazoleta 35 mm', 2, 'Puerta de la alacena x2');
  ctx.herrajeBotones(G); // un botón push por frente: reemplaza al tirador y al imán
}
