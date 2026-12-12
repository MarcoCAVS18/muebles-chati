// Caja del inodoro: una caja de madera con el inodoro portátil adentro. Cerrada, la tapa es el asiento (con un almohadón);
// abierta, queda parada contra la pared y el inodoro se usa ahí mismo, sentado dentro de la caja.
// Va contra la pared derecha, justo donde termina el pasarruedas derecho, de cara al hueco que deja la sección de la mesa del mueble
// derecho (el inodoro mira hacia -z: las piernas quedan libres entre el mueble derecho y la caja, incluso con la cama extendida).
// La tapa lleva bisagra en el borde de atrás (hacia el mueble trasero), igual que la tapa de secado.

export function inodoro(ctx, G) {
  const { cfg, t } = ctx;
  const { van, equipos: eq, inodoro: ino } = cfg;
  const q = eq.inodoro; // x: ancho del inodoro (a lo ancho de la van), y: alto, z: fondo (hacia z)

  // Medidas de la caja: el inodoro con su luz por lado, más las paredes de madera. Adentro, el alto es el del inodoro con 5 mm de aire
  const sx = q.x + 2 * ino.luz + 2 * t;
  const sz = q.z + 2 * ino.luz + 2 * t;
  const altoInt = q.y + 5;
  const yTapa = t + altoInt; // cara de abajo de la tapa (y de arriba de las paredes)

  // Posición: contra la pared derecha y pegada al final del pasarruedas derecho
  const x0 = van.ancho - sx;
  const z0 = van.archInicio + van.archLargo + ino.sobreArco;

  ctx.layout.inodoro = { x0, z0, sx, sz, alto: yTapa + t, yAsiento: yTapa + t + ino.almohadon, altoInt };

  const P = (nombre, x, y, z, ax, ay, az, extra = {}) => ctx.parte({ grupo: G, nombre, mat: 'estructura', x, y, z, sx: ax, sy: ay, sz: az, ...extra });

  P('Base', x0, 0, z0, sx, t, sz);
  P('Costado izquierdo', x0, t, z0, t, altoInt, sz);
  P('Costado derecho (contra la pared)', x0 + sx - t, t, z0, t, altoInt, sz);
  P('Frente (hacia el hueco del mueble derecho)', x0 + t, t, z0, sx - 2 * t, altoInt, t);
  P('Costado de atrás', x0 + t, t, z0 + sz - t, sx - 2 * t, altoInt, t);
  const tapa = 'Tapa del asiento (bisagra atrás)';
  P(tapa, x0, yTapa, z0, sx, t, sz, { bisagraTecho: 'z+' });

  // Almohadón sobre la tapa: acompaña a la tapa al abrirla
  ctx.deco({
    grupo: G,
    nombre: 'Almohadón del asiento',
    x: x0 + 10,
    y: yTapa + t,
    z: z0 + 10,
    sx: sx - 20,
    sy: ino.almohadon,
    sz: sz - 20,
    color: '#7986cb',
    sobre: tapa,
  });

  // El inodoro, adentro: el ancho a lo ancho de la van y el fondo hacia z
  ctx.equipo({
    grupo: G,
    id: 'inodoro',
    nombre: 'Inodoro portátil Thetford Porta Potti 145',
    x: x0 + t + ino.luz,
    y: t,
    z: z0 + t + ino.luz,
    sx: q.x,
    sy: q.y,
    sz: q.z,
    color: '#eceff1',
    estado: 'Medidas de la caja del producto (427 x 383 x 330 mm): confirmar con el inodoro en la mano',
    nota: 'Dentro de la caja de madera, de cara al hueco del mueble derecho. Se levanta la tapa del asiento y se usa sentado dentro de la caja; se saca hacia arriba para vaciar el tanque de residuos',
  });

  // Uniones
  ctx.unir(G, 'piso', 2 * (sx + sz), 'Base de la caja al piso de la van (escuadras L)');
  ctx.unir(G, 'pared', sz, 'Costado derecho a la pared derecha (escuadras L)');
  ctx.anclaje(G, 'Piso de la van', 'Escuadras L en la base y tornillos al listón del piso', 4, 'Sellar los agujeros');
  ctx.anclaje(G, 'Pared derecha', 'Escuadras L en el costado derecho', 2, 'Remache o autoperforante; la caja es un asiento y no tiene que moverse al frenar');

  // Herrajes
  ctx.herraje(G, 'Bisagra de piano (cortada a 430 mm), tapa del inodoro', 1, 'En el borde de atrás, sobre la cara de arriba de la tapa; abierta pasa de 90°');
  ctx.herraje(G, 'Brazo limitador (compás) para la tapa del inodoro', 1, 'Traba la tapa parada contra la pared: sin él se cierra sola con la persona sentada');
  ctx.herraje(G, 'Almohadón de asiento de 30 mm con funda', 1, `A medida de la tapa: ${Math.round(sx - 20)} x ${Math.round(sz - 20)} mm. Se pega o se ata a la tapa`);
  ctx.herraje(G, 'Tira de goma antideslizante', 1, 'Bajo la base de la caja y en el fondo interior, para que el inodoro no resbale ni haga ruido');
}
