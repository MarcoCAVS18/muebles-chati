// Piezas que se cortan al final, a medida, contra lo que ya está armado. La estructura (costados, divisores, bases, estantes, marcos, cajas)
// se corta primero, con las medidas del modelo; estas piezas dependen de cómo quedó la estructura en la realidad, así que se miden y se cortan
// después. Cada una lleva { momento, margen: [largo, ancho] en mm de sobra para recortar, medir: qué medir y cómo }.
//   momento 'frentes': con los marcos pegados y las cajas armadas, antes de colgar puertas y frentes
//   momento 'van':     con el mueble fijado en la van, antes de poner la tapa
// El plano de placas guarda lugar para la pieza en bruto (medida del modelo más el margen).
const r0 = (n) => Math.round(n);
// Ancho y alto de una plancha vertical (de frente o de costado) y largo y fondo de una horizontal, en el orden en que se miden
const vertical = (p) => (p.sz <= p.sx && p.sz <= p.sy ? { ancho: p.sx, alto: p.sy } : { ancho: p.sz, alto: p.sy });
const mv = (p) => {
  const v = vertical(p);
  return `${r0(v.ancho)} mm de ancho x ${r0(v.alto)} mm de alto`;
};
const mh = (p) => `${r0(p.sx)} mm de largo x ${r0(p.sz)} mm de fondo`;

export const MOMENTOS = {
  frentes: 'Con los marcos pegados y las cajas armadas, antes de colgar puertas y frentes',
  van: 'Con el mueble fijado en la van, antes de poner la tapa',
};

const REGLAS = [
  {
    re: /^Tapa \(un solo tablero\)$/,
    momento: 'van',
    margen: [20, 10],
    medir: (p) =>
      `Cortala con el mueble ya fijado en la van. Medí de pared a pared y del frente al mamparo (en las dos puntas, por si no es paralelo) y dónde caen la muesca, el fregadero y la heladera. El modelo da ${mh(p)}: cortala en bruto con 20 mm más de largo y 10 mm más de fondo, apoyala, marcá el borde contra las paredes con un lápiz y recortá. Recién después calá la muesca y los aparatos.`,
  },
  {
    re: /^Tapa de secado \(/,
    momento: 'van',
    margen: [0, 0],
    medir: (p) =>
      `Sale de la muesca de la tapa: cortala cuando la tapa ya está recortada y puesta, achicando la pieza 2 mm por cada lado y 2 mm atrás para dejar la luz. El modelo da ${mh(p)}.`,
  },
  {
    re: /^Tabla de respaldo/,
    momento: 'van',
    margen: [0, 0],
    medir: (p) =>
      `Con la tapa puesta, medí del divisor 1 a la pared derecha (el largo) y hasta dónde llega el plano de los asientos, para dejar 10 mm de aire. El modelo da ${r0(p.sx)} mm de largo x ${r0(p.sy)} mm de alto.`,
  },
  {
    re: /^Frente fijo del eléctrico/,
    momento: 'frentes',
    margen: [0, 0],
    medir: (p) =>
      `Medí el hueco real entre los montantes ya pegados (ancho) y de la base a la tapa (alto), en tres puntos, y quedate con la menor. Es una plancha fija: va del tamaño del hueco. El modelo da ${mv(p)}.`,
  },
  {
    re: /^Frente cocina - plancha fija/,
    momento: 'frentes',
    margen: [0, 0],
    medir: (p) =>
      `Medí el hueco real entre el montante izquierdo y el borde de la puerta de la bahía (ancho) y de la base al frente del cajón de cubiertos (alto), en tres puntos, y quedate con la menor. Va del tamaño del hueco. El modelo da ${mv(p)}.`,
  },
  {
    re: /^Frente agua - plancha con calado/,
    momento: 'frentes',
    margen: [0, 0],
    medir: (p) =>
      `Con la caja armada, medí el hueco real entre el divisor 2 y el costado derecho (ancho) y de la base a la tapa (alto), en tres puntos, y quedate con la menor. Es una plancha fija: va del tamaño del hueco, con el calado de la puerta de servicio. El modelo da ${mv(p)}.`,
  },
  {
    re: /^Frente cajón/,
    momento: 'frentes',
    margen: [0, 0],
    medir: (p) =>
      `Con el marco pegado y la caja del cajón ya colgada, medí el hueco real del frente en tres puntos y quedate con la menor. El frente va 2 mm más chico por cada lado. El modelo da ${mv(p)}.`,
  },
  {
    re: /^(Puerta de servicio|Puerta lateral|Puerta de la bahía)/,
    momento: 'frentes',
    margen: [0, 0],
    medir: (p) =>
      `Con el marco pegado (o la plancha del frente, en la de servicio), medí el hueco real de la puerta en tres puntos y quedate con la menor. La puerta va 2 mm más chica por cada lado. El modelo da ${mv(p)}.`,
  },
];

// Marca las piezas del mueble trasero que se cortan a medida. Se llama una sola vez, con todas las piezas ya creadas
export function marcarAMedida(partes) {
  for (const p of partes) {
    if (p.grupo !== 'Mueble trasero') continue;
    const r = REGLAS.find((x) => x.re.test(p.nombre));
    if (r) p.aMedida = { momento: r.momento, margen: r.margen, medir: r.medir(p) };
  }
}
