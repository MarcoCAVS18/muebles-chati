// Largo, ancho y espesor de una pieza, de mayor a menor salvo el espesor. El espesor es la medida que coincide con el de su material:
// una tira más angosta que la placa (como el zócalo de 10 mm, que sale de la placa de 15) sigue siendo de ese espesor.
export function medidasDe(p, cfg) {
  const d = [p.sx, p.sy, p.sz].sort((a, b) => b - a);
  const m = cfg && p.tipo !== 'liston' ? cfg.materiales[p.mat] : null;
  if (!m) return d;
  const i = d.findIndex((v) => Math.abs(v - m.t) <= 0.6);
  if (i < 0 || i === 2) return d;
  const [t] = d.splice(i, 1);
  return [...d, t];
}
