// Cajas y placas con contorno que usan la escena completa y el modo pieza.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Edges } from '@react-three/drei';
import { contorno } from '../engine/enfoque.js';

export { tieneContorno } from '../engine/enfoque.js';

export const m = (v) => v / 1000;

export const COLORES = {
  'Mueble trasero': '#dcbc8c',
  Cama: '#e8d2a6',
  'Mueble derecho': '#cfae7c',
  'Caja del inodoro': '#d9c3a0',
};

export function Caja({ x, y, z, sx, sy, sz, color, opacidad = 1, bordes = '#6b4f2a', onClick, onDoubleClick, onOver, onOut, emisivo, resaltar, brillo, matRef }) {
  return (
    <mesh position={[m(x + sx / 2), m(y + sy / 2), m(z + sz / 2)]} onClick={onClick} onDoubleClick={onDoubleClick} onPointerOver={onOver} onPointerOut={onOut}>
      <boxGeometry args={[m(sx), m(sy), m(sz)]} />
      <meshStandardMaterial
        ref={matRef}
        key={opacidad < 1 ? 'transparente' : 'opaco'}
        color={color}
        transparent={opacidad < 1}
        opacity={opacidad}
        depthWrite={opacidad >= 1}
        emissive={brillo || (resaltar ? '#ff7043' : emisivo ? color : '#000000')}
        emissiveIntensity={brillo ? 0.38 : resaltar ? 0.6 : emisivo ? 0.9 : 0}
      />
      {bordes && <Edges color={bordes} />}
    </mesh>
  );
}

// Placa con esquinas redondeadas, recorte o arco calado. El contorno sale de enfoque.js (el mismo que usan las cotas).
// p es la pieza original (da el contorno) y x, y, z su posición actual (puede estar desplazada por la vista explotada).
export function PlacaCortada({ p, x, y, z, color, opacidad = 1, bordes, onClick, onDoubleClick, onOver, onOut, brillo, matRef }) {
  const c = useMemo(() => contorno(p), [p.x, p.z, p.sx, p.sy, p.sz, p.radio, p.recorte, p.calado, p.huecos, p.redondeo, p.perfil, p.silueta]);
  const geometria = useMemo(() => {
    const trazo = (cmds, destino) => {
      for (const k of cmds) {
        if (k.t === 'M') destino.moveTo(m(k.u), m(k.v));
        else if (k.t === 'L') destino.lineTo(m(k.u), m(k.v));
        else destino.absarc(m(k.cu), m(k.cv), m(k.r), k.a0, k.a1, k.a1 < k.a0);
      }
    };
    const forma = new THREE.Shape();
    trazo(c.cmds, forma);
    // Calados interiores (ranuras y ventanas): son agujeros de la forma
    for (const h of c.huecos) {
      const agujero = new THREE.Path();
      trazo(h.cmds, agujero);
      forma.holes.push(agujero);
    }
    const espesor = c.plano === 'xz' ? p.sy : c.plano === 'zy' ? p.sx : p.sz;
    return new THREE.ExtrudeGeometry(forma, { depth: m(espesor), bevelEnabled: false, curveSegments: 20 });
  }, [c, p.sx, p.sy, p.sz]);
  // La forma se dibuja en (u, v). En las placas planas, al rotar -90 grados en x, v queda como -z y el espesor como y.
  // En los costados (plano zy) se gira -90 grados en y: u queda como z y el espesor sale hacia -x, por eso se parte de x + sx
  const rotacion = c.plano === 'xz' ? [-Math.PI / 2, 0, 0] : c.plano === 'zy' ? [0, -Math.PI / 2, 0] : [0, 0, 0];
  const posicion = c.plano === 'zy' ? [m(x + p.sx), m(y), m(z)] : [m(x), m(y), m(z)];
  return (
    <mesh
      geometry={geometria}
      position={posicion}
      rotation={rotacion}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onPointerOver={onOver}
      onPointerOut={onOut}
    >
      <meshStandardMaterial
        ref={matRef}
        key={opacidad < 1 ? 'transparente' : 'opaco'}
        color={color}
        transparent={opacidad < 1}
        opacity={opacidad}
        depthWrite={opacidad >= 1}
        emissive={brillo || '#000000'}
        emissiveIntensity={brillo ? 0.38 : 0}
      />
      {bordes && <Edges color={bordes} threshold={20} />}
    </mesh>
  );
}

// Pieza definida parada que va girada sobre su borde de abajo-atrás (el fondo inclinado del mueble trasero). inc = { y, z, ang }:
// y y z son el pivote en mm (ya corrido si la vista está explotada) y ang el ángulo respecto de la vertical. Gira en el eje x
// con la parte de arriba hacia el frente del mueble, por eso el signo menos.
// Cinta que sigue un perfil de lado: puntos [z, y] de abajo hacia arriba, extruida a lo ancho (de x0 a x0 + ancho). El espesor hacia atrás
// es solo para que se vea: lo medido es la cara de adelante
export function CintaPerfil({ puntos, x0, ancho, esp = 12, color, opacidad = 1, bordes }) {
  const geometria = useMemo(() => {
    const forma = new THREE.Shape();
    puntos.forEach(([z, y], i) => (i ? forma.lineTo(m(z), m(y)) : forma.moveTo(m(z), m(y))));
    for (let i = puntos.length - 1; i >= 0; i--) forma.lineTo(m(puntos[i][0] + esp), m(puntos[i][1]));
    forma.closePath();
    return new THREE.ExtrudeGeometry(forma, { depth: m(ancho), bevelEnabled: false });
  }, [puntos, ancho, esp]);
  // Misma convención que los costados: el perfil se dibuja en (z, y) y se gira -90 grados en y, así que el ancho sale hacia -x
  return (
    <mesh geometry={geometria} position={[m(x0 + ancho), 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
      <meshStandardMaterial color={color} transparent={opacidad < 1} opacity={opacidad} depthWrite={opacidad >= 1} side={THREE.DoubleSide} />
      {bordes && <Edges color={bordes} threshold={20} />}
    </mesh>
  );
}

export function Inclinada({ inc, children }) {
  return (
    <group position={[0, m(inc.y), m(inc.z)]} rotation={[-inc.ang, 0, 0]}>
      <group position={[0, -m(inc.y), -m(inc.z)]}>{children}</group>
    </group>
  );
}

// Opacidad de todo un grupo: multiplica la que tenía cada material y la devuelve cuando f vuelve a 1
export function aplicarFade(raiz, f) {
  raiz.traverse((o) => {
    if (!o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mt of mats) {
      if (mt.userData.baseOp === undefined) {
        mt.userData.baseOp = mt.opacity;
        mt.userData.baseTr = mt.transparent;
        mt.userData.baseDw = mt.depthWrite;
      }
      const tr = mt.userData.baseTr || f < 0.999;
      if (mt.transparent !== tr) {
        mt.transparent = tr;
        mt.needsUpdate = true;
      }
      mt.opacity = mt.userData.baseOp * f;
      mt.depthWrite = f < 0.999 ? false : mt.userData.baseDw;
    }
  });
}
