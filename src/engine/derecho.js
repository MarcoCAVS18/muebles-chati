// Mueble derecho: un mueble contra la pared derecha que tapa el pasarruedas derecho.
// Mirándolo de frente, de derecha a izquierda (de las puertas de atrás hacia la cabina): el hueco libre del inodoro y el pasarruedas (con un frente ciego).
// Arriba de los dos va una fila de dos cajones y, encima, la mesada. Solo del lado derecho (atrás), arriba de la mesada, va una alacena con puerta.
// Del lado izquierdo (cabina) no hay nada arriba de la mesada, y la sección de abajo (el pasarruedas) todavía no tiene uso.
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

  const P = (nombre, x, y, z, sx, sy, sz, mat = 'estructura') => ctx.parte({ grupo: G, nombre, mat, x, y, z, sx, sy, sz });

  // Costados y divisiones (de pie, apoyan en el piso de la van). El de atrás sube hasta arriba por la alacena
  P('Costado trasero', xF, 0, z0, D, de.alto, t);
  P('División del hueco y el pasarruedas', xF, 0, zN1, D, yArco, t);
  P('Costado delantero', xF, 0, zA1, D, yViga, t);

  // Piso de los cajones: tapa el hueco del inodoro y el pasarruedas por arriba
  P('Piso de los cajones (sobre el hueco y el pasarruedas)', xF, yArco, zN0, D, t, zA1 - zN0);
  P('División entre cajones', xF, yPiso, zC, D, yVigaB - yPiso, t);
  // Mesada: la que absorbe la inclinación de la viga de la pared
  P('Mesada', xF, yVigaB, zN0, D, t, zA1 - zN0);

  // Alacena del lado de atrás, sobre la mesada
  P('División de la alacena', xF, yViga, zU, D, yTope - yViga, t);
  P('Tapa de la alacena', xF, yTope, zN0, D, t, zU - zN0);
  P('Alacena - fondo', xW - tb, yViga, zN0, tb, yTope - yViga, zU - zN0, 'fondo');
  P('Alacena - estante', xF + t + 2, yViga + (yTope - yViga - t) / 2, zN0, xW - tb - (xF + t + 2), t, zU - zN0);

  // Frentes a ras, metidos entre los costados con 2 mm de luz
  const luz = 2;
  const F = (nombre, y0, y1, za, zb) => P(nombre, xF, y0, za + luz, t, y1 - y0, zb - za - 2 * luz);
  F('Frente ciego (tapa el pasarruedas)', 5, yArco, zA0, zA1);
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

  // Botones push hacia el pasillo (x-): cajones al centro y puerta cerca del borde libre (la bisagra queda del lado del costado trasero)
  const bt = (nombre, y, z) => ctx.boton({ grupo: G, nombre, eje: 'x-', x: xF, y, z });
  bt('Frente cajón izquierdo', (yPiso + yVigaB) / 2, (zC + t + zA1) / 2);
  bt('Frente cajón derecho', (yPiso + yVigaB) / 2, (zN0 + zC) / 2);
  bt('Alacena - puerta', yViga + 80, zU - luz - 45);

  // Uniones
  ctx.unir(G, 'piso', 3 * D, 'Costados y división al piso de la van');
  ctx.unir(G, 'pared', 2 * de.alto + yArco + yViga, 'Costados, divisiones y mesada a la pared derecha');
  ctx.unir(G, 'pared', zU - zN0, 'Fondo de la alacena a la pared derecha');
  ctx.anclaje(G, 'Piso de la van', 'Escuadras L en los costados y en la división', 6, 'Sellar los agujeros');
  ctx.anclaje(G, 'Pared derecha', 'Escuadras L en los costados, las divisiones y el fondo de la alacena', 8, 'Remache o autoperforante');
  ctx.anclaje(G, 'Viga de la pared', 'La mesada va atornillada a la viga de la van; donde quede luz (hasta unos 20 mm) va una cuña de madera', 4, '');

  // Herrajes
  ctx.herraje(G, 'Bisagra de cazoleta 35 mm', 2, 'Puerta de la alacena x2');
  ctx.herrajeBotones(G); // un botón push por frente: reemplaza al tirador y al imán
}
