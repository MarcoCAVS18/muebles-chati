// Madera que ya está comprada y cortada: se muestra de otro color en el 3D (botón «Lo que tenemos y lo que falta»).
// Es la lista inicial; se puede cambiar desde la tarjeta de cada pieza (casilla «Ya la tenemos») y se guarda en la nube.
// Las piezas que salen de otra (las varillas móviles salen de las ranuras de su placa) cuentan como que ya están si la
// pieza de la que salen ya está.
// Sube cada vez que se agregan maderas a la lista inicial: un guardado de una versión anterior las recibe una sola vez.
export const STOCK_VERSION = 3;

// Sube cuando cambia la numeración de las piezas (los ids que guarda el proyecto, como los colores pastel, dejan de coincidir).
// 2: las tres tapas del mueble trasero pasan a ser una sola (TRA-14) y la madera de 5 mm del pasarruedas es CAM-33.
// 3: el cajón de bidones se reemplaza por el piso deslizante, los topes y la tapa abatible (TRA-45 a 48 son piezas nuevas, TRA-62 desaparece
//    y las tres maderas de después se corren un lugar).
// 4: el frente de la sección eléctrica pasa a ser una sola plancha (TRA-17): se van TRA-18, 19 y 20 y las maderas de después se corren tres lugares.
// 5: el guardado del anafe y los dos cajones de cocina se reemplazan por el nido abierto del anafe: un solo cajón de cubiertos, una plancha fija
//    y un travesaño en el frente, más las dos alas de la tapa de secado y sus dos listones (TRA-51 a 54, antes de la tabla de respaldo).
// 6: las dos alas de la tapa de secado pasan a ser una sola plancha (TRA-51): los dos listones son TRA-52 y 53 y la tabla de respaldo, TRA-54.
// 7: las dos bases (TRA-04 y 05) pasan a ser una sola base (TRA-04) y los dos fondos (TRA-03 y 41) una sola plancha (TRA-03): las maderas
//    entre la base y el fondo viejo se corren un lugar y las de después, dos.
// 8: se saca el cajón bajo el fregadero (su caja, TRA-36 a 39, y su delantera, TRA-47) y su frente pasa a ser una puerta (sigue TRA-26): las
//    vigas del piso son TRA-36 a 41 y las maderas de después se corren cuatro lugares, o cinco las que van detrás de la delantera.
// 9: se saca el estante sobre los bidones (TRA-12), la puerta de los bidones (TRA-24) y el travesaño de abajo (TRA-25): el frente del agua pasa a ser una plancha fija
//    (TRA-23) y una puerta de servicio (TRA-24, la de abajo del fregadero que era TRA-26). Las maderas de después se corren uno o dos lugares.
// 10: el frente del agua (dos montantes, plancha fija y travesaño: TRA-21 a 23 y 25) pasa a ser una sola plancha con calado (TRA-21) y la puerta de servicio es TRA-22:
//     las maderas de después se corren tres lugares.
// 11: la plancha fija de abajo del cajón de la cocina (TRA-18) pasa a ser angosta y entra la puerta de la bahía de cables (TRA-21): las maderas de después suben un lugar.
// 12: se saca la sección de la mesa del mueble derecho (el módulo de la puerta, con su costado, base, estante, tapa, frente y puerta, y la mesa plegable):
//     las maderas de después se corren hacia atrás (DER-04 a 42 pasan a ser menos). Entra la caja del inodoro, con ids propios (INO-xx).
// 14: se rehace el mueble derecho (tapa el pasarruedas: hueco del inodoro atrás, dos cajones, mesada y alacena atrás) y se saca la caja del inodoro:
//     ninguna madera vieja del derecho (DER-xx) ni de la caja (INO-xx) corresponde a una nueva, así que se descartan.
export const IDS_VERSION = 14;
// Sube cuando cambia un valor por defecto del diseño que un guardado viejo no debería conservar.
// 2: el mueble trasero pasa a llevar siempre el fondo inclinado (se puede volver a apagar y el guardado lo respeta).
// 3: la tabla de respaldo del mueble trasero baja de 30 a 20 cm de alto.
// 4: con la cama colocada, la sección eléctrica del mueble trasero pasa de 570 a 500 mm de profundidad.
// 5: el bidón mide 190 mm de grosor (medido) y los bidones salen de costado por una tapa abatible, sin cajón.
// 6: medidas reales del mueble trasero (costado TRA-01 de 744 mm, fondo medido, heladera, batería, fregadero, anafe y bidón).
// 8: el mueble derecho se rehace (350 mm de fondo, 1220 de largo, 1250 de alto, hueco del inodoro atrás): un guardado viejo pasa a la config nueva y se van la mesa plegable y la caja del inodoro.
export const DISENO_VERSION = 8;
// Pasa un id guardado con la numeración anterior a la actual (desde = IDS_VERSION con la que se guardó); devuelve null si esa pieza ya no existe.
export function idMigrado(id, desde = 1) {
  const m = /^(TRA|CAM|DER|INO)-(\d+)$/.exec(id);
  if (!m) return id;
  if (m[1] === 'INO') return null;
  let n = Number(m[2]);
  const con = (pref, k) => `${pref}-${String(k).padStart(2, '0')}`;
  if (m[1] === 'DER') {
    if (desde < 14) return null;
    // 11 a 12: se va la sección de la mesa. DER-04 (costado de pared delantero), 05 (costado delantero), 08 (base delantera), 12 (estante de la puerta),
    // 14 (tapa del módulo), 22 a 25 (frente y puerta del módulo) y 42 (mesa plegable) desaparecen; el resto se corre
    if (desde < 12) {
      if ([4, 5, 8, 12, 14, 22, 23, 24, 25, 42].includes(n)) return null;
      if (n === 6 || n === 7) n -= 2;
      else if (n >= 9 && n <= 11) n -= 3;
      else if (n === 13) n = 9;
      else if (n >= 15 && n <= 21) n -= 5;
      else if (n >= 26 && n <= 41) n -= 9;
    }
    return con('DER', n);
  }
  if (m[1] === 'TRA') {
    // 1 a 2: las tres tapas pasan a ser una (se van TRA-15 y 16)
    if (desde < 2) {
      if (n === 15 || n === 16) return null;
      if (n > 16) n -= 2;
    }
    // 2 a 3: la caja del cajón de bidones (TRA-45 a 48) pasa a ser otras piezas y se va su delantera (TRA-62)
    if (desde < 3) {
      if (n === 62 || (n >= 45 && n <= 48)) return null;
      if (n > 62) n -= 1;
    }
    // 3 a 4: el frente eléctrico (TRA-17 a 20: dos frentes fijos, el tablero y el travesaño) pasa a ser una sola plancha, TRA-17
    if (desde < 4) {
      if (n >= 18 && n <= 20) return null;
      if (n > 20) n -= 3;
    }
    // 4 a 5: el frente de la cocina pasa de 10 piezas (guardado con su puerta y dos cajones) a 5 (montantes, plancha fija, frente del cajón de
    // cubiertos y travesaño del anafe), el segundo cajón de cocina se va con su caja y su delantera, y entran las alas y los listones antes de la tabla de respaldo
    if (desde < 5) {
      if (n >= 20 && n <= 23) return null; // puerta y travesaño del guardado, montantes de la cocina
      if (n === 24) n = 21; // el frente del cajón de abajo es el del cajón de cubiertos
      else if (n >= 25 && n <= 27) return null; // travesaño, frente del segundo cajón y travesaño de arriba
      else if (n >= 28 && n <= 37) n -= 5; // marco del agua, tapa de los bidones... y la caja del cajón de abajo
      else if (n >= 38 && n <= 41) return null; // la caja del segundo cajón de cocina
      else if (n >= 42 && n <= 57) n -= 9; // bidones, cajón del fregadero, fondo, apoyos y delantera del cajón de abajo
      else if (n === 58) return null; // delantera del segundo cajón
      else if (n === 61) n = 55; // la tabla de respaldo sube a TRA-55: las alas y los listones van antes
      else if (n >= 59) n -= 10; // delantera del fregadero y puerta lateral
    }
    // 5 a 6: las dos alas de la tapa de secado (TRA-51 y 52) pasan a ser una sola plancha, TRA-51; los listones y la tabla de respaldo suben un lugar
    if (desde < 6) {
      if (n === 52) n = 51;
      else if (n >= 53 && n <= 55) n -= 1;
    }
    // 6 a 7: una sola base (la de la cocina, TRA-05, se junta con la del eléctrico, TRA-04) y un solo fondo (el de la cocina, TRA-41, se junta
    // con el del eléctrico, TRA-03); las maderas de entre medio se corren un lugar y las de después del fondo viejo, dos
    if (desde < 7) {
      if (n === 5) n = 4;
      else if (n === 41) n = 3;
      else if (n >= 6 && n <= 40) n -= 1;
      else if (n >= 42) n -= 2;
    }
    // 7 a 8: se va el cajón bajo el fregadero (la caja, TRA-36 a 39, y su delantera, TRA-47)
    if (desde < 8) {
      if ((n >= 36 && n <= 39) || n === 47) return null;
      if (n >= 40 && n <= 46) n -= 4;
      else if (n >= 48) n -= 5;
    }
    // 8 a 9: se van el estante sobre los bidones (TRA-12), la puerta de los bidones (TRA-24) y el travesaño de abajo del frente del agua (TRA-25);
    // la puerta de servicio (antes bajo el fregadero, TRA-26) y el travesaño de arriba suben dos lugares y entra la plancha fija del agua (TRA-23)
    if (desde < 9) {
      if (n === 12 || n === 24 || n === 25) return null;
      if (n >= 13 && n <= 23) n -= 1;
      else if (n >= 26) n -= 2;
    }
    // 9 a 10: el frente del agua (montantes TRA-21 y 22, plancha fija TRA-23 y travesaño TRA-25) pasa a ser una sola plancha con calado, TRA-21; la
    // puerta de servicio (TRA-24) pasa a TRA-22 y las maderas de después suben tres lugares
    if (desde < 10) {
      if (n >= 21 && n <= 23) n = 21;
      else if (n === 24) n = 22;
      else if (n === 25) n = 21;
      else if (n >= 26) n -= 3;
    }
    // 10 a 11: entra la puerta de la bahía de cables (TRA-21), detrás del travesaño del anafe (TRA-20)
    if (desde < 11) {
      if (n >= 21) n += 1;
    }
    return con('TRA', n);
  }
  return desde < 2 && n >= 33 ? con('CAM', n + 1) : id;
}
export const TENEMOS_INICIAL = [
  'CAM-01', 'CAM-02', 'CAM-03', 'CAM-04', 'CAM-05', 'CAM-06', 'CAM-07',
  // Listones de 30x30 (14) y de 45x45 (4): todos cortados
  'CAM-11', 'CAM-13', 'CAM-15', 'CAM-16', 'CAM-17', 'CAM-18', 'CAM-19',
  'CAM-20', 'CAM-21', 'CAM-22', 'CAM-23',
  'CAM-24', 'CAM-25', 'CAM-26', 'CAM-27', 'CAM-28', 'CAM-29', 'CAM-30',
  'CAM-31', 'CAM-32',
  // Cama terminada: las tres puertas ya están (las varillas, CAM-08 y 09, cuentan por salir de las placas). Falta solo la madera
  // de 5 mm sobre el pasarruedas izquierdo (CAM-33), que es nueva.
  'CAM-10', 'CAM-12', 'CAM-14',
];
