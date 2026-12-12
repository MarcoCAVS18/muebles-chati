import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useTranslation } from 'react-i18next';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Caja, PlacaCortada, Inclinada, CintaPerfil, COLORES, aplicarFade, m, tieneContorno } from './Piezas3D.jsx';
import { PiezaEnfoque, AnotacionesDe, UnionesPieza, aMundo } from './Enfoque.jsx';
import Tornillos3D from './Tornillos3D.jsx';
import ArmadoAnimado from './ArmadoAnimado.jsx';
import CableadoAnimado from './CableadoAnimado.jsx';
import { focoDe } from '../engine/secuencia.js';
import { Piso } from './Piso3D.jsx';
import { CotasGlobales } from './Cotas3D.jsx';
import { posarCamara } from '../engine/enfoque.js';
import { cintasDelPerfil } from '../data/perfilMamparo.js';
import { rolDe, ROLES, ESTADOS, estadoDe, oscurecer, esColorValido } from '../engine/colores.js';
import { planAbrir } from '../engine/abrir.js';
import { useDobleToque, TACTIL } from '../util/pantalla.js';

const COLOR_CABLE = {
  dc: { pos: '#d32f2f', neg: '#212121' },
  ac: { pos: '#8d6e63', neg: '#1976d2' },
  senal: { pos: '#9e9e9e', neg: '#9e9e9e' },
  agua: { pos: '#29b6f6', neg: null },
};

// El modelo usa x = 0 en la pared izquierda mirando hacia los asientos (eje que no es el de three.js).
// Se espeja el eje x al dibujar para que izquierda y derecha se vean como en la van real.
// Por eso en las vistas la coordenada x del mundo es el negativo de la x de la van.
export const VISTAS = {
  foto: { nombre: 'Como la foto', pos: [3.3, 3.4, -0.6], target: [-0.86, 0.3, 1.35] },
  trasera: { nombre: 'Desde la puerta trasera', pos: [-0.86, 1.3, -2.7], target: [-0.86, 0.55, 1.6] },
  arriba: { nombre: 'Desde arriba', pos: [-0.86, 4.6, 1.25], target: [-0.86, 0, 1.2] },
  cabecera: { nombre: 'Mueble trasero (completo)', pos: [-0.86, 1.1, -0.35], target: [-0.86, 0.5, 2.2] },
  agua: { nombre: 'Agua: fregadero y bidones', pos: [-1.4, 1.2, 0.6], target: [-1.4, 0.45, 2.2] },
  cocina: { nombre: 'Cocina: anafe y cartuchos', pos: [-0.86, 1.2, 0.6], target: [-0.86, 0.45, 2.2] },
  electrico: { nombre: 'Zona eléctrica (ver interior)', pos: [-0.35, 1.2, 0.6], target: [-0.35, 0.4, 2.2] },
  techo: { nombre: 'Techo: tiras LED y extractor', pos: [-0.86, 0.5, 0.1], target: [-0.86, 1.25, 1.6] },
  lampara: { nombre: 'Lámpara flexible (pared izquierda)', pos: [-1.1, 1.0, 0.3], target: [-0.04, 0.8, 1.23] },
  botones: { nombre: 'Botones push (frente del mueble trasero)', pos: [-0.9, 0.95, 0.9], target: [-0.9, 0.45, 1.9] },
  asientos: { nombre: 'Batería del auto (bajo el asiento)', pos: [-0.5, 1.5, 3.7], target: [-1.35, 0.2, 2.75] },
};

const FOTO_VERTICAL = { pos: [1.7, 4.3, -3.1], target: [-0.86, 0.2, 1.35] };

// Desde dónde se mira el armado animado de cada mueble (dirección en el mundo: el eje x está espejado)
const DIRECCION_ARMADO = {
  'Mueble trasero': [0.75, 0.75, -1.5],
  Cama: [1.1, 0.9, -1.2],
  'Mueble derecho': [1.6, 0.8, -0.9],
  'Caja del inodoro': [1.6, 0.8, -0.9],
};

// Cámara: salta a una vista guardada y vuela (con arco y frenado suave) hacia la pieza elegida y de vuelta
const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function Camara({ vista, controles, anim, previa }) {
  const { camera, size } = useThree();
  const medido = size.width > 0 && size.height > 0;
  const aspecto = medido ? size.width / size.height : 1;
  useEffect(() => {
    const angosta = aspecto < 0.8;
    // En una pantalla angosta (celular en vertical) la foto se toma mirando a lo largo de la van para llenar el alto
    const v = angosta && vista.clave === 'foto' ? FOTO_VERTICAL : VISTAS[vista.clave] || VISTAS.foto;
    anim.current = null;
    previa.current = null;
    // En las demás vistas la cámara se aleja para que entre todo el ancho
    const k = angosta && vista.clave === 'foto' ? 1 : Math.min(2, Math.max(1, 0.8 / aspecto));
    const pos = new THREE.Vector3(...v.pos);
    const tgt = new THREE.Vector3(...v.target);
    pos.sub(tgt).multiplyScalar(k).add(tgt);
    camera.position.copy(pos);
    if (controles.current) {
      controles.current.target.copy(tgt);
      controles.current.update();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista, camera, controles, anim, previa, medido]);
  useFrame((_, dt) => {
    const a = anim.current;
    if (!a || !controles.current) return;
    a.t += Math.min(dt, 0.05);
    const k = Math.min(1, a.t / a.dur);
    const e = suave(k);
    // El destino se desplaza en línea recta y la cámara gira alrededor de él cambiando la distancia
    const objetivo = new THREE.Vector3().lerpVectors(a.t0, a.t1, e);
    const q = new THREE.Quaternion().slerp(a.giro, e);
    const dir = a.d0.clone().applyQuaternion(q);
    const largo = THREE.MathUtils.lerp(a.l0, a.l1, e);
    camera.position.copy(objetivo).addScaledVector(dir, largo);
    controles.current.target.copy(objetivo);
    controles.current.update();
    if (k >= 1) anim.current = null;
  });
  return null;
}

// Un tramo recto de cable: cilindro entre dos puntos
function Tramo({ a, b, r, color, emisivo }) {
  const { pos, quat, largo } = useMemo(() => {
    const va = new THREE.Vector3(m(a[0]), m(a[1]), m(a[2]));
    const vb = new THREE.Vector3(m(b[0]), m(b[1]), m(b[2]));
    const dir = vb.clone().sub(va);
    const largo = dir.length();
    const quat = new THREE.Quaternion();
    if (largo > 1e-6) quat.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    return { pos: va.clone().add(vb).multiplyScalar(0.5), quat, largo };
  }, [a, b]);
  if (largo < 1e-6) return null;
  return (
    <mesh position={pos} quaternion={quat}>
      <cylinderGeometry args={[m(r), m(r), largo, 10]} />
      <meshStandardMaterial color={color} emissive={emisivo ? color : '#000000'} emissiveIntensity={emisivo ? 0.5 : 0} />
    </mesh>
  );
}

function Cable({ cable, seccion, elegido, onClick, onOver, onOut }) {
  const col = COLOR_CABLE[cable.tipo];
  // El grosor dibujado sale de la sección calculada (no es a escala real)
  const r = cable.tipo === 'agua' ? 6 : 1.5 + Math.sqrt(seccion || 1.5) * 0.75;
  const juegos = [{ pts: cable.puntos, color: col.pos }];
  if (col.neg) juegos.push({ pts: cable.puntos.map((p) => [p[0] + 14, p[1], p[2] + 14]), color: col.neg });
  return (
    <group onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
      {juegos.map((j, k) =>
        j.pts.slice(1).map((p, i) => (
          <React.Fragment key={`${k}-${i}`}>
            <Tramo a={j.pts[i]} b={p} r={r} color={elegido ? '#ff7043' : j.color} emisivo={elegido} />
            <mesh position={[m(p[0]), m(p[1]), m(p[2])]}>
              <sphereGeometry args={[m(r), 10, 8]} />
              <meshStandardMaterial color={elegido ? '#ff7043' : j.color} />
            </mesh>
          </React.Fragment>
        ))
      )}
    </group>
  );
}

function Deco({ d, onOver, onOut }) {
  if (d.forma === 'boton') {
    // Botón push redondo: aro contra el frente y botón negro que sobresale. La caja (x, y, z, sx, sy, sz) lo contiene
    // y eje dice hacia dónde sale; el eje y local del cilindro apunta hacia afuera del frente.
    const sg = d.eje[1] === '+' ? 1 : -1;
    const rot = d.eje[0] === 'x' ? [0, 0, -sg * Math.PI / 2] : [sg * Math.PI / 2, 0, 0];
    const largo = d.eje[0] === 'x' ? d.sx : d.sz;
    const aro = 3;
    const rBoton = d.sy / 2;
    return (
      <group position={[m(d.x + d.sx / 2), m(d.y + d.sy / 2), m(d.z + d.sz / 2)]} rotation={rot} onPointerOver={onOver} onPointerOut={onOut}>
        <mesh position={[0, m(-largo / 2 + aro / 2), 0]}>
          <cylinderGeometry args={[m(rBoton + 3), m(rBoton + 3), m(aro), 28]} />
          <meshStandardMaterial color="#3a3a3a" />
        </mesh>
        <mesh position={[0, m(-largo / 2 + aro + (largo - aro) / 2), 0]}>
          <cylinderGeometry args={[m(rBoton), m(rBoton), m(largo - aro), 28]} />
          <meshStandardMaterial color={d.color} roughness={0.35} />
        </mesh>
      </group>
    );
  }
  if (d.forma === 'arco') {
    // Medio cilindro oscuro: marca la abertura en arco del frente de la caja del pie
    return (
      <mesh position={[m(d.cx), m(d.cy), m(d.z + d.sz / 2)]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[m(d.radio), m(d.radio), m(d.sz), 32, 1, false, Math.PI / 2, Math.PI]} />
        <meshStandardMaterial color="#2b2118" />
      </mesh>
    );
  }
  return <Caja x={d.x} y={d.y} z={d.z} sx={d.sx} sy={d.sy} sz={d.sz} color={d.color} bordes={null} />;
}

// Una puerta que baja sobre su bisagra de abajo (eje horizontal paralelo a z que pasa por pivote = [x, y] en mm)
function GiroTapa({ pivote, giro, children }) {
  return (
    <group position={[m(pivote[0]), m(pivote[1]), 0]} rotation={[0, 0, giro]}>
      <group position={[-m(pivote[0]), -m(pivote[1]), 0]}>{children}</group>
    </group>
  );
}

// Lo mismo con el eje paralelo a x: pivote = [y, z] en mm (la puerta del frente del pie, que baja hacia la puerta trasera)
function GiroTapaX({ pivote, giro, children }) {
  return (
    <group position={[0, m(pivote[0]), m(pivote[1])]} rotation={[giro, 0, 0]}>
      <group position={[0, -m(pivote[0]), -m(pivote[1])]}>{children}</group>
    </group>
  );
}

// Una puerta que gira sobre su bisagra (eje vertical que pasa por pivote = [x, z] en mm)
function Giro({ pivote, giro, children }) {
  return (
    <group position={[m(pivote[0]), 0, m(pivote[1])]} rotation={[0, giro, 0]}>
      <group position={[-m(pivote[0]), 0, -m(pivote[1])]}>{children}</group>
    </group>
  );
}

function Escena(props) {
  const {
    data, equiposT, t, elec3d, tramos, van, visibles, mostrarEquipos, mostrarArcos, mostrarElectrico, mostrarAsientos, mostrarChapa,
    seleccion, setSeleccion, elemento, setElemento, setHover, vista, transparentar,
    enfoque, setEnfoque, invertir, verContexto, reserva, colores, cotas, estadoMadera, tenemos, colorPiezas, verTornillos, armado, reproductor,
  } = props;
  const esDoble = useDobleToque();
  const controles = useRef();
  const anim = useRef(null); // vuelo de la cámara en curso
  const previa = useRef(null); // vista que había antes de entrar al modo pieza
  const grupoCtx = useRef(); // todo lo que no es la pieza elegida: se desvanece en el modo pieza
  const fade = useRef(1);
  const luzCamara = useRef();
  const { camera, size } = useThree();
  const foco = enfoque;
  const activo = !!foco;
  // Armado animado: solo se ve el mueble que se está armando, con lo que ya está colocado
  const modoArmado = !!(armado && armado.activo && armado.seq);
  // Cableado animado: el mueble trasero queda transparente de fondo y se dibujan los equipos, los cables y las manos
  const modoCable = modoArmado && armado.seq.tipo === 'cableado';
  const resaltadas = modoArmado ? null : props.resaltadas;

  // Explotar, abrir los cajones y sacar las varillas se animan: los valores de la escena siguen a los de los controles
  const act = useRef({ ex: props.explosion, ab: props.abierto, ca: props.camaAbierta });
  const [, latir] = useState(0);
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 8);
    let cambio = false;
    for (const [c, meta] of [['ex', props.explosion], ['ab', props.abierto], ['ca', props.camaAbierta]]) {
      const d = meta - act.current[c];
      if (Math.abs(d) < 0.0004) continue;
      act.current[c] = Math.abs(d) < 0.004 ? meta : act.current[c] + d * k;
      cambio = true;
    }
    if (cambio) latir((n) => n + 1);
  });
  const explosion = modoArmado ? 0 : act.current.ex;
  const abierto = modoArmado ? 0 : act.current.ab;
  const camaAbierta = modoArmado ? 0 : act.current.ca;

  // Rol de color de cada madera y cómo se mueve cada una al abrir
  const roles = useMemo(() => Object.fromEntries(data.partes.map((p) => [p.id, rolDe(p)])), [data]);
  const abrir = useMemo(() => planAbrir(data), [data]);
  // Color pastel que se le puso a mano a la madera (no se ve con «lo que tenemos y lo que falta», que usa los suyos)
  const propioDe = (p) => {
    const c = !estadoMadera && colorPiezas ? colorPiezas[p.id] : null;
    return esColorValido(c) ? c : null;
  };
  // Con «lo que tenemos y lo que falta» prendido manda ese color; si no, el color propio, el rol de la madera o su color de siempre
  const colorDe = (p) =>
    estadoMadera
      ? ESTADOS[estadoDe(p, tenemos)].color
      : propioDe(p) || (colores
        ? ROLES[roles[p.id]].color
        : p.tipo === 'liston'
          ? '#c49a5e'
          : p.color || COLORES[p.grupo]);
  const bordeDe = (p) =>
    estadoMadera
      ? oscurecer(ESTADOS[estadoDe(p, tenemos)].color, 0.5)
      : propioDe(p)
        ? oscurecer(propioDe(p), 0.5)
        : colores
          ? oscurecer(ROLES[roles[p.id]].color, 0.5)
          : '#6b4f2a';

  // Centro de cada grupo para separar las piezas al "explotar" la vista
  const centros = useMemo(() => {
    const acc = {};
    for (const p of data.partes) {
      const c = (acc[p.grupo] = acc[p.grupo] || { x: 0, y: 0, z: 0, n: 0 });
      c.x += p.x + p.sx / 2;
      c.y += p.y + p.sy / 2;
      c.z += p.z + p.sz / 2;
      c.n += 1;
    }
    for (const k of Object.keys(acc)) {
      acc[k] = { x: acc[k].x / acc[k].n, y: acc[k].y / acc[k].n, z: acc[k].z / acc[k].n };
    }
    return acc;
  }, [data]);

  const cajasCotas = useMemo(() => {
    const acc = {};
    for (const p of data.partes) {
      if (!visibles[p.grupo]) continue;
      const b = (acc[p.grupo] = acc[p.grupo] || [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
      b[0] = Math.min(b[0], p.x);
      b[1] = Math.min(b[1], p.y);
      b[2] = Math.min(b[2], p.z);
      b[3] = Math.max(b[3], p.x + p.sx);
      b[4] = Math.max(b[4], p.y + p.sy);
      b[5] = Math.max(b[5], p.z + p.sz);
    }
    return Object.entries(acc).map(([grupo, caja]) => ({ grupo, caja }));
  }, [data, visibles]);

  const desplazar = (p, grupo) => {
    const c = centros[grupo];
    if (!explosion || !c) return p;
    return {
      ...p,
      x: p.x + (p.x + p.sx / 2 - c.x) * explosion,
      y: p.y + (p.y + p.sy / 2 - c.y) * explosion,
      z: p.z + (p.z + p.sz / 2 - c.z) * explosion,
    };
  };

  const grupoDePieza = useMemo(() => new Map(data.partes.map((p) => [p.id, p.grupo])), [data]);
  // Posición actual de una pieza: con la vista explotada y con las varillas de la cama abiertas
  const colocada = (p) => {
    const q = { ...desplazar(p, p.grupo) };
    if (p.ext) q.x += (data.layout.cama?.extension || 0) * camaAbierta;
    const mov = abrir.porParte[p.id];
    if (mov && mov.tipo === 'cajon') {
      q.x += mov.v[0] * abierto;
      q.z += mov.v[2] * abierto;
    }
    if (p.recorte) {
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      q.recorte = { ...p.recorte, x0: p.recorte.x0 + dx, x1: p.recorte.x1 + dx, z0: p.recorte.z0 + dz, z1: p.recorte.z1 + dz };
    }
    return q;
  };

  // Cada tornillo acompaña a la pieza que atraviesa: se separa con la vista explotada y se va con el cajón al abrirlo.
  // (Las piezas que salen con la cama no llevan tornillos de unión: al extender la cama los tornillos se quedan en su lugar.)
  const despTornillos = verTornillos
    ? new Map(
        data.partes.map((p) => {
          const q = colocada(p);
          return [p.id, [q.x - p.x, q.y - p.y, q.z - p.z]];
        })
      )
    : null;

  // Modo pieza: la pieza que se muestra, desde dónde se mira y qué piezas siguen en escena mientras se van o llegan
  const parteFoco = useMemo(() => data.partes.find((p) => p.id === foco), [data, foco]);
  const camFoco = useMemo(
    () =>
      parteFoco
        ? posarCamara(colocada(parteFoco), { invertir, xMedio: van.ancho / 2, aspecto: (size.width - (reserva?.derecha || 0)) / size.height, fovDeg: camera.fov })
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parteFoco, explosion, abierto, camaAbierta, invertir, van.ancho, size.width, size.height, reserva?.derecha]
  );
  const [vivas, setVivas] = useState([]);
  const entradas = useRef({});
  const [anotId, setAnotId] = useState('');
  const quitar = useCallback((id) => setVivas((v) => v.filter((i) => i !== id)), []);

  useEffect(() => {
    if (!foco) return;
    setVivas((v) => {
      if (v.includes(foco)) return v;
      const primera = fade.current > 0.9; // viene de la escena completa: la pieza ya está ahí y no hace falta hacerla aparecer
      entradas.current[foco] = { alfaInicial: primera ? 1 : 0, retraso: primera ? 0 : 0.3, desdeSeleccion: primera };
      return [...v, foco];
    });
  }, [foco]);

  // Las cotas aparecen cuando la cámara ya llegó (se avisa desde el cuadro de animación)
  const esperaCotas = useRef('');
  useEffect(() => {
    setAnotId('');
    esperaCotas.current = foco;
  }, [foco, invertir]);

  // Vuelo de la cámara hacia la pieza, de una pieza a la otra y de vuelta a la vista anterior.
  // Arranca en el primer cuadro después del cambio, cuando ya se midió cuánto tapa la tarjeta de abajo.
  const arranque = useRef(false);
  useEffect(() => {
    arranque.current = true;
  }, [foco, invertir]);
  const lanzarVuelo = () => {
    const c = controles.current;
    if (!c) return;
    let destino = null;
    if (camFoco) {
      if (!previa.current) previa.current = { pos: camera.position.clone(), target: c.target.clone() };
      destino = { pos: new THREE.Vector3(...aMundo(camFoco.pos)), target: new THREE.Vector3(...aMundo(camFoco.ctr)) };
    } else if (previa.current) {
      destino = previa.current;
      previa.current = null;
    }
    if (!destino) return;
    const t0 = c.target.clone();
    const d0v = camera.position.clone().sub(t0);
    const d1v = destino.pos.clone().sub(destino.target);
    const d0 = d0v.clone().normalize();
    const d1 = d1v.clone().normalize();
    anim.current = { t: 0, dur: 1.0, t0, t1: destino.target.clone(), d0, l0: d0v.length(), l1: d1v.length(), giro: new THREE.Quaternion().setFromUnitVectors(d0, d1) };
  };

  // Fundido de todo lo demás y luz que acompaña a la cámara mientras se mira una pieza
  useFrame((_, dt) => {
    if (arranque.current) {
      arranque.current = false;
      lanzarVuelo();
    }
    if (esperaCotas.current && !anim.current) {
      setAnotId(esperaCotas.current);
      esperaCotas.current = '';
    }
    const objetivo = foco ? (verContexto ? 0.1 : 0) : 1;
    if (fade.current !== objetivo) {
      fade.current += (objetivo - fade.current) * Math.min(1, Math.min(dt, 0.05) * 8);
      if (Math.abs(fade.current - objetivo) < 0.003) fade.current = objetivo;
      if (grupoCtx.current) {
        aplicarFade(grupoCtx.current, fade.current);
        grupoCtx.current.visible = fade.current > 0.004;
      }
    }
    // El encuadre se corre para que la tarjeta (abajo o al costado) no tape la pieza
    const sube = 1 - fade.current;
    if (sube > 0.001) {
      const dx = reserva?.x || 0;
      const dy = reserva ? reserva.y : 0.06 * size.height;
      camera.setViewOffset(size.width, size.height, Math.round(dx * sube), Math.round(dy * sube), size.width, size.height);
    }
    else if (camera.view && camera.view.enabled) camera.clearViewOffset();
    if (luzCamara.current) {
      luzCamara.current.intensity = 0.8 * (1 - fade.current);
      luzCamara.current.position.copy(camera.position);
    }
  });

  // ---------- Armado animado ----------
  // Qué maderas y qué tornillos ya están colocados (los de los eventos anteriores al que está pasando)
  const indiceArmado = modoArmado ? armado.indice : 0;
  const colocadasArm = useMemo(() => {
    const s = new Set();
    if (!modoArmado) return s;
    for (let i = 0; i < indiceArmado; i++) if (armado.seq.eventos[i].tipo === 'pieza') s.add(armado.seq.eventos[i].id);
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modoArmado, armado && armado.seq, indiceArmado]);
  const tornillosFijos = useMemo(() => {
    if (!modoArmado) return [];
    const juntas = new Set();
    for (let i = 0; i < indiceArmado; i++) if (armado.seq.eventos[i].tipo === 'tornillos') armado.seq.eventos[i].juntas.forEach((j) => juntas.add(j));
    return data.tornillos.filter((q) => juntas.has(q.junta));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modoArmado, armado && armado.seq, indiceArmado, data]);
  const eventoArm = modoArmado ? armado.seq.eventos[indiceArmado] : null;
  const piezaEnVuelo = eventoArm && eventoArm.tipo === 'pieza' ? eventoArm.id : '';

  // La cámara sigue la acción: el destino se corre hacia la madera (o los tornillos) del momento y la distancia se ajusta.
  // La dirección la elige quien mira (arrastrando); si toca la cámara, el zoom automático espera unos segundos.
  const focos = useRef(new Map());
  const toque = useRef(0);
  const vistaAntes = useRef(null);
  const focoArm = (i) => {
    if (!focos.current.has(i)) focos.current.set(i, armado.seq.tipo === 'cableado' ? armado.seq.eventos[i].foco : focoDe(data, armado.seq.eventos[i]));
    return focos.current.get(i);
  };
  useEffect(() => {
    focos.current.clear();
  }, [data, armado && armado.seq]);
  useEffect(() => {
    const c = controles.current;
    if (!c) return undefined;
    const alTocar = () => {
      toque.current = performance.now();
    };
    c.addEventListener('start', alTocar);
    return () => c.removeEventListener('start', alTocar);
  }, []);
  const volarA = (pos, destino, dur) => {
    const c = controles.current;
    if (!c) return;
    const t0 = c.target.clone();
    const d0v = camera.position.clone().sub(t0);
    const d1v = pos.clone().sub(destino);
    const d0 = d0v.clone().normalize();
    const d1 = d1v.clone().normalize();
    anim.current = { t: 0, dur, t0, t1: destino.clone(), d0, l0: d0v.length(), l1: d1v.length(), giro: new THREE.Quaternion().setFromUnitVectors(d0, d1) };
  };
  // Al entrar: la cámara vuela hasta el primer plano; al salir, vuelve a la vista que había
  useEffect(() => {
    const c = controles.current;
    if (!c) return;
    if (modoArmado) {
      if (!vistaAntes.current) vistaAntes.current = { pos: camera.position.clone(), target: c.target.clone() };
      const f = focoArm(armado.indice);
      const tgt = new THREE.Vector3(...aMundo(f.c));
      const dir = f.dir
        ? new THREE.Vector3(-f.dir[0], f.dir[1], f.dir[2]).normalize()
        : new THREE.Vector3(...(DIRECCION_ARMADO[armado.grupo] || DIRECCION_ARMADO['Mueble trasero'])).normalize();
      volarA(tgt.clone().addScaledVector(dir, f.d / 1000), tgt, 1.3);
    } else if (vistaAntes.current) {
      volarA(vistaAntes.current.pos, vistaAntes.current.target, 1.0);
      vistaAntes.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modoArmado]);
  useFrame((_, dt) => {
    if (!modoArmado) return;
    reproductor.avanzar(dt);
    const c = controles.current;
    if (!c || anim.current || !armado.seguir || activo) return;
    const f = focoArm(Math.min(reproductor.estado().indice, armado.seq.eventos.length - 1));
    const tgt = new THREE.Vector3(...aMundo(f.c));
    const resto = camera.position.clone().sub(c.target);
    const largo = resto.length();
    c.target.lerp(tgt, 1 - Math.exp(-Math.min(dt, 0.05) * 2.6));
    const quieto = performance.now() - toque.current > 3500;
    const nuevo = quieto ? THREE.MathUtils.lerp(largo, f.d / 1000, 1 - Math.exp(-Math.min(dt, 0.05) * 2)) : largo;
    const dirCam = resto.normalize();
    // En el cableado cada acción dice desde dónde se mira (las manos llegan desde ese lado): la cámara gira despacio hacia ahí
    if (f.dir && quieto) dirCam.lerp(new THREE.Vector3(-f.dir[0], f.dir[1], f.dir[2]).normalize(), 1 - Math.exp(-Math.min(dt, 0.05) * 1.4)).normalize();
    camera.position.copy(c.target).addScaledVector(dirCam, nuevo);
    c.update();
  });

  // La chapa de la separación y la cara de los asientos, con el perfil que se midió con la tanza
  const cintasChapa = useMemo(() => cintasDelPerfil(van.largo), [van.largo]);

  const seccionDe = useMemo(() => {
    const mapa = {};
    for (const t of tramos) mapa[t.id] = t.seccion;
    return mapa;
  }, [tramos]);

  const sobre = (texto) => (ev) => {
    ev.stopPropagation();
    if (!activo) setHover(texto);
  };
  const clic = (id) => (ev) => {
    ev.stopPropagation();
    if (!activo) setElemento(id);
  };

  return (
    <>
      <hemisphereLight args={['#ffffff', '#c9bcff', 0.68]} />
      <directionalLight position={[2, 5, -4]} intensity={0.6} />
      <directionalLight position={[-3, 3, 4]} intensity={0.3} />
      <pointLight ref={luzCamara} decay={0} intensity={0} />

      <group ref={grupoCtx}>
      <Piso van={van} />
      <group scale={[-1, 1, 1]}>
      {/* Piso y contorno interior de la van */}
      <Caja x={0} y={-12} z={0} sx={van.ancho} sy={12} sz={van.largo} color="#b6a4ff" bordes="#8f7bff" />
      <Caja x={0} y={0} z={0} sx={van.ancho} sy={van.alto} sz={van.largo} color="#e8e2ff" opacidad={0.05} bordes="#b9aaff" />

      {mostrarArcos && data.arcos.map((a) => <Caja key={a.nombre} {...a} color="#3a2a8f" opacidad={0.8} bordes="#1d1259" />)}

      {mostrarAsientos && (!modoArmado || modoCable) &&
        elec3d.escenario.map((e) => (
          <Caja key={e.nombre} {...e} opacidad={modoCable ? Math.min(e.opacidad ?? 1, 0.14) : e.opacidad} bordes="#263238" onOver={sobre(e.nombre)} onOut={() => setHover('')} />
        ))}
      {mostrarAsientos && !modoArmado && elec3d.decos.map((d) => <Caja key={d.nombre} {...d} bordes={null} />)}

      {/* Chapa de la separación (parte metálica) y cara de los asientos, igual en todo el ancho: el perfil medido con la tanza. Se ve también al armar */}
      {mostrarChapa && (
        <>
          <CintaPerfil puntos={cintasChapa.metal} x0={0} ancho={van.ancho} color="#8fa4b3" opacidad={0.9} bordes="#455a64" />
          <CintaPerfil puntos={cintasChapa.asientos} x0={0} ancho={van.ancho} color="#546e7a" opacidad={0.3} bordes="#37474f" />
        </>
      )}

      {data.partes
        .filter((p) => (modoCable ? p.grupo === 'Mueble trasero' : modoArmado ? p.grupo === armado.grupo : visibles[p.grupo]) && p.id !== foco)
        .map((p) => {
          if (modoCable) {
            // El mueble de fondo, casi transparente: se ve dónde corre cada cable sin tapar las manos
            const fondo = <Caja key={p.id} x={p.x} y={p.y} z={p.z} sx={p.sx} sy={p.sy} sz={p.sz} color="#f3e6cf" opacidad={0.09} bordes="#cdb48a" />;
            return p.inclinada ? <Inclinada key={p.id} inc={p.inclinada}>{fondo}</Inclinada> : fondo;
          }
          if (modoArmado) {
            // La que está llegando la dibuja ArmadoAnimado; las que todavía faltan se ven como una sombra muy suave
            if (p.id === piezaEnVuelo) return null;
            if (!colocadasArm.has(p.id)) {
              const sombra = <Caja key={p.id} x={p.x} y={p.y} z={p.z} sx={p.sx} sy={p.sy} sz={p.sz} color="#ffffff" opacidad={0.045} bordes={null} />;
              return p.inclinada ? <Inclinada key={p.id} inc={p.inclinada}>{sombra}</Inclinada> : sombra;
            }
          }
          const q = colocada(p);
          const elegida = seleccion === p.id;
          // Las piezas del paso que se está armando se ven rosa; el resto se apaga si el paso es de pocas piezas
          const enPaso = !!resaltadas && resaltadas.has(p.id);
          const apagar = !!resaltadas && !enPaso && !elegida && resaltadas.size < data.partes.length * 0.6;
          const color = elegida ? propioDe(p) || '#ff7043' : enPaso ? '#ff4f8b' : colorDe(p);
          const comun = {
            x: q.x,
            y: q.y,
            z: q.z,
            sx: p.sx,
            sy: p.sy,
            sz: p.sz,
            color,
            opacidad: transparentar ? 0.12 : apagar ? 0.16 : verTornillos && !activo && !modoArmado ? 0.3 : 1,
            bordes: elegida ? '#bf360c' : enPaso ? '#8a1b45' : bordeDe(p),
            brillo: enPaso && !elegida ? '#ff4f8b' : undefined,
            onClick: (e) => {
              e.stopPropagation();
              if (activo || modoArmado) return;
              // Doble clic o doble toque: la madera se queda sola en pantalla con sus medidas y cortes
              if (esDoble(p.id, e.nativeEvent && e.nativeEvent.timeStamp)) {
                setElemento('');
                setSeleccion(p.id);
                setEnfoque(p.id);
                return;
              }
              // Las puertas de la heladera y de lo eléctrico abren la ficha del equipo; el resto de las puertas y tapas se eligen como madera
              if (p.abre) setElemento(p.abre);
              else setSeleccion(p.id);
            },
            onOver: sobre(`${p.id} - ${p.nombre}${p.abre ? t(TACTIL ? 'hover.equipoToque' : 'hover.equipoClic') : ''} - ${t(TACTIL ? 'hover.solaToque' : 'hover.solaClic')}`),
            onOut: () => setHover(''),
          };
          // Fondo inclinado: la pieza está definida parada y se gira sobre su borde de abajo-atrás
          if (p.inclinada) {
            const inc = { ...p.inclinada, y: p.inclinada.y + (q.y - p.y), z: p.inclinada.z + (q.z - p.z) };
            return (
              <Inclinada key={p.id} inc={inc}>
                <Caja {...comun} />
              </Inclinada>
            );
          }
          const mov = abrir.porParte[p.id];
          // Puertas con las bisagras abajo (cama): quedan fijas en la caja y giran sobre su borde de abajo
          if (mov && mov.tipo === 'tapa') {
            const pivote = [mov.pivote[0] + (q.x - p.x), mov.pivote[1] + (q.y - p.y)];
            return (
              <GiroTapa key={p.id} pivote={pivote} giro={mov.giro * abierto}>
                {tieneContorno(p) ? <PlacaCortada p={q} {...comun} /> : <Caja {...comun} />}
              </GiroTapa>
            );
          }
          if (mov && mov.tipo === 'tapaX') {
            const pivote = [mov.pivote[0] + (q.y - p.y), mov.pivote[1] + (q.z - p.z)];
            return (
              <GiroTapaX key={p.id} pivote={pivote} giro={mov.giro * abierto}>
                {tieneContorno(p) ? <PlacaCortada p={q} {...comun} /> : <Caja {...comun} />}
              </GiroTapaX>
            );
          }
          if (mov && mov.tipo === 'puerta') {
            const pivote = [mov.pivote[0] + (q.x - p.x), mov.pivote[1] + (q.z - p.z)];
            return (
              <Giro key={p.id} pivote={pivote} giro={mov.giro * abierto}>
                {tieneContorno(p) ? <PlacaCortada p={q} {...comun} /> : <Caja {...comun} />}
              </Giro>
            );
          }
          return tieneContorno(p) ? <PlacaCortada key={p.id} p={q} {...comun} /> : <Caja key={p.id} {...comun} />;
        })}

      {modoCable && <CableadoAnimado rep={reproductor} seq={armado.seq} indice={armado.indice} />}

      {modoArmado && !modoCable && (
        <>
          <Tornillos3D tornillos={tornillosFijos} grupoDe={grupoDePieza} visibles={{ [armado.grupo]: true }} seleccion="" desp={null} />
          <ArmadoAnimado rep={reproductor} seq={armado.seq} indice={armado.indice} data={data} colorDe={colorDe} bordeDe={bordeDe} />
        </>
      )}

      {verTornillos && !activo && !modoArmado && (
        <Tornillos3D tornillos={data.tornillos} grupoDe={grupoDePieza} visibles={visibles} seleccion={seleccion} desp={despTornillos} />
      )}

      {data.decos
        .filter((d) => !modoArmado && visibles[d.grupo])
        .map((d) => {
          const q0 = d.forma && d.forma !== 'boton' ? d : desplazar(d, d.grupo);
          const q = d.ext ? { ...q0, x: q0.x + (data.layout.cama?.extension || 0) * camaAbierta } : q0;
          // Los botones acompañan a su mueble en la vista explotada y a su cajón o puerta al abrir
          const mov = abrir.porDeco[d.id];
          const deco = (qq) => <Deco key={d.id} d={qq} onOver={d.forma === 'boton' ? sobre(d.nombre) : undefined} onOut={() => setHover('')} />;
          if (mov && mov.tipo === 'cajon') return deco({ ...q, x: q.x + mov.v[0] * abierto, z: q.z + mov.v[2] * abierto });
          if (mov && mov.tipo === 'tapa') {
            const pivote = [mov.pivote[0] + (q.x - d.x), mov.pivote[1] + (q.y - d.y)];
            return (
              <GiroTapa key={d.id} pivote={pivote} giro={mov.giro * abierto}>
                {deco(q)}
              </GiroTapa>
            );
          }
          if (mov && mov.tipo === 'tapaX') {
            const pivote = [mov.pivote[0] + (q.y - d.y), mov.pivote[1] + (q.z - d.z)];
            return (
              <GiroTapaX key={d.id} pivote={pivote} giro={mov.giro * abierto}>
                {deco(q)}
              </GiroTapaX>
            );
          }
          if (mov && mov.tipo === 'puerta') {
            const pivote = [mov.pivote[0] + (q.x - d.x), mov.pivote[1] + (q.z - d.z)];
            return (
              <Giro key={d.id} pivote={pivote} giro={mov.giro * abierto}>
                {deco(q)}
              </Giro>
            );
          }
          return deco(q);
        })}


      {/* Equipos de agua y cocina */}
      {mostrarEquipos && !modoArmado &&
        (equiposT || data.equipos)
          .filter((e) => visibles[e.grupo])
          .map((e) => {
            const q0 = desplazar(e, e.grupo);
            // Lo que va guardado en un cajón sale con él al abrir
            const mvE = abrir.porEquipo[e.id];
            const q = mvE ? { ...q0, x: q0.x + mvE.v[0] * abierto, z: q0.z + mvE.v[2] * abierto } : q0;
            return (
              <Caja
                key={e.id}
                x={q.x}
                y={q.y}
                z={q.z}
                sx={e.sx}
                sy={e.sy}
                sz={e.sz}
                color={e.color}
                opacidad={1}
                bordes="#222"
                resaltar={elemento === e.id}
                onClick={clic(e.id)}
                onOver={sobre(`${e.nombre}: ${e.nota || ''} ${t(TACTIL ? 'hover.videoToque' : 'hover.videoClic')}`)}
                onOut={() => setHover('')}
              />
            );
          })}

      {/* Sistema eléctrico */}
      {mostrarElectrico && !modoArmado &&
        elec3d.equipos.map((e) => {
          const q = desplazar(e, e.en || e.grupo);
          return (
            <Caja
              key={e.id}
              x={q.x}
              y={q.y}
              z={q.z}
              sx={e.sx}
              sy={e.sy}
              sz={e.sz}
              color={e.color}
              emisivo={e.emisivo}
              opacidad={1}
              bordes="#111"
              resaltar={elemento === e.id}
              onClick={clic(e.id)}
              onOver={sobre(`${e.nombre}: ${e.nota || ''} ${t(TACTIL ? 'hover.videoToque' : 'hover.videoClic')}`)}
              onOut={() => setHover('')}
            />
          );
        })}

      {mostrarElectrico && !modoArmado && (elec3d.decosElec || []).map((d) => <Caja key={d.nombre} {...d} bordes={null} />)}

      {mostrarElectrico && !modoArmado &&
        explosion < 0.02 &&
        [...elec3d.cables, ...elec3d.mangueras].map((c) => (
          <Cable
            key={c.id}
            cable={c}
            seccion={seccionDe[c.id]}
            elegido={elemento === c.id}
            onClick={clic(c.id)}
            onOver={sobre(`${c.nombre} ${t(TACTIL ? 'hover.videoToque' : 'hover.videoClic')}`)}
            onOut={() => setHover('')}
          />
        ))}

      </group>
      {cotas && !activo && !modoArmado && explosion < 0.02 && abierto < 0.02 && camaAbierta < 0.02 && <CotasGlobales cajas={cajasCotas} />}
      </group>

      {/* Modo pieza: la madera elegida (fuera del grupo que se desvanece) y sus cotas */}
      {vivas.map((id) => {
        const p = data.partes.find((x) => x.id === id);
        if (!p) return null;
        const q = colocada(p);
        const color = colorDe(p);
        const ent = entradas.current[id] || { alfaInicial: 1, retraso: 0, desdeSeleccion: false };
        return (
          <React.Fragment key={id}>
            <group scale={[-1, 1, 1]}>
              <PiezaEnfoque q={q} color={color} bordes={bordeDe(p)} activa={id === foco} {...ent} onFin={() => quitar(id)} />
            </group>
            <AnotacionesDe key={`${id}:${invertir}`} q={q} invertir={invertir} xMedio={van.ancho / 2} fov={camera.fov} visible={id === foco && anotId === id} t={t} />
            <UnionesPieza uniones={data.juntasPorPieza[id]} desp={[q.x - p.x, q.y - p.y, q.z - p.z]} visible={id === foco && anotId === id} t={t} />
          </React.Fragment>
        );
      })}

      <OrbitControls ref={controles} makeDefault />
      <Camara vista={vista} controles={controles} anim={anim} previa={previa} />
    </>
  );
}

export default function Scene3D(props) {
  const { van } = props;
  // El idioma entra por acá y no dentro del Canvas, que es otro árbol de React
  const { t } = useTranslation();
  return (
    <Canvas
      flat
      frameloop={props.visible === false ? 'never' : 'always'}
      dpr={[1, 2]}
      camera={{ position: VISTAS.foto.pos, fov: 45, near: 0.05, far: 60 }}
      onPointerMissed={() => {
        props.setSeleccion('');
        props.setElemento('');
      }}
    >
      <color attach="background" args={['#6a47f2']} />
      <Escena {...props} t={t} />
    </Canvas>
  );
}
