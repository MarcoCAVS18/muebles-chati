// Cableado animado: los equipos que se fijan, cada cable que se tiende por su recorrido, cada punta que se pela, se crimpa,
// se termocontrae y se monta, los WAGO, los empalmes, los precintos, los fusibles, los disyuntores y las manos con sus
// herramientas haciendo cada cosa. Todo sale de engine/cableado.js; acá solo se dibuja.
// Va dentro del grupo espejado del 3D y trabaja en milímetros (el grupo de abajo escala a metros).
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, Html } from '@react-three/drei';
import { estadoCableado, radioCable, radioCobre, PERNOS, WAGO, ABRAZADERA_FUERA, vec } from '../engine/cableado.js';
import { Mano, Pelacables, Crimpadora, Hidraulica, PistolaCalor, Llave, Destornillador, Punta, Cinta, cuaternion, PINZA_PUNTA, INDICE_PUNTA } from './Manos3D.jsx';

const { sum, res, esc, dot, cruz, lon, uni, mezcla, plano } = vec;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const sinRayo = () => null;
const Y = new THREE.Vector3(0, 1, 0);
const CIL = new THREE.CylinderGeometry(1, 1, 1, 12);
const CIL_ABIERTO = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
const HEX = new THREE.CylinderGeometry(1, 1, 1, 6);
const ESF = new THREE.SphereGeometry(1, 10, 8);

const COLOR = { '+': '#c62828', '-': '#1e1e1e', ac: '#e9ecee', s: '#7f8c96', cobre: '#d8894a', estano: '#c9ced3' };
const FUSIBLE_COLOR = { 1: '#212121', 2: '#9e9e9e', 3: '#7b1fa2', 5: '#c8a26b', 7.5: '#6d4c41', 10: '#e53935', 15: '#1e88e5', 20: '#fdd835', 25: '#eeeeee', 30: '#43a047', 40: '#ff9800' };
const FUNDA_AC = 40; // lo que se pela de la funda exterior del cable de 230 V

const mats = new Map();
function mat(color, extra = {}) {
  const k = `${color}|${JSON.stringify(extra)}`;
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra }));
  return mats.get(k);
}

// Un cilindro (geometría de radio 1 y alto 1 a lo largo de Y) entre dos puntos
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
function cilEntre(o, a, b, r) {
  _a.set(a[0], a[1], a[2]);
  _b.set(b[0], b[1], b[2]);
  const d = _b.clone().sub(_a);
  const l = d.length();
  if (l < 1e-6) {
    o.scale.set(0.0001, 0.0001, 0.0001);
    return;
  }
  o.position.copy(_a).add(_b).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(Y, d.divideScalar(l));
  o.scale.set(r, l, r);
}

function recortar(pts, s) {
  if (s <= 0) return [pts[0], pts[0]];
  let acc = 0;
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const l = lon(res(pts[i], pts[i - 1]));
    if (acc + l >= s) {
      out.push(mezcla(pts[i - 1], pts[i], l > 0 ? (s - acc) / l : 0));
      return out;
    }
    acc += l;
    out.push(pts[i]);
  }
  return out;
}
const largo = (pts) => pts.slice(1).reduce((s, p, i) => s + lon(res(p, pts[i])), 0);

/* ---------- Dónde está cada punta en un momento ---------- */
const OPS_LLEGA = new Set(['monta', 'inserta', 'enchufa', 'empalme', 'wago']);
const progreso = (rep, ev) => (ev ? clamp((rep.t - ev.t0) / ev.dur) : 1);

function offAbrazadera(x, st, ev, p) {
  if (x.borne !== 'auto-') return [0, 0, 0];
  let k = st.abrazadera === 'fuera' ? 1 : 0;
  if (ev && ev.tipo === 'abrazadera') {
    const q = suave(clamp((p - 0.4) / 0.5));
    k = ev.a === 'fuera' ? q : 1 - q;
  }
  return esc(ABRAZADERA_FUERA, k);
}

// Base de cada punta: X a lo largo del conductor (hacia la punta), Y la normal del borne (el ojal queda en el plano XZ)
function marcoDe(x) {
  if (x.tipo === 'ojal') return [x.u, x.n];
  if (x.tipo === 'puntera' || x.tipo === 'puntera3') return [x.u, x.tornillo];
  let y = plano(x.n || [0, 1, 0], x.u);
  if (lon(y) < 0.5) y = plano(x.a, x.u);
  if (lon(y) < 0.5) y = plano([0, 1, 0], x.u);
  return [x.u, y];
}

function origen(x, st, ev, p) {
  if (x.tipo === 'fijo') return x.tip;
  const etapa = st.etapa.get(x.key) || 0;
  const mont = sum(x.tip, offAbrazadera(x, st, ev, p));
  const trab = sum(x.tip, x.trabajo);
  const propio = ev && ev.ext === x.key;
  const llega = propio && (OPS_LLEGA.has(ev.tipo) || (ev.tipo === 'cinta' && x.tipo === 'sonda'));
  if (llega) {
    const q = ev.tipo === 'wago' ? clamp((p - 0.25) / 0.35) : clamp(p / 0.85);
    const mid = x.tipo === 'ojal' ? sum(mont, esc(x.n, 40)) : sum(mont, esc(x.u, -30));
    return q < 0.55 ? mezcla(trab, mid, suave(q / 0.55)) : mezcla(mid, mont, suave((q - 0.55) / 0.45));
  }
  // Prueba de tirón: el cable se mueve un poquito
  if (propio && ev.tipo === 'tiron') return sum(trab, esc(x.u, -3 * Math.sin(Math.PI * clamp((p - 0.2) / 0.6))));
  return etapa >= 7 ? mont : trab;
}

// Cuánto cobre (o funda) se ve desde la punta hacia atrás
function pelado(x, st, ev, p) {
  if (x.tipo === 'fijo') return 0;
  if (x.tipo === 'rj45' || x.tipo === 'sonda') return x.pelado;
  const etapa = st.etapa.get(x.key) || 0;
  const propio = ev && ev.ext === x.key;
  if (x.tipo === 'puntera3') {
    const total = FUNDA_AC + x.pelado;
    if (propio && ev.tipo === 'pelaFunda') return total * clamp((p - 0.3) / 0.45);
    return etapa >= 1 ? total : 0;
  }
  if (propio && ev.tipo === 'pela') return x.pelado * clamp((p - 0.3) / 0.45);
  return etapa >= 2 ? x.pelado : 0;
}

/* ---------- Cables ---------- */
function CableMm({ calcular, maxPts, r, color, vivo, version, opacidad = 1 }) {
  const seg = useRef();
  const jun = useRef();
  const o = useMemo(() => new THREE.Object3D(), []);
  const material = useMemo(() => (opacidad < 1 ? new THREE.MeshStandardMaterial({ color, roughness: 0.8, transparent: true, opacity: opacidad, depthWrite: false }) : mat(color)), [color, opacidad]);
  const actualizar = () => {
    if (!seg.current || !jun.current) return;
    const pts = calcular();
    for (let i = 0; i < maxPts - 1; i++) {
      if (pts && i < pts.length - 1) cilEntre(o, pts[i], pts[i + 1], r);
      else o.scale.set(0.0001, 0.0001, 0.0001);
      o.updateMatrix();
      seg.current.setMatrixAt(i, o.matrix);
    }
    o.quaternion.identity();
    for (let i = 0; i < maxPts; i++) {
      if (pts && i > 0 && i < pts.length - 1) {
        o.position.set(pts[i][0], pts[i][1], pts[i][2]);
        o.scale.set(r, r, r);
      } else o.scale.set(0.0001, 0.0001, 0.0001);
      o.updateMatrix();
      jun.current.setMatrixAt(i, o.matrix);
    }
    seg.current.instanceMatrix.needsUpdate = true;
    jun.current.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(actualizar, [version, calcular]);
  useFrame(() => {
    if (vivo) actualizar();
  });
  return (
    <group>
      <instancedMesh ref={seg} args={[CIL, material, Math.max(1, maxPts - 1)]} frustumCulled={false} raycast={sinRayo} />
      <instancedMesh ref={jun} args={[ESF, material, Math.max(1, maxPts)]} frustumCulled={false} raycast={sinRayo} />
    </group>
  );
}

// Trayecto de un cable en este momento: puntas donde estén, cortado si se está tendiendo
function trayectoAhora(M, c, st, ev, p) {
  const x0 = M.extremos.get(`${c.id}:0`);
  const x1 = M.extremos.get(`${c.id}:1`);
  const punta = (x) => {
    const O = origen(x, st, ev, p);
    if (x.tipo === 'fijo') return [x.tip, x.aprox];
    const ais = pelado(x, st, ev, p);
    const largoT = x.tipo === 'puntera3' ? FUNDA_AC + x.pelado : x.pelado;
    return [sum(O, esc(x.u, -ais)), sum(O, esc(x.u, -(largoT + 16)))];
  };
  const [e0, a0] = punta(x0);
  const [e1, a1] = punta(x1);
  const pts = [e0, a0, ...c.interior, a1, e1];
  if (ev && ev.tipo === 'tiende' && ev.cables.includes(c.id)) return recortar(pts, largo(pts) * suave(p));
  return pts;
}

/* ---------- Puntas: cobre, termocontraíble, terminal ---------- */
function ExtremoMm({ x, ctx, rep, vivo, version }) {
  const g = useRef();
  const parte = useRef({});
  const t = x.term;
  const rc = radioCobre(x.s);
  const ri = radioCable(x.s);
  const pel = x.pelado;
  const color = COLOR[x.polo] || COLOR.s;
  const quat = useMemo(() => {
    const [X, Yr] = marcoDe(x);
    return cuaternion(X, Yr);
  }, [x]);
  // Ojal: anillo con agujero, acostado en el plano XZ, centrado en el origen
  const anillo = useMemo(() => {
    if (x.tipo !== 'ojal') return null;
    const f = new THREE.Shape();
    f.absarc(0, 0, t.re, 0, Math.PI * 2, false);
    const h = new THREE.Path();
    h.absarc(0, 0, t.ri, 0, Math.PI * 2, true);
    f.holes.push(h);
    const geo = new THREE.ExtrudeGeometry(f, { depth: t.grosor, bevelEnabled: false, curveSegments: 24 });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, t.grosor / 2, 0);
    return geo;
  }, [x, t]);
  const set = (k) => (el) => (parte.current[k] = el);

  const actualizar = () => {
    if (!g.current) return;
    const { st, ev } = ctx.current;
    const p = progreso(rep, ev);
    const propio = ev && ev.ext === x.key;
    const op = propio ? ev.tipo : null;
    const et = st.etapa.get(x.key) || 0;
    const O = origen(x, st, ev, p);
    g.current.position.set(O[0], O[1], O[2]);
    g.current.quaternion.copy(quat);
    const P = parte.current;
    const ver = (k, v) => P[k] && (P[k].visible = v);
    const cil = (k, x0, x1, r) => {
      const m = P[k];
      if (!m) return;
      m.position.set((x0 + x1) / 2, 0, 0);
      m.scale.set(r, Math.max(0.01, x1 - x0), r);
    };
    // Cobre a la vista
    const ais = pelado(x, st, ev, p);
    const tapado = (x.tipo === 'puntera' || x.tipo === 'puntera3') && (et >= 4 || (op === 'terminal' && p > 0.8));
    if (x.tipo !== 'puntera3') {
      ver('cobre', ais > 0.3 && !tapado && x.tipo !== 'rj45' && x.tipo !== 'sonda');
      cil('cobre', -ais, 0, rc);
    }
    // El pedazo de aislación que sale con el pelacables
    const tira = op === 'pela' && p > 0.3 && p < 0.92 && x.tipo !== 'puntera3';
    ver('retazo', tira);
    if (tira) {
      const corr = (pel + 10) * suave(clamp((p - 0.3) / 0.45));
      cil('retazo', -pel + corr, corr, ri);
      P.retazo.material.opacity = 1 - clamp((p - 0.78) / 0.14);
    }
    // Termocontraíble (terminales de tubo)
    if (t.termo) {
      const vis = et >= 3 || op === 'termo';
      ver('termo', vis);
      if (vis) {
        const esp = -(pel + 80); // esperando sobre el cable
        const fin = -(pel + 12); // sobre el barril
        let x0 = et >= 6 ? fin : esp;
        let r = et >= 6 ? Math.max(rc + 1.2, ri) + 0.6 : Math.max(rc + 1.2, ri) * 1.55;
        if (op === 'termo') x0 = mezcla([-(pel + 230), 0, 0], [esp, 0, 0], suave(p))[0];
        if (op === 'calor') {
          x0 = mezcla([esp, 0, 0], [fin, 0, 0], suave(clamp(p / 0.28)))[0];
          r = THREE.MathUtils.lerp(Math.max(rc + 1.2, ri) * 1.55, Math.max(rc + 1.2, ri) + 0.6, suave(clamp((p - 0.3) / 0.55)));
        }
        cil('termo', x0, x0 + t.termo.largo, r);
        if (P.termo) P.termo.material.opacity = op === 'termo' ? clamp(p / 0.2) : 1;
      }
    }
    // Terminal
    const conTerminal = ['ojal', 'faston', 'puntera'].includes(x.tipo);
    if (conTerminal) {
      const vis = et >= 4 || op === 'terminal';
      ver('terminal', vis);
      if (vis && P.terminal) {
        const dx = op === 'terminal' ? 45 * (1 - suave(clamp(p / 0.8))) : 0;
        P.terminal.position.set(dx, 0, 0);
        const crimpado = et >= 5 || (op === 'crimpa' && p > 0.5);
        ver('barril', !crimpado);
        ver('barrilHex', crimpado);
        // La manga de los terminales aislados se contrae con el calor
        if (P.manga) {
          const k = et >= 6 ? 1 : op === 'calor' ? suave(clamp((p - 0.25) / 0.6)) : 0;
          const rM = THREE.MathUtils.lerp(rc + 2.4, Math.max(rc + 1.2, ri + 0.35), x.tipo === 'ojal' ? k : 0);
          P.manga.scale.set(rM, P.manga.scale.y, rM);
        }
      }
    }
    // Cinta sobre el terminal del negativo de la batería, hasta la puesta en marcha
    if (P.cinta) {
      const vis = (st.cinta.has(x.key) && op !== 'monta') || (op === 'cinta' && x.tipo !== 'sonda' && p > 0.15);
      P.cinta.visible = vis;
      if (vis) {
        const k = op === 'cinta' ? clamp((p - 0.15) / 0.7) : 1;
        P.cinta.scale.set(1, Math.max(0.05, k), 1);
      }
    }
    if (P.parche) P.parche.visible = x.tipo === 'sonda' && (et >= 7 || (op === 'cinta' && p > 0.55));
  };
  useLayoutEffect(actualizar, [version]);
  useFrame(() => {
    if (vivo) actualizar();
  });

  const barril = (largoB, r, extra = 0) => (
    <>
      <mesh ref={set('barril')} geometry={CIL} position={[(extra - largoB) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[r, largoB + extra, r]} material={mat(COLOR.estano, { metalness: 0.6, roughness: 0.3 })} raycast={sinRayo} />
      <mesh ref={set('barrilHex')} geometry={HEX} position={[(extra - largoB) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[r * 0.93, largoB + extra, r * 0.93]} material={mat('#aeb5bb', { metalness: 0.6, roughness: 0.35 })} visible={false} raycast={sinRayo} />
    </>
  );
  return (
    <group ref={g}>
      {/* El cobre y la aislación que sale al pelar */}
      {x.tipo !== 'puntera3' && (
        <group rotation={[0, 0, 0]}>
          <mesh ref={set('cobre')} geometry={CIL} rotation={[0, 0, Math.PI / 2]} material={mat(COLOR.cobre, { metalness: 0.7, roughness: 0.3 })} visible={false} raycast={sinRayo} />
        </group>
      )}
      <ParteX k="retazo" set={set} color={color} transparente />
      {t.termo && <ParteX k="termo" set={set} color={t.termo.color} abierto transparente />}
      {x.tipo === 'ojal' && (
        <group ref={set('terminal')} visible={false}>
          {t.aislado ? (
            <>
              {barril(pel + 1, rc + 0.7)}
              <mesh ref={set('manga')} geometry={CIL} position={[-(pel + 4) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[rc + 2.4, pel + 7, rc + 2.4]} material={mat(t.manga, { transparent: true, opacity: 0.88 })} raycast={sinRayo} />
            </>
          ) : (
            barril(pel + 1, rc + 1.1, 3)
          )}
          <mesh position={[(3 + t.re * 0.5) / 2 + 1, 0, 0]} material={mat(COLOR.estano, { metalness: 0.6, roughness: 0.3 })} raycast={sinRayo}>
            <boxGeometry args={[t.re * 0.6 + 3, t.grosor, t.re * 1.3]} />
          </mesh>
          <mesh geometry={anillo} position={[t.re + 3, 0, 0]} material={mat(COLOR.estano, { metalness: 0.6, roughness: 0.3 })} raycast={sinRayo} />
        </group>
      )}
      {x.tipo === 'faston' && (
        <group ref={set('terminal')} visible={false}>
          {barril(pel + 1, rc + 0.7)}
          <mesh ref={set('manga')} geometry={CIL} position={[-(pel + 4) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[rc + 2.4, pel + 7, rc + 2.4]} material={mat(t.manga, { transparent: true, opacity: 0.9 })} raycast={sinRayo} />
          <mesh position={[5.5, 0, 0]} material={mat(COLOR.estano, { metalness: 0.6, roughness: 0.3 })} raycast={sinRayo}>
            <boxGeometry args={[9, 2.4, 7.6]} />
          </mesh>
        </group>
      )}
      {x.tipo === 'puntera' && (
        <group ref={set('terminal')} visible={false}>
          {barril(pel, rc + 0.35)}
          <mesh geometry={CIL} position={[-pel - 2.5, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[Math.max(ri + 0.8, rc + 1.6), 6, Math.max(ri + 0.8, rc + 1.6)]} material={mat(t.collar)} raycast={sinRayo} />
        </group>
      )}
      {x.tipo === 'rj45' && (
        <mesh position={[-10, 0, 0]} material={mat('#d6e6f2', { transparent: true, opacity: 0.8 })} raycast={sinRayo}>
          <boxGeometry args={[20, 11.5, 13.5]} />
        </mesh>
      )}
      {x.tipo === 'sonda' && (
        <>
          <mesh geometry={CIL} position={[-7, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[2.4, 14, 2.4]} material={mat(COLOR.estano, { metalness: 0.7 })} raycast={sinRayo} />
          <mesh ref={set('parche')} position={[-3, 0, 0]} visible={false} material={mat('#cfd8dc', { metalness: 0.7, roughness: 0.3 })} raycast={sinRayo}>
            <boxGeometry args={[3, 34, 44]} />
          </mesh>
        </>
      )}
      {x.tipo === 'ojal' && (
        <mesh ref={set('cinta')} position={[t.re + 3, 0, 0]} visible={false} material={mat('#111111', { roughness: 0.4 })} raycast={sinRayo}>
          <cylinderGeometry args={[t.re + 2.5, t.re + 2.5, t.grosor + 6, 20]} />
        </mesh>
      )}
    </group>
  );
}

// Un tubo a lo largo de X (la geometría es la de radio 1 y alto 1; se escala desde afuera)
function ParteX({ k, set, color, abierto, transparente }) {
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.6, transparent: !!transparente, opacity: 1, side: abierto ? THREE.DoubleSide : THREE.FrontSide }), [color, abierto, transparente]);
  return (
    <group rotation={[0, 0, 0]}>
      <mesh ref={set(k)} geometry={abierto ? CIL_ABIERTO : CIL} material={material} visible={false} raycast={sinRayo} rotation={[0, 0, Math.PI / 2]} />
    </group>
  );
}

// Punta del cable de 230 V: la funda se pela y salen los tres hilos, cada uno con su puntera
function ExtremoAC({ x, ctx, rep, vivo, version }) {
  const g = useRef();
  const hilos = useRef([]);
  const quat = useMemo(() => cuaternion(x.u, x.tornillo), [x]);
  const lat = useMemo(() => [-9, 0, 9], []);
  const colores = ['#8d6e63', '#c0ca33', '#1e63c4']; // L marrón, tierra verde y amarillo, N azul
  const pel = x.pelado;
  const actualizar = () => {
    if (!g.current) return;
    const { st, ev } = ctx.current;
    const p = progreso(rep, ev);
    const O = origen(x, st, ev, p);
    g.current.position.set(O[0], O[1], O[2]);
    g.current.quaternion.copy(quat);
    const et = st.etapa.get(x.key) || 0;
    const op = ev && ev.ext === x.key ? ev.tipo : null;
    const funda = pelado(x, st, ev, p);
    const pelados = et >= 2 || (op === 'pela' && p > 0.5);
    const conPuntera = et >= 4 || (op === 'terminal' && p > 0.5);
    hilos.current.forEach((h, i) => {
      if (!h) return;
      h.grupo.visible = funda > 2;
      const z = lat[i] * clamp(funda / (FUNDA_AC + pel));
      const ini = [-funda, 0, 0];
      const finH = [pelados ? -pel : 0, 0, z];
      const o = h.aisl;
      cilEntre(o, ini, finH, 1.45);
      h.cobre.visible = pelados;
      cilEntre(h.cobre, [-pel, 0, z], [0, 0, z], conPuntera ? 1.15 : 0.85);
      h.cobre.material = conPuntera ? mat(COLOR.estano, { metalness: 0.6 }) : mat(COLOR.cobre, { metalness: 0.7 });
      h.collar.visible = conPuntera;
      cilEntre(h.collar, [-pel - 5, 0, z], [-pel + 0.5, 0, z], 2.3);
    });
  };
  useLayoutEffect(actualizar, [version]);
  useFrame(() => {
    if (vivo) actualizar();
  });
  return (
    <group ref={g}>
      {lat.map((_, i) => {
        const h = {};
        hilos.current[i] = h;
        return (
          <group key={i} ref={(el) => (h.grupo = el)}>
            <mesh ref={(el) => (h.aisl = el)} geometry={CIL} material={mat(colores[i])} raycast={sinRayo} />
            <mesh ref={(el) => (h.cobre = el)} geometry={CIL} material={mat(COLOR.cobre)} raycast={sinRayo} />
            <mesh ref={(el) => (h.collar = el)} geometry={CIL} material={mat('#222222')} raycast={sinRayo} />
          </group>
        );
      })}
    </group>
  );
}

/* ---------- WAGO y empalmes ---------- */
function Junta({ j, M, ctx, rep, vivo, version }) {
  const g = useRef();
  const palancas = useRef([]);
  const manga = useRef();
  const quat = useMemo(() => cuaternion(j.e, j.up), [j]);
  const ancho = j.puertos * WAGO.paso + 0.8;
  const actualizar = () => {
    if (!g.current) return;
    const { st, ev } = ctx.current;
    const p = progreso(rep, ev);
    g.current.position.set(j.S[0], j.S[1], j.S[2]);
    g.current.quaternion.copy(quat);
    if (j.tipo === 'wago') {
      palancas.current.forEach((pl, i) => {
        if (!pl) return;
        let ab = 0;
        const key = j.ocupantes.find((k) => M.extremos.get(k).puerto === i);
        if (ev && ev.tipo === 'wago' && ev.ext === key) ab = p < 0.25 ? suave(p / 0.25) : p < 0.6 ? 1 : 1 - suave(clamp((p - 0.6) / 0.25));
        pl.rotation.z = -1.45 * ab;
      });
    } else if (manga.current) {
      let k = st.calor.has(j.id) ? 1 : 0;
      if (ev && ev.tipo === 'calor' && ev.junta === j.id) k = suave(clamp((p - 0.25) / 0.6));
      const r = THREE.MathUtils.lerp(3.9, 2.9, k);
      manga.current.scale.set(r, 26, r);
    }
  };
  useLayoutEffect(actualizar, [version]);
  useFrame(() => {
    if (vivo) actualizar();
  });
  if (j.tipo === 'empalme') {
    const color = M.extremos.get(j.ocupantes[0]).term.manga;
    return (
      <group ref={g}>
        <mesh ref={manga} geometry={CIL} rotation={[0, 0, Math.PI / 2]} scale={[3.9, 26, 3.9]} material={mat(color, { transparent: true, opacity: 0.7 })} raycast={sinRayo} />
        <mesh geometry={CIL} rotation={[0, 0, Math.PI / 2]} scale={[2.2, 14, 2.2]} material={mat(COLOR.estano, { metalness: 0.6 })} raycast={sinRayo} />
      </group>
    );
  }
  return (
    <group ref={g}>
      <mesh raycast={sinRayo}>
        <boxGeometry args={[WAGO.prof, WAGO.alto, ancho]} />
        <meshStandardMaterial color="#e6eaee" transparent opacity={0.55} roughness={0.25} depthWrite={false} />
        <Edges color="#8a949c" />
      </mesh>
      {Array.from({ length: j.puertos }, (_, i) => (
        // Palanca: bisagra atrás arriba; cerrada queda acostada sobre el cuerpo y abierta se para
        <group key={i} position={[WAGO.prof / 2 - 1.5, WAGO.alto / 2, (i - (j.puertos - 1) / 2) * WAGO.paso]} ref={(el) => (palancas.current[i] = el)}>
          <mesh position={[-7, 1.1, 0]} raycast={sinRayo}>
            <boxGeometry args={[14, 2.2, WAGO.paso - 1]} />
            <meshStandardMaterial color="#ff8f00" roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ---------- Bornes: espárragos, tuercas, borneras y patas faston ---------- */
const LARGO_PERNO = { M8: 22, M6: 16, M5: 12, M4: 10 };
function Borne({ b, M, ctx, rep, vivo, version }) {
  const tuerca = useRef();
  const perno = useRef();
  const quat = useMemo(() => {
    let X = plano([0, 0, 1], b.n);
    if (lon(X) < 0.5) X = plano([1, 0, 0], b.n);
    return cuaternion(X, b.n);
  }, [b]);
  const pr = b.perno ? PERNOS[b.perno] : null;
  const altura = useMemo(() => b.extremos.reduce((s, k) => s + M.extremos.get(k).term.grosor, 0) + (b.base || 0), [b, M]);
  const actualizar = () => {
    const { st, ev } = ctx.current;
    const p = progreso(rep, ev);
    const g = tuerca.current;
    if (!pr) return;
    if (!g) return;
    const ult = b.extremos.length ? b.extremos[b.extremos.length - 1] : null;
    const listo = ult && (st.etapa.get(ult) || 0) >= 8 && b.extremos.every((k) => (st.etapa.get(k) || 0) >= 7);
    const enCurso = ev && ev.tipo === 'aprieta' && ev.todos && ev.todos.some((k) => b.extremos.includes(k));
    g.visible = !!listo || !!enCurso;
    const off = b.id === 'auto-' ? (() => {
      let k = st.abrazadera === 'fuera' ? 1 : 0;
      if (ev && ev.tipo === 'abrazadera') {
        const q = suave(clamp((p - 0.4) / 0.5));
        k = ev.a === 'fuera' ? q : 1 - q;
      }
      return esc(ABRAZADERA_FUERA, k);
    })() : [0, 0, 0];
    if (perno.current) perno.current.position.set(b.p[0] + off[0], b.p[1] + off[1], b.p[2] + off[2]);
    const baja = enCurso ? 45 * (1 - suave(clamp(p / 0.25))) + 4 * (1 - clamp((p - 0.25) / 0.6)) : 0;
    const P = sum(sum(b.p, off), esc(b.n, altura + baja));
    g.position.set(P[0], P[1], P[2]);
    g.quaternion.copy(quat);
    if (enCurso) g.children[0].rotation.y = -Math.max(0, p - 0.25) * Math.PI * 2 * 3;
  };
  useLayoutEffect(actualizar, [version]);
  useFrame(() => {
    if (vivo) actualizar();
  });
  const pol = b.polo === '+' ? '#d32f2f' : b.polo === '-' ? '#1e1e1e' : '#607d8b';
  if (b.tipo === 'perno') {
    const L = LARGO_PERNO[b.perno] || 16;
    const P0 = b.p;
    return (
      <>
        <group ref={perno} position={P0} quaternion={quat}>
          <mesh geometry={CIL} position={[0, L / 2, 0]} scale={[pr.ri - 0.3, L, pr.ri - 0.3]} material={mat('#b9a26a', { metalness: 0.7, roughness: 0.3 })} raycast={sinRayo} />
          <mesh geometry={CIL} position={[0, 0.6, 0]} scale={[pr.re + 2.5, 1.2, pr.re + 2.5]} material={mat(pol)} raycast={sinRayo} />
          {b.equipo === 'bateriaAuto' && (
            // Abrazadera de plomo del borne de la batería del auto
            <mesh position={[0, -8, 0]} raycast={sinRayo}>
              <boxGeometry args={[26, 16, 34]} />
              <meshStandardMaterial color="#9ea4a8" metalness={0.5} roughness={0.5} />
            </mesh>
          )}
        </group>
        <group ref={tuerca} visible={false}>
          <group>
            <mesh geometry={CIL} position={[0, 0.75, 0]} scale={[pr.re * 1.05, 1.5, pr.re * 1.05]} material={mat('#b0b7bd', { metalness: 0.75, roughness: 0.25 })} raycast={sinRayo} />
            <mesh geometry={CIL} position={[0, 2.5, 0]} scale={[pr.tuerca * 1.0, 2, pr.tuerca * 1.0]} material={mat('#8f979e', { metalness: 0.75, roughness: 0.25 })} raycast={sinRayo} />
            <mesh geometry={HEX} position={[0, 3.5 + pr.alto / 2, 0]} scale={[pr.tuerca * 1.12, pr.alto, pr.tuerca * 1.12]} material={mat('#c3c9ce', { metalness: 0.8, roughness: 0.2 })} raycast={sinRayo} />
          </group>
        </group>
      </>
    );
  }
  if (b.tipo === 'bornera') {
    const x = M.extremos.get(b.extremos[0]);
    const T = x && x.tornillo ? x.tornillo : plano([0, 1, 0], b.n);
    const q = cuaternion(b.n, T);
    const ancho = x && x.tipo === 'puntera3' ? 30 : 12;
    return (
      <group position={b.p} quaternion={q}>
        <mesh position={[5, 0, 0]} raycast={sinRayo}>
          <boxGeometry args={[10, 12, ancho]} />
          <meshStandardMaterial color={b.polo === 'ac' ? '#eceff1' : '#2e7d32'} roughness={0.6} />
        </mesh>
        {(x && x.tipo === 'puntera3' ? [-9, 0, 9] : [0]).map((z) => (
          <mesh key={z} geometry={CIL} position={[5, 6.8, z]} scale={[3, 1.6, 3]} material={mat('#b0b7bd', { metalness: 0.8 })} raycast={sinRayo} />
        ))}
      </group>
    );
  }
  if (b.tipo === 'faston') {
    return (
      <group position={b.p} quaternion={cuaternion(b.n, [0, 1, 0])}>
        <mesh position={[5, 0, 0]} material={mat(COLOR.estano, { metalness: 0.7 })} raycast={sinRayo}>
          <boxGeometry args={[9, 6.3, 0.8]} />
        </mesh>
      </group>
    );
  }
  if (b.tipo === 'rj45') {
    return (
      <group position={b.p} quaternion={cuaternion(b.n, [0, 1, 0])}>
        <mesh position={[-0.5, 0, 0]} material={mat('#111111')} raycast={sinRayo}>
          <boxGeometry args={[1.5, 14, 16]} />
        </mesh>
      </group>
    );
  }
  return null;
}

/* ---------- Equipos ---------- */
function Equipo({ e, ev, ctx, rep, vivo, version, fijo }) {
  const g = useRef();
  const tornillos = useRef([]);
  const palanca = useRef();
  const fusibleANL = useRef();
  const actualizar = () => {
    if (!g.current) return;
    const { st } = ctx.current;
    const evA = ctx.current.ev;
    const p = progreso(rep, evA);
    const llega = evA && evA.tipo === 'fija' && evA.equipo === e.id;
    g.current.visible = st.equipos.has(e.id) || llega;
    let off = [0, 0, 0];
    if (llega) {
      const k = 1 - suave(clamp(p / 0.3));
      off = esc(evA.eje, -140 * k);
    }
    g.current.position.set(off[0], off[1], off[2]);
    const n = fijo ? fijo.tornillos.length : 0;
    tornillos.current.forEach((tz, i) => {
      if (!tz) return;
      const hecho = st.equipos.has(e.id) || (llega && p > 0.35 + ((i + 1) * 0.65) / Math.max(1, n));
      const entrando = llega && !hecho && p > 0.35 + (i * 0.65) / Math.max(1, n);
      tz.visible = hecho || entrando;
      const fr = entrando ? 1 - clamp((p - 0.35 - (i * 0.65) / n) / (0.65 / n)) : 0;
      const P = fijo.tornillos[i];
      const D = esc(fijo.eje, -14 * fr);
      tz.position.set(P[0] + D[0], P[1] + D[1], P[2] + D[2]);
      tz.quaternion.setFromUnitVectors(Y, new THREE.Vector3(-fijo.eje[0], -fijo.eje[1], -fijo.eje[2]));
    });
    if (palanca.current) {
      let on = st.interruptores.get(e.id) === 'on' ? 1 : 0;
      if (evA && evA.tipo === 'interruptor' && evA.equipo === e.id) {
        const q = suave(clamp((p - 0.35) / 0.3));
        on = evA.a === 'on' ? q : 1 - q;
      }
      palanca.current.rotation.z = (1 - on) * 0.9;
    }
    if (fusibleANL.current) {
      const puesto = st.anl.has(e.id);
      const enCurso = evA && evA.tipo === 'fusibleANL' && evA.equipo === e.id;
      fusibleANL.current.visible = puesto || enCurso;
      fusibleANL.current.position.y = enCurso ? 60 * (1 - suave(clamp(p / 0.7))) : 0;
    }
  };
  useLayoutEffect(actualizar, [version]);
  useFrame(() => {
    if (vivo) actualizar();
  });
  const cx = e.x + e.sx / 2;
  const cy = e.y + e.sy / 2;
  const cz = e.z + e.sz / 2;
  const esDisyuntor = /^cortacircuitos/.test(e.id);
  const esANL = e.id === 'anl' || e.id === 'fusiblePrincipal';
  return (
    <group ref={g} visible={false}>
      <mesh position={[cx, cy, cz]} raycast={sinRayo}>
        <boxGeometry args={[e.sx, e.sy, e.sz]} />
        <meshStandardMaterial color={e.color || '#607d8b'} roughness={0.55} emissive={e.emisivo ? e.color : '#000000'} emissiveIntensity={e.emisivo ? 0.6 : 0} transparent={e.id === 'nevera'} opacity={e.id === 'nevera' ? 0.55 : 1} depthWrite={e.id !== 'nevera'} />
        <Edges color="#111111" />
      </mesh>
      {esDisyuntor && (
        // Palanca de rearme: acostada cerrado (ON), levantada abierto (OFF)
        <group position={[e.x + e.sx * 0.72, e.y + e.sy, cz]} ref={palanca}>
          <mesh position={[-13, 3, 0]} raycast={sinRayo}>
            <boxGeometry args={[26, 6, 16]} />
            <meshStandardMaterial color="#fbc02d" roughness={0.5} />
          </mesh>
        </group>
      )}
      {esDisyuntor && (
        <mesh position={[e.x + 18, e.y + e.sy + 3, cz - 22]} raycast={sinRayo}>
          <cylinderGeometry args={[5, 5, 6, 16]} />
          <meshStandardMaterial color="#d32f2f" />
        </mesh>
      )}
      {esANL && (
        <group ref={fusibleANL} visible={false}>
          <group position={[cx, e.y + e.sy + 1.25, cz]}>
            <mesh raycast={sinRayo}>
              <boxGeometry args={[e.sx - 2, 2.5, 12]} />
              <meshStandardMaterial color={COLOR.estano} metalness={0.7} roughness={0.25} />
            </mesh>
            <mesh position={[0, 6, 0]} raycast={sinRayo}>
              <boxGeometry args={[22, 10, 14]} />
              <meshStandardMaterial color="#eeeeee" transparent opacity={0.85} />
            </mesh>
          </group>
        </group>
      )}
      {fijo &&
        fijo.tornillos.map((_, i) => (
          <group key={i} ref={(el) => (tornillos.current[i] = el)} visible={false}>
            <mesh geometry={CIL} position={[0, 1.2, 0]} scale={[4.2, 2.4, 4.2]} material={mat('#c3c9ce', { metalness: 0.8, roughness: 0.25 })} raycast={sinRayo} />
          </group>
        ))}
    </group>
  );
}

/* ---------- Fusibles de cuchilla en la caja ---------- */
function Fusibles({ M, seq, ctx, rep, vivo, version }) {
  const refs = useRef({});
  const lista = useMemo(() => seq.eventos.filter((e) => e.tipo === 'fusible'), [seq]);
  const caja = M.porId.fusibles;
  const actualizar = () => {
    const { st, ev } = ctx.current;
    const p = progreso(rep, ev);
    for (const f of lista) {
      const g = refs.current[f.salida];
      if (!g) continue;
      const enCurso = ev && ev.tipo === 'fusible' && ev.salida === f.salida;
      g.visible = st.fusibles.has(f.salida) || enCurso;
      const b = M.bornes.get(`caja:${f.salida}+`);
      const hacia = uni(res([caja.x + caja.sx / 2, b.p[1], caja.z + caja.sz / 2], b.p));
      const P = sum(b.p, esc(hacia, 16));
      g.position.set(P[0], P[1] + 6 + (enCurso ? 50 * (1 - suave(clamp(p / 0.7))) : 0), P[2]);
    }
  };
  useLayoutEffect(actualizar, [version]);
  useFrame(() => {
    if (vivo) actualizar();
  });
  return (
    <>
      {lista.map((f) => (
        <group key={f.salida} ref={(el) => (refs.current[f.salida] = el)} visible={false}>
          <mesh raycast={sinRayo}>
            <boxGeometry args={[19, 12, 5]} />
            <meshStandardMaterial color={FUSIBLE_COLOR[f.amp] || '#9e9e9e'} transparent opacity={0.9} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/* ---------- Precintos ---------- */
function Precintos({ c, lista, M, ctx, rep, vivo, version }) {
  const refs = useRef([]);
  const r = radioCable(c.s);
  const par = c.pareja ? M.porCable[c.pareja] : null;
  const off = par ? esc([1, 0, 1], (2 * r + 3) / Math.SQRT2 / 2) : [0, 0, 0];
  const radio = par ? (2 * r + 3) / 2 + r + 0.7 : r + 0.7;
  const actualizar = () => {
    const { st, ev } = ctx.current;
    const p = progreso(rep, ev);
    const enCurso = ev && ev.tipo === 'precintos' && ev.cables[0] === c.id;
    lista.forEach((q, i) => {
      const g = refs.current[i];
      if (!g) return;
      const vis = st.precintos.has(c.id) || (enCurso && p > (i + 0.6) / lista.length);
      g.visible = vis;
    });
  };
  useLayoutEffect(actualizar, [version]);
  useFrame(() => {
    if (vivo) actualizar();
  });
  return (
    <>
      {lista.map((q, i) => {
        const P = sum(q.p, off);
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...q.d));
        return (
          <group key={i} ref={(el) => (refs.current[i] = el)} position={P} quaternion={quat} visible={false}>
            <mesh raycast={sinRayo}>
              <torusGeometry args={[radio, 0.9, 6, 20]} />
              <meshStandardMaterial color="#111111" roughness={0.6} />
            </mesh>
            <mesh position={[radio + 2.5, 0, 0]} raycast={sinRayo}>
              <boxGeometry args={[5, 3.6, 3]} />
              <meshStandardMaterial color="#111111" roughness={0.6} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

/* ---------- Manos y herramientas: la coreografía de cada acción ---------- */
// Puño alrededor de un cilindro de radio r con eje ax centrado en C; el dorso de la mano mira hacia "dorso"
function agarre(C, ax, dorso, r) {
  const Z = uni(ax);
  let Yh = plano(dorso, Z);
  if (lon(Yh) < 0.5) Yh = plano([0, 1, 0], Z);
  const X = uni(cruz(Yh, Z));
  const pos = sum(sum(C, esc(Yh, r + 15)), esc(X, -66));
  return { pos, quat: cuaternion(X, Yh), cierre: 0.86 };
}
// Pinza: las yemas del pulgar y del índice en C, los dedos apuntando hacia "hacia" y el dorso hacia "arriba".
// lado: el de la mano (la B está espejada, lado −1: su índice queda del otro lado de la palma)
function pinza(C, hacia, arriba, lado = -1) {
  const X = uni(hacia);
  let Yh = plano(arriba, X);
  if (lon(Yh) < 0.5) Yh = plano([0, 1, 0], X);
  const q = cuaternion(X, Yh);
  const v = new THREE.Vector3(PINZA_PUNTA[0], PINZA_PUNTA[1], PINZA_PUNTA[2] * lado).applyQuaternion(q);
  return { pos: [C[0] - v.x, C[1] - v.y, C[2] - v.z], quat: q, cierre: 0.25, pinza: 1 };
}
// El índice estirado aprieta en C, empujando hacia "hacia"
function indice(C, hacia, arriba, lado = -1) {
  const X = uni(hacia);
  let Yh = plano(arriba, X);
  if (lon(Yh) < 0.5) Yh = plano([0, 1, 0], X);
  const q = cuaternion(X, Yh);
  const v = new THREE.Vector3(INDICE_PUNTA[0], INDICE_PUNTA[1], INDICE_PUNTA[2] * lado).applyQuaternion(q);
  return { pos: [C[0] - v.x, C[1] - v.y, C[2] - v.z], quat: q, cierre: 0.9, indice: 1 };
}
// Un punto local de una herramienta (pos, quat) llevado a la van
const local = (pos, quat, l) => {
  const v = new THREE.Vector3(l[0], l[1], l[2]).applyQuaternion(quat);
  return [pos[0] + v.x, pos[1] + v.y, pos[2] + v.z];
};
const dirLocal = (quat, l) => {
  const v = new THREE.Vector3(l[0], l[1], l[2]).applyQuaternion(quat);
  return [v.x, v.y, v.z];
};

function Accion({ M, ctx, rep, seq }) {
  const manoA = useRef();
  const manoB = useRef();
  const T = {
    pelacables: useRef(),
    trinquete: useRef(),
    punteras: useRef(),
    hexagonal: useRef(),
    hidraulica: useRef(),
    pistola: useRef(),
    llave: useRef(),
    llave10: useRef(),
    destornillador: useRef(),
    rojo: useRef(),
    negro: useRef(),
    cinta: useRef(),
    aluminio: useRef(),
  };
  const display = useRef();
  const [lectura, setLectura] = React.useState('');

  useFrame(() => {
    const { st, ev } = ctx.current;
    const p = progreso(rep, ev);
    const usar = {};
    let A = null;
    let B = null;
    let disp = null;
    if (ev) {
      const x = ev.ext ? M.extremos.get(ev.ext) : null;
      if (x) {
        const O = origen(x, st, ev, p);
        const u = x.u;
        const V = x.V; // hacia quien mira
        const Zs = x.L; // de costado: por acá llegan las herramientas y la mano que las usa
        const H = uni(sum(Zs, esc(V, 0.3))); // eje de los mangos: de costado y un poco hacia la cámara
        const rI = radioCable(x.s);
        const largoT = x.tipo === 'puntera3' ? FUNDA_AC + x.pelado : x.pelado;
        const sujeta = (extra = 0) => agarre(sum(O, esc(u, -(largoT + 80 + extra))), u, uni(sum(V, esc(Zs, -0.6))), rI);
        const herr = (C) => ({ pos: C, quat: cuaternion(u, H) });
        const anillo = x.tipo === 'ojal' ? sum(O, esc(u, x.term.re + 3)) : sum(O, esc(u, 4));
        switch (ev.tipo) {
          case 'pela':
          case 'pelaFunda': {
            const pl = ev.tipo === 'pelaFunda' ? FUNDA_AC + x.pelado : x.pelado;
            const corr = (pl + 10) * suave(clamp((p - 0.3) / 0.45));
            const J = sum(O, esc(u, -pl + corr));
            const cierre = p < 0.3 ? suave(p / 0.3) : p < 0.78 ? 1 : 1 - suave(clamp((p - 0.78) / 0.15));
            usar.pelacables = { ...herr(J), cierre };
            B = agarre(sum(J, esc(H, 110)), H, V, 15);
            A = sujeta(10);
            break;
          }
          case 'termo': {
            const x0 = mezcla([-(x.pelado + 230), 0, 0], [-(x.pelado + 80), 0, 0], suave(p))[0] + x.term.termo.largo / 2;
            B = pinza(sum(sum(O, esc(u, x0)), esc(Zs, rI * 1.6)), esc(Zs, -1), V);
            A = sujeta(170);
            break;
          }
          case 'terminal': {
            const dx = 45 * (1 - suave(clamp(p / 0.8)));
            B = pinza(sum(sum(anillo, esc(u, dx)), esc(Zs, 2)), esc(Zs, -1), V);
            A = sujeta();
            break;
          }
          case 'crimpa': {
            const Cc = x.tipo === 'empalme' ? sum(O, esc(u, -5)) : sum(O, esc(u, -(x.tipo === 'puntera' || x.tipo === 'puntera3' ? x.pelado / 2 : (x.pelado + 1) / 2)));
            const cierre = p < 0.15 ? 0 : p < 0.7 ? suave((p - 0.15) / 0.55) : p < 0.85 ? 1 : 1 - suave((p - 0.85) / 0.15);
            const h = ev.herramienta || 'trinquete';
            if (h === 'hidraulica') {
              const bomba = 0.5 - 0.5 * Math.cos(clamp((p - 0.05) / 0.7) * Math.PI * 2 * 4);
              const cierreH = p < 0.75 ? suave(clamp((p - 0.05) / 0.7)) : 1 - suave(clamp((p - 0.85) / 0.15));
              const pose = herr(Cc);
              usar.hidraulica = { ...pose, bomba, cierre: cierreH };
              A = agarre(local(Cc, pose.quat, [0, 150, -10]), H, V, 24);
              const ang = 0.15 + 0.55 * bomba;
              const finPal = local(Cc, pose.quat, [0, 250 + 150 * Math.cos(ang), 16 + 150 * Math.sin(ang)]);
              B = agarre(finPal, dirLocal(pose.quat, [0, Math.cos(ang), Math.sin(ang)]), V, 8);
            } else {
              const pose = herr(Cc);
              usar[h] = { ...pose, cierre };
              const largoM = h === 'hexagonal' ? 360 : h === 'punteras' ? 170 : 200;
              const cab = h === 'hexagonal' ? 44 : 30;
              const ang = (h === 'hexagonal' ? 0.22 : 0.2) * (1 - cierre) + 0.025;
              const yG = cab / 2 + 14 + largoM * 0.75 * Math.cos(ang);
              const zG = largoM * 0.75 * Math.sin(ang);
              B = agarre(local(Cc, pose.quat, [0, yG, -zG]), H, V, h === 'hexagonal' ? 12 : 9);
              B.cierre = 0.7 + 0.25 * cierre;
              if (h === 'hexagonal') {
                A = agarre(local(Cc, pose.quat, [0, yG, zG]), H, esc(V, -1), 12);
                A.cierre = B.cierre;
              } else A = sujeta(20);
            }
            break;
          }
          case 'calor': {
            const vaiven = 10 * Math.sin(p * Math.PI * 2 * 1.5);
            const N = sum(sum(O, esc(u, -(x.pelado * 0.5) + 4 + vaiven)), esc(H, 42));
            const pose = { pos: N, quat: cuaternion(u, H) };
            usar.pistola = { ...pose, calor: p > 0.08 && p < 0.92 ? 1 : 0 };
            B = agarre(local(N, pose.quat, [-70, 145, 0]), dirLocal(pose.quat, [Math.cos(0.25), Math.sin(0.25), 0]), V, 15);
            A = sujeta(40);
            break;
          }
          case 'tiron':
            B = pinza(sum(anillo, esc(Zs, 2)), esc(Zs, -1), V);
            A = sujeta();
            break;
          case 'monta':
          case 'inserta':
          case 'enchufa':
          case 'empalme': {
            const hacia = x.tipo === 'ojal' ? esc(Zs, -1) : u;
            B = pinza(sum(anillo, esc(Zs, x.tipo === 'ojal' ? 3 : rI + 3)), hacia, V);
            A = sujeta();
            break;
          }
          case 'wago': {
            const j = M.juntas.get(x.junta);
            const ab = p < 0.25 ? suave(p / 0.25) : p < 0.6 ? 1 : 1 - suave(clamp((p - 0.6) / 0.25));
            const qj = cuaternion(j.e, j.up);
            const zp = (x.puerto - (j.puertos - 1) / 2) * WAGO.paso;
            const ang = 1.45 * ab;
            const puntaPal = local(j.S, qj, [WAGO.prof / 2 - 1.5 - 13 * Math.cos(ang), WAGO.alto / 2 + 2 + 13 * Math.sin(ang), zp]);
            // El índice llega de costado (no desde la cámara) y levanta o baja la palanca
            const latJ = M.lateral(j);
            B = indice(puntaPal, uni(sum(esc(latJ, -1), esc(j.up, p < 0.3 ? 0.55 : -0.55))), esc(j.e, -1));
            A = agarre(sum(O, esc(u, -(x.pelado + 60))), u, uni(sum(j.up, esc(x.a, 0.6))), rI);
            break;
          }
          case 'aprieta': {
            const b = M.bornes.get(x.borne);
            const pr = PERNOS[b.perno] || PERNOS.M8;
            const altura = b.extremos.reduce((s, k) => s + M.extremos.get(k).term.grosor, 0) + (b.base || 0);
            const base = sum(sum(b.p, esc(b.n, altura)), b.id === 'auto-' && st.abrazadera === 'fuera' ? ABRAZADERA_FUERA : [0, 0, 0]);
            if (p < 0.25) {
              const baja = 45 * (1 - suave(clamp(p / 0.25)));
              B = pinza(sum(base, esc(b.n, baja + pr.alto + 3)), esc(Zs, -1), b.n);
            } else {
              let Xr = plano(Zs, b.n);
              if (lon(Xr) < 0.5) Xr = plano([1, 0, 0], b.n);
              const giro = -(p - 0.25) * Math.PI * 2 * 1.2;
              const q0 = cuaternion(Xr, b.n);
              const qg = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...b.n), giro).multiply(q0);
              usar.llave = { pos: sum(base, esc(b.n, -1)), quat: q0, giro };
              const mango = local(sum(base, esc(b.n, -1)), qg, [190, 40, 0]);
              B = agarre(mango, dirLocal(qg, [1, 0, 0]), b.n, 11);
            }
            A = agarre(sum(anillo, esc(u, -(x.term.re + 3 + x.pelado + 60))), u, uni(sum(V, b.n)), rI);
            break;
          }
          case 'atornilla': {
            const Tz = x.tornillo;
            const Hs = sum(sum(x.P, esc(x.n, 5)), esc(Tz, 8.5));
            const giro = p * Math.PI * 2 * 3;
            let Xr = plano(u, Tz);
            if (lon(Xr) < 0.5) Xr = plano([1, 0, 0], Tz);
            usar.destornillador = { pos: Hs, quat: cuaternion(Xr, Tz), giro };
            B = agarre(sum(Hs, esc(Tz, 145)), Tz, plano(V, Tz), 13);
            A = sujeta(10);
            break;
          }
          case 'cinta': {
            if (x.tipo === 'sonda') {
              const C = sum(x.P, esc(x.n, 4));
              B = indice(C, esc(x.n, -1), [0, 1, 0]);
              if (p < 0.5) usar.aluminio = { pos: sum(sum(C, esc(x.n, 30)), esc(V, 20)), quat: cuaternion(x.n, [0, 1, 0]) };
            } else {
              const ang = p * Math.PI * 2 * 2;
              const C = sum(anillo, sum(esc(Zs, 30 * Math.cos(ang)), esc(x.n, 30 * Math.sin(ang))));
              usar.cinta = { pos: C, quat: cuaternion(u, Zs) };
              B = pinza(sum(C, esc(Zs, 22)), esc(Zs, -1), V);
              A = sujeta();
            }
            break;
          }
          default:
            break;
        }
      } else if (ev.tipo === 'tiende') {
        const c = M.porCable[ev.cables[0]];
        const pts = trayectoAhora(M, c, st, ev, p);
        const tip = pts[pts.length - 1];
        const prev = pts.length > 1 ? pts[pts.length - 2] : tip;
        let d = uni(res(tip, prev));
        if (lon(d) < 0.5) d = [0, 0, 1];
        const acc = M.acceso(tip);
        B = pinza(tip, d, acc);
        const L = largo(pts);
        if (L > 260) {
          const atras = recortar(pts, L - 230);
          const q = atras[atras.length - 1];
          const qa = atras.length > 1 ? atras[atras.length - 2] : q;
          A = agarre(q, uni(res(q, qa)), acc, radioCable(c.s));
        }
      } else if (ev.tipo === 'precintos') {
        const n = ev.lista.length;
        const i = Math.min(n - 1, Math.floor(p * n));
        const q = ev.lista[i];
        const acc = M.acceso(q.p);
        const V = plano(acc, q.d);
        const fase = p * n - i;
        B = pinza(sum(q.p, esc(V, 8 + 6 * Math.sin(fase * Math.PI))), esc(V, -1), q.d);
        A = agarre(sum(q.p, esc(q.d, -70)), q.d, acc, 4);
      } else if (ev.tipo === 'fija') {
        const e = M.porId[ev.equipo];
        const top = [e.x + e.sx / 2, e.y + e.sy, e.z + e.sz / 2];
        const acc = M.acceso(top);
        const n = ev.tornillos.length;
        if (p < 0.35) {
          const k = 1 - suave(clamp(p / 0.3));
          const off = esc(ev.eje, -140 * k);
          A = pinza(sum(sum([e.x + 4, e.y + e.sy * 0.6, e.z + e.sz / 2], off), [-2, 0, 0]), [1, 0, 0], [0, 1, 0], 1);
          B = pinza(sum(sum([e.x + e.sx - 4, e.y + e.sy * 0.6, e.z + e.sz / 2], off), [2, 0, 0]), [-1, 0, 0], [0, 1, 0]);
        } else {
          const i = Math.min(n - 1, Math.floor(((p - 0.35) / 0.65) * n));
          const H = ev.tornillos[i];
          const ax = esc(ev.eje, -1);
          let Xr = plano(acc, ax);
          if (lon(Xr) < 0.5) Xr = plano([1, 0, 0], ax);
          const giro = p * Math.PI * 2 * 6;
          usar.destornillador = { pos: sum(H, esc(ax, 2.4)), quat: cuaternion(Xr, ax), giro };
          B = agarre(sum(H, esc(ax, 150)), ax, Xr, 13);
          A = pinza(sum(top, esc(acc, 6)), esc(acc, -1), [0, 1, 0], 1);
        }
      } else if (ev.tipo === 'interruptor') {
        const e = M.porId[ev.equipo];
        const C = [e.x + e.sx * 0.72 - 16, e.y + e.sy + 8, e.z + e.sz / 2]; // sobre la punta de la palanca
        const baja = 25 * (1 - suave(clamp(p / 0.35))) + 25 * suave(clamp((p - 0.75) / 0.25));
        B = indice(sum(C, [0, baja, 0]), [0, -1, 0], [0, 0, -1]);
      } else if (ev.tipo === 'fusibleANL' || ev.tipo === 'fusible') {
        let C;
        if (ev.tipo === 'fusibleANL') {
          const e = M.porId[ev.equipo];
          C = [e.x + e.sx / 2, e.y + e.sy + 12 + 60 * (1 - suave(clamp(p / 0.7))), e.z + e.sz / 2];
        } else {
          const b = M.bornes.get(`caja:${ev.salida}+`);
          const caja = M.porId.fusibles;
          const hacia = uni(res([caja.x + caja.sx / 2, b.p[1], caja.z + caja.sz / 2], b.p));
          C = sum(sum(b.p, esc(hacia, 16)), [0, 14 + 50 * (1 - suave(clamp(p / 0.7))), 0]);
        }
        B = pinza(C, [0, 0, 1], [0, 1, 0]);
      } else if (ev.tipo === 'abrazadera') {
        const b = M.bornes.get('auto-');
        const k = ev.a === 'fuera' ? suave(clamp((p - 0.4) / 0.5)) : 1 - suave(clamp((p - 0.4) / 0.5));
        const C = sum(b.p, esc(ABRAZADERA_FUERA, k));
        if ((ev.a === 'fuera' && p < 0.4) || (ev.a === 'dentro' && p > 0.85)) {
          const giro = (ev.a === 'fuera' ? 1 : -1) * p * Math.PI * 2 * 2;
          const q0 = cuaternion([0, 0, 1], [0, 1, 0]);
          const qg = new THREE.Quaternion().setFromAxisAngle(Y, giro).multiply(q0);
          usar.llave10 = { pos: sum(C, [0, 8, 0]), quat: q0, giro };
          B = agarre(local(sum(C, [0, 8, 0]), qg, [190, 40, 0]), dirLocal(qg, [1, 0, 0]), [0, 1, 0], 11);
        } else B = pinza(sum(C, [0, 16, 0]), [-1, 0, 0], [0, 1, 0]);
      } else if (ev.tipo === 'multimetro') {
        const pa = M.bornes.get(ev.a).p;
        const pb = M.bornes.get(ev.b).p;
        const acc = M.acceso(pa);
        const toca = p < 0.15 ? suave(p / 0.15) : p < 0.85 ? 1 : 1 - suave((p - 0.85) / 0.15);
        const lat = uni(res(pa, pb));
        const ejeA = uni(sum([0, 1, 0], esc(lat, 0.45)));
        const ejeB = uni(sum([0, 1, 0], esc(lat, -0.45)));
        const pos = (P, e) => sum(P, esc(e, 4 + 40 * (1 - toca)));
        usar.rojo = { pos: pos(pa, ejeA), quat: cuaternion(plano([0, 0, 1], ejeA), ejeA) };
        usar.negro = { pos: pos(pb, ejeB), quat: cuaternion(plano([0, 0, 1], ejeB), ejeB) };
        B = agarre(sum(pos(pa, ejeA), esc(ejeA, 70)), ejeA, plano(acc, ejeA), 5);
        A = agarre(sum(pos(pb, ejeB), esc(ejeB, 70)), ejeB, plano(acc, ejeB), 5);
        // El multímetro queda de costado y más arriba, sin tapar las puntas
        const lado = uni(cruz(acc, [0, 1, 0]));
        disp = { pos: sum(sum(mezcla(pa, pb, 0.5), esc(lado, 190)), [0, 110, 0]), texto: toca > 0.9 ? ev.lectura : '- - -' };
      }
    }
    if (manoA.current) manoA.current.aplicar(A ? { visible: true, ...A } : { visible: false });
    if (manoB.current) manoB.current.aplicar(B ? { visible: true, ...B } : { visible: false });
    for (const [k, r] of Object.entries(T)) if (r.current) r.current.aplicar(usar[k] ? { visible: true, ...usar[k] } : { visible: false });
    if (display.current) {
      display.current.visible = !!disp;
      if (disp) display.current.position.set(disp.pos[0], disp.pos[1], disp.pos[2]);
    }
    const txt = disp ? disp.texto : '';
    if (txt !== lectura) setLectura(txt);
  });

  return (
    <>
      <Mano ref={manoA} lado={1} />
      <Mano ref={manoB} lado={-1} />
      <Pelacables ref={T.pelacables} />
      <Crimpadora ref={T.trinquete} tipo="trinquete" />
      <Crimpadora ref={T.punteras} tipo="punteras" />
      <Crimpadora ref={T.hexagonal} tipo="hexagonal" />
      <Hidraulica ref={T.hidraulica} />
      <PistolaCalor ref={T.pistola} />
      <Llave ref={T.llave} tubo={13} />
      <Llave ref={T.llave10} tubo={10} />
      <Destornillador ref={T.destornillador} />
      <Punta ref={T.rojo} color="#d32f2f" />
      <Punta ref={T.negro} color="#212121" />
      <Cinta ref={T.cinta} />
      <Cinta ref={T.aluminio} color="#cfd8dc" />
      <group ref={display} visible={false}>
        <mesh raycast={sinRayo}>
          <boxGeometry args={[78, 140, 30]} />
          <meshStandardMaterial color="#f9a825" roughness={0.6} />
        </mesh>
        {lectura && (
          <Html center position={[0, 30, 16]} zIndexRange={[6, 0]} pointerEvents="none">
            <div className="cab-multimetro">{lectura}</div>
          </Html>
        )}
      </group>
    </>
  );
}

/* ---------- Todo junto ---------- */
export default function CableadoAnimado({ rep, seq, indice }) {
  const M = seq.modelo;
  const st = useMemo(() => estadoCableado(seq, indice), [seq, indice]);
  const ev = seq.eventos[Math.min(indice, seq.eventos.length - 1)];
  const ctx = useRef({ st, ev });
  ctx.current = { st, ev };
  const version = indice;

  // Desde qué evento se ve cada WAGO y cada empalme: el primero que toca a uno de sus cables
  const desdeJunta = useMemo(() => {
    const m = new Map();
    const deCable = new Map();
    for (const c of M.cables) for (const s of c.ext) if (s.junta) deCable.set(c.id, [...(deCable.get(c.id) || []), s.junta]);
    seq.eventos.forEach((e, i) => {
      const ids = e.cables ? e.cables : e.ext ? [e.ext.split(':')[0]] : [];
      for (const id of ids) for (const j of deCable.get(id) || []) if (!m.has(j)) m.set(j, i);
    });
    return m;
  }, [M, seq]);
  const precintos = useMemo(() => {
    const m = new Map();
    for (const e of seq.eventos) if (e.tipo === 'precintos') m.set(e.cables[0], e.lista);
    return m;
  }, [seq]);
  const fijos = useMemo(() => {
    const m = new Map();
    for (const e of seq.eventos) if (e.tipo === 'fija') m.set(e.equipo, { tornillos: e.tornillos, eje: e.eje });
    return m;
  }, [seq]);

  // Qué está en movimiento en este evento
  const vivoCable = (id) => !!ev && ((ev.cables && ev.cables.includes(id)) || (ev.ext && ev.ext.split(':')[0] === id) || (ev.tipo === 'abrazadera' && M.bornes.get('auto-').extremos.some((k) => k.startsWith(`${id}:`))));
  const vivoExt = (k) => !!ev && (ev.ext === k || (ev.cables && ev.cables.includes(k.split(':')[0])) || (ev.tipo === 'abrazadera' && M.bornes.get('auto-').extremos.includes(k)));
  const r0 = (c) => (c.tipo === 'ac' ? 4.2 : c.tipo === 'senal' ? (c.id === 'c_termo_sonda' ? 1.3 : 2.8) : radioCable(c.s));
  const colorDe = (c) => (c.tipo === 'ac' ? COLOR.ac : c.tipo === 'senal' ? (c.id === 'c_termo_sonda' ? '#222222' : COLOR.s) : COLOR[c.polo]);
  const visibleCable = (c) => c.tipo === 'lead' || st.tendidos.has(c.id) || (ev && ev.tipo === 'tiende' && ev.cables.includes(c.id));

  return (
    <group scale={0.001}>
      {M.equipos.map((e) => (
        <Equipo key={e.id} e={e} ev={ev} ctx={ctx} rep={rep} vivo={!!ev && ev.equipo === e.id} version={version} fijo={fijos.get(e.id)} />
      ))}
      {[...M.bornes.values()].map((b) =>
        st.equipos.has(b.equipo) || (ev && ev.equipo === b.equipo) ? (
          <Borne key={b.id} b={b} M={M} ctx={ctx} rep={rep} vivo={!!ev && (ev.tipo === 'aprieta' || ev.tipo === 'abrazadera')} version={version} />
        ) : null
      )}
      {[...M.juntas.values()].map((j) => (desdeJunta.has(j.id) && indice >= desdeJunta.get(j.id) ? <Junta key={j.id} j={j} M={M} ctx={ctx} rep={rep} vivo={!!ev && (ev.tipo === 'wago' || (ev.tipo === 'calor' && ev.junta === j.id))} version={version} /> : null))}
      <Fusibles M={M} seq={seq} ctx={ctx} rep={rep} vivo={!!ev && ev.tipo === 'fusible'} version={version} />
      {M.cables.map((c) => {
        if (!visibleCable(c)) return null;
        const maxPts = c.interior.length + 4;
        const vivo = vivoCable(c.id);
        return (
          <React.Fragment key={c.id}>
            <CableMm calcular={() => trayectoAhora(M, c, ctx.current.st, ctx.current.ev, progreso(rep, ctx.current.ev))} maxPts={maxPts} r={r0(c)} color={colorDe(c)} vivo={vivo} version={version} />
            {c.funda && c.polo === '+' && st.tendidos.has(c.id) && (
              <CableMm calcular={() => c.interior.map((q) => sum(q, esc([1, 0, 1], (2 * radioCable(c.s) + 3) / Math.SQRT2 / 2)))} maxPts={c.interior.length} r={6.6} color="#263238" vivo={false} version={version} opacidad={0.45} />
            )}
            {[0, 1].map((i) => {
              const x = M.extremos.get(`${c.id}:${i}`);
              if (!x || x.tipo === 'fijo') return null;
              const Comp = x.tipo === 'puntera3' ? ExtremoAC : ExtremoMm;
              return <Comp key={i} x={x} ctx={ctx} rep={rep} vivo={vivoExt(x.key)} version={version} />;
            })}
            {precintos.has(c.id) && (st.precintos.has(c.id) || (ev && ev.tipo === 'precintos' && ev.cables[0] === c.id)) && (
              <Precintos c={c} lista={precintos.get(c.id)} M={M} ctx={ctx} rep={rep} vivo={!!ev && ev.tipo === 'precintos' && ev.cables[0] === c.id} version={version} />
            )}
          </React.Fragment>
        );
      })}
      <Accion M={M} ctx={ctx} rep={rep} seq={seq} />
    </group>
  );
}
