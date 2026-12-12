import React from 'react';
import { useTranslation } from 'react-i18next';

export function leer(obj, ruta) {
  return ruta.split('.').reduce((o, k) => o[k], obj);
}

export function escribir(obj, ruta, valor) {
  const copia = structuredClone(obj);
  const claves = ruta.split('.');
  let o = copia;
  for (let i = 0; i < claves.length - 1; i++) o = o[claves[i]];
  o[claves[claves.length - 1]] = valor;
  return copia;
}

// El texto en español que traen los campos es el de respaldo: lo que se ve sale de las traducciones (secciones.* y campos.*)
export function Seccion({ clave, titulo, campos, cfg, cambiar }) {
  const { t } = useTranslation();
  return (
    <fieldset>
      <legend>{t(`secciones.${clave}`, { defaultValue: titulo })}</legend>
      {campos.map((c) => (
        <label key={c.ruta} className="campo">
          <span>{t(`campos.${c.ruta}`, { defaultValue: c.etiqueta })}</span>
          {c.tipo === 'check' ? (
            <input
              type="checkbox"
              checked={leer(cfg, c.ruta)}
              onChange={(e) => cambiar(c.ruta, e.target.checked)}
            />
          ) : (
            <input
              type="number"
              step={c.paso || 1}
              value={leer(cfg, c.ruta)}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (!Number.isNaN(v)) cambiar(c.ruta, v);
              }}
            />
          )}
        </label>
      ))}
    </fieldset>
  );
}

export const SECCIONES_CFG = [
  {
    clave: 'vehiculo',
    titulo: 'Vehículo (mm)',
    campos: [
      { ruta: 'van.ancho', etiqueta: 'Ancho de piso' },
      { ruta: 'van.largo', etiqueta: 'Largo de piso' },
      { ruta: 'van.alto', etiqueta: 'Alto de pared' },
      { ruta: 'van.altoCentro', etiqueta: 'Alto en el centro del techo' },
      { ruta: 'van.margenTrasero', etiqueta: 'Margen trasero (baúl)' },
      { ruta: 'van.archInicio', etiqueta: 'Pasarruedas: inicio desde atrás' },
      { ruta: 'van.archLargo', etiqueta: 'Pasarruedas: largo' },
      { ruta: 'van.archIntrusion', etiqueta: 'Pasarruedas: entra' },
      { ruta: 'van.archAlto', etiqueta: 'Pasarruedas derecho: alto' },
      { ruta: 'van.archAltoIzq', etiqueta: 'Pasarruedas izquierdo: alto (con su tapa)' },
      { ruta: 'van.puertaLateral.largo', etiqueta: 'Puerta lateral: largo' },
      { ruta: 'van.puertaLateral.vigas', etiqueta: 'Vigas sin aislar (antes de la puerta)' },
      { ruta: 'van.puertaLateral.desdeMamparo', etiqueta: 'Puerta lateral: distancia a la mampara' },
    ],
  },
  {
    clave: 'materiales',
    titulo: 'Materiales',
    campos: [
      { ruta: 'materiales.estructura.t', etiqueta: 'Placa estructura (mm)' },
      { ruta: 'materiales.fondo.t', etiqueta: 'Placa fondos (mm)' },
      { ruta: 'materiales.medio.t', etiqueta: 'Placa del mueble trasero: fondos y cajones (mm)' },
      { ruta: 'materiales.fina.t', etiqueta: 'Madera sobre el pasarruedas izquierdo (mm)' },
      { ruta: 'materiales.estructura.hojaL', etiqueta: 'Hoja: largo' },
      { ruta: 'materiales.estructura.hojaA', etiqueta: 'Hoja: ancho' },
      { ruta: 'corte.kerf', etiqueta: 'Corte de sierra (mm)' },
      { ruta: 'corte.recorte', etiqueta: 'Recorte de borde (mm)' },
      { ruta: 'corte.rotar', etiqueta: 'Permitir rotar piezas', tipo: 'check' },
    ],
  },
  {
    clave: 'trasero',
    titulo: 'Mueble trasero (cruzado)',
    campos: [
      { ruta: 'trasero.ancho', etiqueta: 'Ancho total' },
      { ruta: 'trasero.profundidad', etiqueta: 'Profundidad (cocina y agua)' },
      { ruta: 'trasero.profundidadL', etiqueta: 'Profundidad de la sección eléctrica' },
      { ruta: 'trasero.alto', etiqueta: 'Alto' },
      { ruta: 'trasero.zocalo', etiqueta: 'Zócalo' },
      { ruta: 'trasero.divisor1', etiqueta: 'Fin del eléctrico (x)' },
      { ruta: 'trasero.divisor2', etiqueta: 'Fin de la cocina (x)' },
      { ruta: 'trasero.fondoInclinado', etiqueta: 'Fondo inclinado (sigue la separación y los asientos)', tipo: 'check' },
      { ruta: 'trasero.aireFondo', etiqueta: 'Aire del fondo inclinado (mm)' },
      { ruta: 'trasero.respaldoAlto', etiqueta: 'Tabla de respaldo: alto sobre la tapa (0 = sin tabla)' },
      { ruta: 'trasero.respaldoAire', etiqueta: 'Tabla de respaldo: aire contra los asientos (mm)' },
    ],
  },
  {
    clave: 'cama',
    titulo: 'Cama extensible',
    campos: [
      { ruta: 'cama.ancho', etiqueta: 'Ancho cerrada' },
      { ruta: 'cama.extension', etiqueta: 'Cuánto se agranda' },
      { ruta: 'cama.radio', etiqueta: 'Radio de esquinas' },
      { ruta: 'cama.largo', etiqueta: 'Largo (180 cm, de pared a pared del mueble trasero)' },
      { ruta: 'cama.plataforma', etiqueta: 'Altura de la plataforma (pasarruedas + madera + placa)' },
      { ruta: 'cama.largoCabecera', etiqueta: 'Largo del módulo de la cabecera' },
      { ruta: 'cama.baseReforzada', etiqueta: 'Base reforzada (marcos de piso y postes verticales)', tipo: 'check' },
      { ruta: 'cama.varillasPie', etiqueta: 'Varillas del módulo del pie' },
      { ruta: 'cama.varillasCabecera', etiqueta: 'Varillas del módulo de la cabecera' },
      { ruta: 'cama.ranura.ancho', etiqueta: 'Ancho de cada ranura (0 = repartir en la bahía)' },
      { ruta: 'cama.ranura.dedo', etiqueta: 'Dedo fijo respecto de la ranura (1 = igual)' },
      { ruta: 'cama.ranura.radio', etiqueta: 'Ranuras: radio del fondo' },
      { ruta: 'cama.lomo', etiqueta: 'Lomo fijo (contra la pared)' },
      { ruta: 'cama.lomoMovil', etiqueta: 'Lomo móvil (lado del pasillo)' },
      { ruta: 'cama.alturaCorredera', etiqueta: 'Alto máximo de las correderas' },
      { ruta: 'cama.ventana.radio', etiqueta: 'Ventanas: radio de esquinas' },
      { ruta: 'cama.ventana.zocalo', etiqueta: 'Ventanas: madera abajo' },
      { ruta: 'cama.ventana.cabezal', etiqueta: 'Ventanas: madera arriba' },
      { ruta: 'cama.ventana.margen', etiqueta: 'Ventanas: margen a los lados' },
    ],
  },
  {
    clave: 'derecho',
    titulo: 'Mueble derecho',
    campos: [
      { ruta: 'derecho.profundidad', etiqueta: 'Profundidad' },
      { ruta: 'derecho.largo', etiqueta: 'Largo total' },
      { ruta: 'derecho.largoCajones', etiqueta: 'Largo módulo de cajones' },
      { ruta: 'derecho.altoCajones', etiqueta: 'Altura de la mesada' },
      { ruta: 'derecho.altoPuerta', etiqueta: 'Altura módulo de la mesa' },
      { ruta: 'derecho.alacena.profundidad', etiqueta: 'Alacena: profundidad' },
      { ruta: 'derecho.alacena.base', etiqueta: 'Alacena: altura de la base' },
      { ruta: 'derecho.alacena.alto', etiqueta: 'Alacena: alto' },
      { ruta: 'mesa.ancho', etiqueta: 'Mesa plegable: ancho' },
      { ruta: 'derecho.moduloMesa', etiqueta: 'Con la sección de la mesa (módulo de la puerta y mesa plegable)', tipo: 'check' },
    ],
  },
  {
    clave: 'inodoro',
    titulo: 'Caja del inodoro',
    campos: [
      { ruta: 'inodoro.luz', etiqueta: 'Aire entre el inodoro y la caja, por lado' },
      { ruta: 'inodoro.almohadon', etiqueta: 'Grosor del almohadón del asiento' },
      { ruta: 'inodoro.sobreArco', etiqueta: 'Separación del final del pasarruedas' },
      { ruta: 'equipos.inodoro.x', etiqueta: 'Inodoro: ancho' },
      { ruta: 'equipos.inodoro.y', etiqueta: 'Inodoro: alto' },
      { ruta: 'equipos.inodoro.z', etiqueta: 'Inodoro: fondo' },
    ],
  },
  {
    clave: 'equipos',
    titulo: 'Equipos (estimados)',
    campos: [
      { ruta: 'equipos.bateria.x', etiqueta: 'Batería 150 Ah: largo' },
      { ruta: 'equipos.bateria.y', etiqueta: 'Batería 150 Ah: alto' },
      { ruta: 'equipos.bateria.z', etiqueta: 'Batería 150 Ah: ancho' },
      { ruta: 'equipos.inversor.x', etiqueta: 'Inversor: ancho' },
      { ruta: 'equipos.inversor.z', etiqueta: 'Inversor: largo' },
      { ruta: 'equipos.nevera.x', etiqueta: 'Heladera: ancho' },
      { ruta: 'equipos.nevera.y', etiqueta: 'Heladera: alto' },
      { ruta: 'equipos.nevera.z', etiqueta: 'Heladera: fondo' },
      { ruta: 'equipos.nevera.sobresale', etiqueta: 'Heladera: lo que asoma sobre la mesada (estimado)' },
      { ruta: 'equipos.fregadero.x', etiqueta: 'Fregadero: ancho' },
      { ruta: 'equipos.fregadero.z', etiqueta: 'Fregadero: fondo' },
      { ruta: 'equipos.bidon.x', etiqueta: 'Bidón 20 L: largo (a lo ancho del mueble)' },
      { ruta: 'equipos.bidon.y', etiqueta: 'Bidón 20 L: alto' },
      { ruta: 'equipos.bidon.z', etiqueta: 'Bidón 20 L: grosor (a lo largo del mueble)' },
      { ruta: 'equipos.bidon.canilla', etiqueta: 'Bidón 20 L: lo que sobresale la canilla' },
      { ruta: 'equipos.anafe.x', etiqueta: 'Anafe: alto (su grosor)' },
      { ruta: 'equipos.anafe.y', etiqueta: 'Anafe: ancho' },
      { ruta: 'equipos.anafe.z', etiqueta: 'Anafe: largo' },
      { ruta: 'led.wPorM', etiqueta: 'Tira LED: W por metro', paso: 0.1 },
    ],
  },
  {
    clave: 'techo',
    titulo: 'Techo (extractor, tiras LED) y lámpara',
    campos: [
      { ruta: 'extractor.x', etiqueta: 'Extractor: centro (x)' },
      { ruta: 'extractor.z', etiqueta: 'Extractor: centro (z desde atrás)' },
      { ruta: 'extractor.hueco', etiqueta: 'Extractor: hueco del techo' },
      { ruta: 'extractor.marco', etiqueta: 'Extractor: con el marco' },
      { ruta: 'led.x1', etiqueta: 'Tira LED 1 (central izquierda): posición (x)' },
      { ruta: 'led.x2', etiqueta: 'Tira LED 2 (central derecha): posición (x)' },
      { ruta: 'led.x3', etiqueta: 'Tira LED 3 (lateral izquierda): posición (x)' },
      { ruta: 'led.x4', etiqueta: 'Tira LED 4 (lateral derecha): posición (x)' },
      { ruta: 'lampara.z', etiqueta: 'Lámpara flexible: posición (z desde atrás)' },
      { ruta: 'lampara.y', etiqueta: 'Lámpara flexible: altura de la base' },
    ],
  },
];
