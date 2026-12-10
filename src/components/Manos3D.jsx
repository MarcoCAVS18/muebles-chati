// Manos y herramientas del cableado animado. Todo en milímetros (el grupo de arriba escala a metros).
// Cada pieza se mueve desde afuera: el que la usa llama a api.current.aplicar({...}) en cada cuadro, así no se vuelve a
// dibujar React 60 veces por segundo.
//
// Mano: la muñeca en el origen, los dedos hacia +X, la palma mira a −Y y el pulgar queda hacia +Z (mano derecha; lado −1
// la espeja). Pose: cierre (0 abierta, 1 puño), pinza (pulgar contra índice) e indice (el índice estirado, para apretar).
import React, { useImperativeHandle, useMemo, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';

const PIEL = '#e0ae8f';
const PIEL_OSCURA = '#c98f70';
const MANGA = '#34425a';
const sinRayo = () => null;

function aplicarBase(g, a) {
  if (!g) return;
  g.visible = a.visible !== false;
  if (a.pos) g.position.set(a.pos[0], a.pos[1], a.pos[2]);
  if (a.quat) g.quaternion.copy(a.quat);
}

// Dedos: largos de las tres falanges y radio
const DEDOS = [
  { z: 27, l: [44, 26, 21], r: 8.6 }, // índice
  { z: 9, l: [48, 29, 23], r: 9 }, // medio
  { z: -9, l: [45, 27, 22], r: 8.6 }, // anular
  { z: -26, l: [36, 21, 18], r: 7.6 }, // meñique
];

function Falange({ largo, radio, children, refJ }) {
  return (
    <group ref={refJ}>
      <mesh position={[largo / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]} raycast={sinRayo}>
        <capsuleGeometry args={[radio, Math.max(0.1, largo - radio), 4, 10]} />
        <meshStandardMaterial color={PIEL} roughness={0.62} />
      </mesh>
      <group position={[largo, 0, 0]}>{children}</group>
    </group>
  );
}

export const Mano = forwardRef(function Mano({ lado = 1 }, ref) {
  const g = useRef();
  const juntas = useRef(DEDOS.map(() => [null, null, null]));
  const pulgar = useRef([null, null]);
  useImperativeHandle(ref, () => ({
    aplicar(a) {
      aplicarBase(g.current, a);
      if (a.visible === false) return;
      const cierre = a.cierre ?? 0.15;
      const pinza = a.pinza ?? 0;
      const indice = a.indice ?? 0;
      DEDOS.forEach((d, i) => {
        // El índice: estirado si se aprieta un botón, a medias en la pinza
        let c = cierre;
        if (i === 0) c = indice > 0 ? cierre * (1 - indice) : Math.max(cierre, pinza * 0.5);
        else if (pinza > 0) c = Math.max(cierre, pinza * (0.45 + i * 0.12));
        const [j1, j2, j3] = juntas.current[i];
        if (j1) j1.rotation.z = -c * 1.3;
        if (j2) j2.rotation.z = -c * 1.55;
        if (j3) j3.rotation.z = -c * 1.05;
      });
      const [p1, p2] = pulgar.current;
      const k = Math.max(pinza, cierre * 0.75);
      if (p1) {
        p1.rotation.y = -0.85 + 0.62 * k;
        p1.rotation.z = -0.3 - 0.35 * k;
      }
      if (p2) p2.rotation.z = -0.15 - 0.75 * k;
    },
  }));
  return (
    <group ref={g} visible={false}>
      <group scale={[1, 1, lado]}>
        {/* Antebrazo con la manga y la muñeca */}
        <mesh position={[-95, 0, 0]} rotation={[0, 0, Math.PI / 2]} raycast={sinRayo}>
          <cylinderGeometry args={[34, 38, 130, 18]} />
          <meshStandardMaterial color={MANGA} roughness={0.85} />
        </mesh>
        <mesh position={[-14, 0, 0]} rotation={[0, 0, Math.PI / 2]} raycast={sinRayo}>
          <cylinderGeometry args={[25, 28, 34, 16]} />
          <meshStandardMaterial color={PIEL} roughness={0.62} />
        </mesh>
        {/* Palma: una placa redondeada con los bordes blandos y la base del pulgar */}
        <RoundedBox args={[84, 24, 78]} radius={11} smoothness={4} position={[46, 0, 0]} raycast={sinRayo}>
          <meshStandardMaterial color={PIEL} roughness={0.62} />
        </RoundedBox>
        <mesh position={[30, -6, 26]} scale={[30, 13, 18]} raycast={sinRayo}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshStandardMaterial color={PIEL} roughness={0.62} />
        </mesh>
        {/* Nudillos: cuatro bultos en el dorso, se ve de qué lado está */}
        {DEDOS.map((d, i) => (
          <mesh key={i} position={[86, 7, d.z]} scale={[9, 6, d.r * 0.95]} raycast={sinRayo}>
            <sphereGeometry args={[1, 12, 8]} />
            <meshStandardMaterial color={PIEL_OSCURA} roughness={0.7} />
          </mesh>
        ))}
        {DEDOS.map((d, i) => (
          <group key={i} position={[88, -1, d.z]}>
            <Falange largo={d.l[0]} radio={d.r} refJ={(el) => (juntas.current[i][0] = el)}>
              <Falange largo={d.l[1]} radio={d.r * 0.94} refJ={(el) => (juntas.current[i][1] = el)}>
                <Falange largo={d.l[2]} radio={d.r * 0.88} refJ={(el) => (juntas.current[i][2] = el)}>
                  {/* Uña */}
                  <mesh position={[-d.l[2] * 0.25, d.r * 0.62, 0]} raycast={sinRayo}>
                    <boxGeometry args={[d.l[2] * 0.6, 1.6, d.r * 1.15]} />
                    <meshStandardMaterial color="#f2d2c2" roughness={0.3} />
                  </mesh>
                </Falange>
              </Falange>
            </Falange>
          </group>
        ))}
        {/* Pulgar: sale del costado de la palma */}
        <group position={[18, -6, 34]}>
          <Falange largo={36} radio={11} refJ={(el) => (pulgar.current[0] = el)}>
            <Falange largo={30} radio={10} refJ={(el) => (pulgar.current[1] = el)}>
              <mesh position={[-8, 6.5, 0]} raycast={sinRayo}>
                <boxGeometry args={[16, 1.6, 12]} />
                <meshStandardMaterial color="#f2d2c2" roughness={0.3} />
              </mesh>
            </Falange>
          </Falange>
        </group>
      </group>
    </group>
  );
});

// Dónde quedan las yemas del índice y del pulgar en la pinza (coordenadas de la mano): sirve para llevar un objeto entre ellas
export const PINZA_PUNTA = [148, -30, 16];
// Dónde queda la yema del índice estirado
export const INDICE_PUNTA = [180, -2, 27];

/* ---------- Herramientas ---------- */
// Cada una con su punto de trabajo en el origen. Eje X: el del cable; eje Y: hacia quien la usa (mangos)

const METAL = '#9aa3ab';
const OSCURO = '#2b2f33';

// Pelacables automático: mordazas en el origen y mangos hacia +Y
export const Pelacables = forwardRef(function Pelacables(_, ref) {
  const g = useRef();
  const arriba = useRef();
  const abajo = useRef();
  useImperativeHandle(ref, () => ({
    aplicar(a) {
      aplicarBase(g.current, a);
      const c = a.cierre ?? 0;
      const ab = 4 + 9 * (1 - c);
      if (arriba.current) arriba.current.position.z = ab;
      if (abajo.current) abajo.current.position.z = -ab;
    },
  }));
  return (
    <group ref={g} visible={false}>
      <group ref={arriba}>
        <mesh position={[0, 6, 5]} raycast={sinRayo}>
          <boxGeometry args={[18, 22, 10]} />
          <meshStandardMaterial color={METAL} metalness={0.6} roughness={0.35} />
        </mesh>
      </group>
      <group ref={abajo}>
        <mesh position={[0, 6, -5]} raycast={sinRayo}>
          <boxGeometry args={[18, 22, 10]} />
          <meshStandardMaterial color={METAL} metalness={0.6} roughness={0.35} />
        </mesh>
      </group>
      <mesh position={[0, 26, 0]} raycast={sinRayo}>
        <boxGeometry args={[26, 22, 34]} />
        <meshStandardMaterial color={OSCURO} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 95, s * 11]} rotation={[s * 0.06, 0, 0]} raycast={sinRayo}>
          <boxGeometry args={[18, 125, 13]} />
          <meshStandardMaterial color={s > 0 ? '#d32f2f' : '#212121'} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
});

// Crimpadoras de mano (trinquete, punteras y hexagonal de palanca larga): cabeza con la matriz en el origen y dos mangos
export const Crimpadora = forwardRef(function Crimpadora({ tipo = 'trinquete' }, ref) {
  const g = useRef();
  const mangoA = useRef();
  const mangoB = useRef();
  const mordaza = useRef();
  const grande = tipo === 'hexagonal';
  const largo = grande ? 360 : tipo === 'punteras' ? 170 : 200;
  const colores = tipo === 'punteras' ? ['#f9a825', '#212121'] : grande ? ['#ef6c00', '#ef6c00'] : ['#c62828', '#1565c0'];
  const cab = grande ? [34, 44, 50] : [22, 30, 34];
  useImperativeHandle(ref, () => ({
    aplicar(a) {
      aplicarBase(g.current, a);
      const c = a.cierre ?? 0;
      const ang = (grande ? 0.22 : 0.2) * (1 - c) + 0.025;
      if (mangoA.current) mangoA.current.rotation.x = ang;
      if (mangoB.current) mangoB.current.rotation.x = -ang;
      if (mordaza.current) mordaza.current.position.z = 3 + 8 * (1 - c);
    },
  }));
  return (
    <group ref={g} visible={false}>
      {/* Cabeza: la parte fija con la matriz y la móvil que cierra */}
      <mesh position={[0, 0, -cab[2] / 4]} raycast={sinRayo}>
        <boxGeometry args={[cab[0], cab[1], cab[2] / 2]} />
        <meshStandardMaterial color={OSCURO} metalness={0.5} roughness={0.4} />
      </mesh>
      <group ref={mordaza}>
        <mesh position={[0, 0, cab[2] / 4]} raycast={sinRayo}>
          <boxGeometry args={[cab[0], cab[1], cab[2] / 2]} />
          <meshStandardMaterial color="#454b52" metalness={0.5} roughness={0.4} />
        </mesh>
      </group>
      <mesh position={[0, cab[1] / 2 + 8, 0]} raycast={sinRayo}>
        <boxGeometry args={[cab[0] * 0.8, 16, cab[2] * 0.9]} />
        <meshStandardMaterial color={METAL} metalness={0.6} roughness={0.35} />
      </mesh>
      {[mangoA, mangoB].map((r, i) => (
        <group key={i} ref={r} position={[0, cab[1] / 2 + 14, 0]}>
          <mesh position={[0, largo * 0.32, 0]} raycast={sinRayo}>
            <boxGeometry args={[grande ? 16 : 11, largo * 0.42, grande ? 16 : 11]} />
            <meshStandardMaterial color={METAL} metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, largo * 0.75, 0]} raycast={sinRayo}>
            <boxGeometry args={[grande ? 24 : 17, largo * 0.48, grande ? 24 : 17]} />
            <meshStandardMaterial color={colores[i]} roughness={0.75} />
          </mesh>
        </group>
      ))}
    </group>
  );
});

// Crimpadora hidráulica: cabeza en C en el origen, cuerpo hacia +Y y la palanca que se bombea
export const Hidraulica = forwardRef(function Hidraulica(_, ref) {
  const g = useRef();
  const palanca = useRef();
  const piston = useRef();
  useImperativeHandle(ref, () => ({
    aplicar(a) {
      aplicarBase(g.current, a);
      if (palanca.current) palanca.current.rotation.x = 0.15 + 0.55 * (a.bomba ?? 0);
      if (piston.current) piston.current.position.z = 10 + 14 * (1 - (a.cierre ?? 0));
    },
  }));
  return (
    <group ref={g} visible={false}>
      <mesh position={[0, 0, -22]} raycast={sinRayo}>
        <boxGeometry args={[34, 44, 14]} />
        <meshStandardMaterial color="#8e1b1b" metalness={0.4} roughness={0.4} />
      </mesh>
      <group ref={piston}>
        <mesh position={[0, 0, 0]} raycast={sinRayo}>
          <boxGeometry args={[30, 30, 10]} />
          <meshStandardMaterial color={METAL} metalness={0.6} roughness={0.3} />
        </mesh>
      </group>
      <mesh position={[0, 30, -10]} raycast={sinRayo}>
        <boxGeometry args={[34, 20, 38]} />
        <meshStandardMaterial color="#8e1b1b" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[0, 150, -10]} raycast={sinRayo}>
        <cylinderGeometry args={[24, 24, 220, 20]} />
        <meshStandardMaterial color="#c62828" metalness={0.3} roughness={0.45} />
      </mesh>
      <mesh position={[0, 290, -10]} raycast={sinRayo}>
        <boxGeometry args={[22, 60, 22]} />
        <meshStandardMaterial color="#212121" roughness={0.8} />
      </mesh>
      <group ref={palanca} position={[0, 250, 16]}>
        <mesh position={[0, 90, 0]} raycast={sinRayo}>
          <boxGeometry args={[16, 180, 14]} />
          <meshStandardMaterial color="#212121" roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
});

// Pistola de calor: la boquilla en el origen apunta a −Y; el mango cuelga hacia −X
export const PistolaCalor = forwardRef(function PistolaCalor(_, ref) {
  const g = useRef();
  const llama = useRef();
  useImperativeHandle(ref, () => ({
    aplicar(a) {
      aplicarBase(g.current, a);
      if (llama.current) {
        llama.current.visible = (a.calor ?? 0) > 0.02;
        llama.current.material.opacity = 0.18 + 0.25 * (a.calor ?? 0);
      }
    },
  }));
  return (
    <group ref={g} visible={false}>
      <mesh position={[0, 14, 0]} raycast={sinRayo}>
        <cylinderGeometry args={[11, 14, 28, 18]} />
        <meshStandardMaterial color="#b0b7bd" metalness={0.7} roughness={0.3} emissive="#ff6d00" emissiveIntensity={0.25} />
      </mesh>
      <mesh position={[0, 105, 0]} raycast={sinRayo}>
        <cylinderGeometry args={[24, 22, 160, 20]} />
        <meshStandardMaterial color="#455a64" roughness={0.55} />
      </mesh>
      <mesh position={[0, 60, 0]} raycast={sinRayo}>
        <cylinderGeometry args={[24.5, 24.5, 14, 20]} />
        <meshStandardMaterial color="#fdd835" roughness={0.5} />
      </mesh>
      <mesh position={[-60, 150, 0]} rotation={[0, 0, 0.25]} raycast={sinRayo}>
        <boxGeometry args={[110, 34, 28]} />
        <meshStandardMaterial color="#212121" roughness={0.8} />
      </mesh>
      <mesh ref={llama} position={[0, -26, 0]} raycast={sinRayo}>
        <coneGeometry args={[16, 50, 16, 1, true]} />
        <meshBasicMaterial color="#ff9100" transparent opacity={0.3} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
});

// Llave de tubo con trinquete: el tubo envuelve la tuerca en el origen, a lo largo de Y; el mango sale hacia +X
export const Llave = forwardRef(function Llave({ tubo = 13 }, ref) {
  const g = useRef();
  const giro = useRef();
  useImperativeHandle(ref, () => ({
    aplicar(a) {
      aplicarBase(g.current, a);
      if (giro.current) giro.current.rotation.y = a.giro ?? 0;
    },
  }));
  return (
    <group ref={g} visible={false}>
      <group ref={giro}>
        <mesh position={[0, 16, 0]} raycast={sinRayo}>
          <cylinderGeometry args={[tubo * 0.85, tubo * 0.85, 32, 18]} />
          <meshStandardMaterial color={METAL} metalness={0.75} roughness={0.25} />
        </mesh>
        <mesh position={[0, 38, 0]} raycast={sinRayo}>
          <cylinderGeometry args={[16, 16, 14, 20]} />
          <meshStandardMaterial color={METAL} metalness={0.75} roughness={0.25} />
        </mesh>
        <mesh position={[110, 40, 0]} rotation={[0, 0, Math.PI / 2]} raycast={sinRayo}>
          <cylinderGeometry args={[6, 6, 200, 12]} />
          <meshStandardMaterial color={METAL} metalness={0.75} roughness={0.25} />
        </mesh>
        <mesh position={[190, 40, 0]} rotation={[0, 0, Math.PI / 2]} raycast={sinRayo}>
          <cylinderGeometry args={[11, 11, 90, 14]} />
          <meshStandardMaterial color="#212121" roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
});

// Destornillador: la punta en el origen y el eje hacia +Y
export const Destornillador = forwardRef(function Destornillador(_, ref) {
  const g = useRef();
  const giro = useRef();
  useImperativeHandle(ref, () => ({
    aplicar(a) {
      aplicarBase(g.current, a);
      if (giro.current) giro.current.rotation.y = a.giro ?? 0;
    },
  }));
  return (
    <group ref={g} visible={false}>
      <group ref={giro}>
        <mesh position={[0, 45, 0]} raycast={sinRayo}>
          <cylinderGeometry args={[2.6, 2.6, 90, 8]} />
          <meshStandardMaterial color={METAL} metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0, 1.5, 0]} raycast={sinRayo}>
          <boxGeometry args={[5, 3, 1]} />
          <meshStandardMaterial color={METAL} metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0, 98, 0]} raycast={sinRayo}>
          <cylinderGeometry args={[11, 8, 18, 14]} />
          <meshStandardMaterial color="#f9a825" roughness={0.6} />
        </mesh>
        <mesh position={[0, 145, 0]} raycast={sinRayo}>
          <cylinderGeometry args={[13, 13, 80, 6]} />
          <meshStandardMaterial color="#f9a825" roughness={0.6} />
        </mesh>
        <mesh position={[0, 145, 0]} raycast={sinRayo}>
          <cylinderGeometry args={[13.3, 13.3, 30, 6]} />
          <meshStandardMaterial color="#212121" roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
});

// Punta de prueba del multímetro: la punta en el origen y el cuerpo hacia +Y
export const Punta = forwardRef(function Punta({ color }, ref) {
  const g = useRef();
  useImperativeHandle(ref, () => ({ aplicar: (a) => aplicarBase(g.current, a) }));
  return (
    <group ref={g} visible={false}>
      <mesh position={[0, 10, 0]} raycast={sinRayo}>
        <cylinderGeometry args={[1, 0.4, 20, 8]} />
        <meshStandardMaterial color={METAL} metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0, 70, 0]} raycast={sinRayo}>
        <cylinderGeometry args={[5, 5, 100, 12]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      <mesh position={[0, 22, 0]} raycast={sinRayo}>
        <cylinderGeometry args={[7, 5, 4, 12]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
    </group>
  );
});

// Rollo de cinta
export const Cinta = forwardRef(function Cinta({ color = '#1b1b1b' }, ref) {
  const g = useRef();
  useImperativeHandle(ref, () => ({ aplicar: (a) => aplicarBase(g.current, a) }));
  return (
    <group ref={g} visible={false}>
      <mesh raycast={sinRayo}>
        <torusGeometry args={[20, 7, 10, 24]} />
        <meshStandardMaterial color={color} roughness={0.5} metalness={color === '#cfd8dc' ? 0.6 : 0} />
      </mesh>
    </group>
  );
});

// Ayuda para construir orientaciones: base ortonormal con X dado e Y lo más parecido posible al pedido
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _m = new THREE.Matrix4();
export function cuaternion(X, Y, out = new THREE.Quaternion()) {
  _x.set(X[0], X[1], X[2]).normalize();
  _y.set(Y[0], Y[1], Y[2]);
  _z.crossVectors(_x, _y);
  if (_z.lengthSq() < 1e-8) {
    _y.set(Math.abs(_x.y) < 0.9 ? 0 : 1, Math.abs(_x.y) < 0.9 ? 1 : 0, 0);
    _z.crossVectors(_x, _y);
  }
  _z.normalize();
  _y.crossVectors(_z, _x);
  _m.makeBasis(_x, _y, _z);
  return out.setFromRotationMatrix(_m);
}

// Un punto en coordenadas locales (de la mano o de la herramienta) llevado a las de la van
export function aMundo(pos, quat, local) {
  const v = new THREE.Vector3(local[0], local[1], local[2]).applyQuaternion(quat);
  return [pos[0] + v.x, pos[1] + v.y, pos[2] + v.z];
}

export function useCuaterniones(n) {
  return useMemo(() => Array.from({ length: n }, () => new THREE.Quaternion()), [n]);
}
