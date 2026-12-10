/* Forme du chandail des Canadiens : champ de distance signée, maillage (surface nets), occlusion ambiante,
   bordures, laçage du col. Sans THREE : sert de Web Worker (calcul hors du fil principal) et de script ordinaire
   (constantes partagées avec le nuanceur, et calcul direct si le Worker n'est pas disponible).
   Unités : mètres ; bas du devant à y = 0, dos plus long (« droptail »), x vers la gauche du porteur, z vers l'avant. */
'use strict';
(function (G) {
const F = {};
F.MANCHE = { ax: 0.22, ay: 0.73, cos: 0.819, sin: 0.574, r0: 0.106, r1: 0.082, poignet: 0.72, fin: 0.75 };
F.BANDE = { bas: 0.35, haut: 0.50 };
F.BANDE_MANCHE = { de: 0.40, a: 0.52 };
F.COL = { a: 0.086, b: 0.068, z0: -0.004, yV: 0.745, pente: 0.5, creux: 0.008 };
F.OEILLETS = [0.772, 0.802, 0.832];
F.basY = z => -0.024 + 0.024 * Math.tanh(z / 0.07);        // bas arrondi : devant à 0, dos 4,8 cm plus bas

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const douxPlus = (x, k) => k * Math.log(1 + Math.exp(x / k));
function ellipse(x, z, a, b) {
  const u = x / a, w = z / b, u2 = x / (a * a), w2 = z / (b * b), k0 = Math.sqrt(u * u + w * w), k1 = Math.sqrt(u2 * u2 + w2 * w2);
  return k1 < 1e-9 ? -Math.min(a, b) : k0 * (k0 - 1) / k1;
}
/* bruit de valeur 3D et fBm : plis irréguliers plutôt que des sinus réguliers */
function h3(i, j, k) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h & 0xffffff) / 0x7fffff - 1;
}
function bruit(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v),
           l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v), w);
}
const fbm = (x, y, z) => (bruit(x, y, z) + 0.5 * bruit(2.03 * x + 17, 2.03 * y + 3, 2.03 * z) + 0.25 * bruit(4.1 * x, 4.1 * y + 29, 4.1 * z + 7)) / 1.75;

/* ---------- corps, manches, champ ---------- */
F.profondeur = y => 0.148 - 0.062 * sstep(0.6, 0.88, y) + 0.012 * Math.exp(-(((y - 0.56) / 0.13) ** 2));
function corps(x, y, z) {
  const W = 0.30 + 0.016 * (1 - sstep(0, 0.45, y));
  const D = F.profondeur(y), dz = 0.004 * sstep(0.5, 0.8, y);
  let d = ellipse(x, z - dz, W, D);
  const yHaut = 0.868 - 0.46 * douxPlus(Math.abs(x) - 0.075, 0.025);
  d = smax(d, (y - yHaut) * 0.9, 0.04);
  d = smax(d, -(y + 0.1), 0.01);
  // creux du col lacé : un prisme en V enfoncé de 8 mm dans le devant
  const C = F.COL, a = (Math.abs(x) - (y - C.yV) * C.pente) * 0.9, b = C.yV - y, c = (D + dz - C.creux) - z;
  return smax(d, -Math.max(a, b, c), 0.002);
}
let mT = 0, mQx = 0, mQy = 0, mS = 1, mDessous = 0;           // sorties de manche(), sans allocation
function manche(x, y, z) {
  const s = x >= 0 ? 1 : -1, M = F.MANCHE;
  const px = x - s * M.ax, py = y - M.ay, dx = s * M.cos, dy = -M.sin;
  const t = px * dx + py * dy, tc = Math.min(Math.max(t, 0), M.fin);
  const qx = px - dx * tc, qy = py - dy * tc, lq = Math.sqrt(qx * qx + qy * qy + z * z) + 1e-6;
  const dessous = Math.max(0, (qx * -s * M.sin + qy * -M.cos) / lq);          // 1 sous le bras
  // le tissu pend sous la manche (plus ample dessous), resserré au poignet
  const r = M.r0 + (M.r1 - M.r0) * tc / M.fin - 0.004 * sstep(0.6, 0.72, tc) + 0.011 * dessous * dessous * sstep(0.08, 0.35, tc) * (1 - sstep(0.6, 0.7, tc));
  mT = t; mQx = qx; mQy = qy; mS = s; mDessous = dessous;
  return lq - r;
}
function champ(x, y, z) {
  const b = corps(x, y, z), m = manche(x, y, z);
  let d = smin(b, m, 0.06);
  if (d > 0.04 || d < -0.04) return d;
  const t = mT, s = mS, dessous = mDessous;
  const n1 = bruit(x * 4.1 + 3, y * 4.1, z * 4.1);
  d += 0.0018 * fbm(x * 9, y * 9, z * 9);                                     // petites ondulations du tissu
  const bas = 1 - sstep(-0.04, 0.3, y);
  d += 0.0042 * bas * Math.sin(21 * x + 3.2 * n1 + (z > 0 ? 0 : 1.3));        // tombé vertical vers le bas
  const ax = Math.abs(x) - 0.25, ay = y - 0.55, aisselle = Math.exp(-(ax * ax + ay * ay) / 0.012);
  d += 0.003 * aisselle * Math.sin(34 * (Math.abs(x) * 0.6 + y * 0.8) + 2.5 * n1 + 4 * z);   // plis tirés vers les aisselles
  if (t > 0.05 && t < F.MANCHE.fin) {                                          // plis de compression des manches
    const poids = Math.min(1, Math.max(0, (b - m) / 0.05));
    d += poids * (0.0017 * Math.sin(t * 44 + 3 * z + s + 2.5 * n1) + 0.001 * Math.sin(t * 81 - 5 * z + 2 * s))
       * sstep(0.12, 0.3, t) * (1 - sstep(0.6, 0.7, t)) * (0.4 + 0.6 * dessous);
    // bout de manche : le tissu ample retombe en quelques plis longs
    const ang = Math.atan2(z, mQx * s * F.MANCHE.sin + mQy * F.MANCHE.cos);
    d += poids * sstep(0.5, 0.7, t) * (0.0022 * Math.sin(5 * ang + 2.2 * n1 + s) + 0.0012 * Math.sin(9 * ang - 1.7 * n1));
  }
  return d;
}
F.champ = champ;

/* ---------- maillage : surface nets, normales = gradient, occlusion ambiante par le champ ---------- */
F.mailler = function (pas) {
  const x0 = -0.92, y0 = -0.12, z0 = -0.21, x1 = 0.92, y1 = 0.92, z1 = 0.23;
  const nx = Math.ceil((x1 - x0) / pas) + 1, ny = Math.ceil((y1 - y0) / pas) + 1, nz = Math.ceil((z1 - z0) / pas) + 1;
  const N = nx * ny * nz, v = new Float32Array(N), sxy = nx * ny;
  const B = 4, marge = B * pas * 1.9;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = champ(x0 + (i + B / 2) * pas, y0 + (j + B / 2) * pas, z0 + (k + B / 2) * pas), loin = Math.abs(c) > marge;
    for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) {
      let o = kk * sxy + jj * nx + i;
      for (let ii = i; ii < Math.min(i + B, nx); ii++, o++) v[o] = loin ? c : champ(x0 + ii * pas, y0 + jj * pas, z0 + kk * pas);
    }
  }
  const idx = new Int32Array(N).fill(-1), pos = [];
  const AR = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const co = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], val = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = k * sxy + j * nx + i;
    let m = 0;
    for (let c = 0; c < 8; c++) { val[c] = v[o + co[c][0] + co[c][1] * nx + co[c][2] * sxy]; if (val[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of AR) {
      if ((val[a] < 0) === (val[b] < 0)) continue;
      const t = val[a] / (val[a] - val[b]);
      sx += co[a][0] + t * (co[b][0] - co[a][0]); sy += co[a][1] + t * (co[b][1] - co[a][1]); sz += co[a][2] + t * (co[b][2] - co[a][2]); n++;
    }
    idx[o] = pos.length / 3;
    pos.push(x0 + (i + sx / n) * pas, y0 + (j + sy / n) * pas, z0 + (k + sz / n) * pas);
  }
  const tri = [];
  const quad = (a, b, c, d, inv) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (inv) tri.push(a, d, c, a, c, b); else tri.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = k * sxy + j * nx + i, dedans = v[o] < 0;
    if (dedans !== (v[o + 1] < 0)) quad(idx[o - nx - sxy], idx[o - sxy], idx[o], idx[o - nx], !dedans);
    if (dedans !== (v[o + nx] < 0)) quad(idx[o - sxy - 1], idx[o - 1], idx[o], idx[o - sxy], !dedans);
    if (dedans !== (v[o + sxy] < 0)) quad(idx[o - 1 - nx], idx[o - nx], idx[o], idx[o - 1], !dedans);
  }
  const P = new Float32Array(pos), nor = new Float32Array(P.length), ao = new Float32Array(P.length / 3), e = 0.0025;
  for (let p = 0, q = 0; p < P.length; p += 3, q++) {
    const x = P[p], y = P[p + 1], z = P[p + 2];
    let gx = champ(x + e, y, z) - champ(x - e, y, z), gy = champ(x, y + e, z) - champ(x, y - e, z), gz = champ(x, y, z + e) - champ(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    nor[p] = gx; nor[p + 1] = gy; nor[p + 2] = gz;
    // occlusion : combien le champ est plus proche que prévu le long de la normale (aisselles, plis, col)
    let occ = 0, w = 1;
    for (let s = 1; s <= 5; s++) { const h = 0.011 * s; occ += w * (h - champ(x + gx * h, y + gy * h, z + gz * h)); w *= 0.55; }
    ao[q] = Math.min(1, Math.max(0, 1 - occ * 9));
  }
  return { pos: P, nor, ao, tri: new Uint32Array(tri) };
};

/* ---------- bordures, œillets et lacets ---------- */
function rayon(cx, cy, cz, dx, dy, dz, rMax) {
  let a = 0, b = rMax;
  for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (champ(cx + dx * m, cy + dy * m, cz + dz * m) < 0) a = m; else b = m; }
  return (a + b) / 2;
}
const surY = (x, z) => { let a = 0.6, b = 1.0; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (champ(x, m, z) < 0) a = m; else b = m; } return (a + b) / 2; };
const surZ = (x, y) => { let a = 0.0, b = 0.3; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (champ(x, y, m) < 0) a = m; else b = m; } return (a + b) / 2; };
F.surZ = surZ;
/* bande cousue le long d'un bord : pour chaque point, la normale de la surface (gradient du champ) et la direction
   « en dehors » de l'ouverture, dans la surface ; lissées le long de la courbe */
function cadre(pts, ferme, dehors) {
  const n = pts.length, N = [], O = [], e = 0.006;
  for (let i = 0; i < n; i++) {
    const de = dehors(pts[i]), x = pts[i][0] + de[0] * 0.009, y = pts[i][1] + de[1] * 0.009, z = pts[i][2] + de[2] * 0.009;   // à côté du bord
    const g = [champ(x + e, y, z) - champ(x - e, y, z), champ(x, y + e, z) - champ(x, y - e, z), champ(x, y, z + e) - champ(x, y, z - e)];
    N.push(norm(g)); O.push(de);
  }
  for (let k = 0; k < 4; k++) for (const V of [N, O]) {
    const W = V.map(v => v.slice());
    for (let i = 0; i < n; i++) {
      const a = ferme ? (i - 1 + n) % n : Math.max(0, i - 1), b = ferme ? (i + 1) % n : Math.min(n - 1, i + 1);
      for (let c = 0; c < 3; c++) V[i][c] = (W[a][c] + 2 * W[i][c] + W[b][c]) / 4;
    }
  }
  for (let i = 0; i < n; i++) {
    const a = ferme ? (i - 1 + n) % n : Math.max(0, i - 1), b = ferme ? (i + 1) % n : Math.min(n - 1, i + 1);
    const t = norm(sub(pts[b], pts[a])), nn = norm(N[i]);
    let o = norm(cross(nn, t)); if (dot(o, O[i]) < 0) o = o.map(v => -v);
    N[i] = nn; O[i] = o;
  }
  return { pts, nor: N, out: O };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
F.EP_COL = 0.0034;                                              // épaisseur de la bande du col (côte repliée)
F.bordures = function () {
  const out = { bandes: [], lacets: [], oeillets: [] };
  // bas arrondi (dos plus long) : ourlet replié vers l'intérieur
  const bas = [];
  for (let i = 0; i < 220; i++) {
    const f = i / 220 * Math.PI * 2, dx = Math.cos(f), dz = Math.sin(f);
    let y = F.basY(0), r = 0;
    for (let k = 0; k < 3; k++) { r = rayon(0, y, 0, dx, 0, dz, 0.5); y = F.basY(dz * r); }
    bas.push([dx * r, y, dz * r]);
  }
  out.bandes.push({ type: 'ourlet', ferme: true, larg: bas.map(() => 0.026), ...cadre(bas, true, () => [0, 1, 0]) });
  // poignets : même ourlet
  for (const s of [1, -1]) {
    const M = F.MANCHE, d = [s * M.cos, -M.sin, 0], c = [s * M.ax + d[0] * M.poignet, M.ay + d[1] * M.poignet, 0];
    const e2 = norm([d[1], -d[0], 0]), pts = [];
    for (let i = 0; i < 130; i++) {
      const f = i / 130 * Math.PI * 2, dir = [e2[0] * Math.sin(f), e2[1] * Math.sin(f), Math.cos(f)];
      const r = rayon(c[0], c[1], c[2], dir[0], dir[1], dir[2], 0.3);
      pts.push([c[0] + dir[0] * r, c[1] + dir[1] * r, c[2] + dir[2] * r]);
    }
    out.bandes.push({ type: 'ourlet', ferme: true, larg: pts.map(() => 0.026), ...cadre(pts, true, () => d.map(v => -v)) });
  }
  // col : bande côtelée du bas du V gauche, autour du cou par l'arrière, jusqu'au bas du V droit
  const C = F.COL, bordV = y => (y - C.yV) * C.pente;
  const ell = f => { const x = C.a * Math.cos(f), z = C.z0 + C.b * Math.sin(f); return [x, surY(x, z), z]; };
  let delta = 0;
  for (let i = 0; i < 400; i++) { delta = i * 0.005; const p = ell(Math.PI / 2 + delta); if (!(p[2] > 0.02 && Math.abs(p[0]) < bordV(p[1]) + 0.004)) break; }
  const arc = [];
  for (let i = 0; i <= 140; i++) arc.push(ell(Math.PI / 2 + delta + (2 * Math.PI - 2 * delta) * i / 140));
  const yG = arc[0][1], yD = arc[arc.length - 1][1], yBas = C.yV + 0.004;
  const bordPt = (y, s) => { const x = s * (bordV(y) + 0.003); return [x, y, surZ(x + s * 0.004, y) - 0.0008]; };
  const vG = [], vD = [];
  for (let i = 0; i < 26; i++) vG.push(bordPt(yBas + (yG - yBas) * i / 26, -1));
  for (let i = 1; i <= 26; i++) vD.push(bordPt(yD - (yD - yBas) * i / 26, 1));
  const col = [...vG, ...arc, ...vD], nV = vG.length, nA = arc.length;
  const dehors = p => p[1] > C.yV && p[2] > 0.02 && Math.abs(p[0]) < bordV(p[1]) + 0.01 ? [Math.sign(p[0]), 0, 0] : norm([p[0], 0, p[2] - C.z0]);
  const larg = col.map((p, i) => { const k = i < nV ? i / nV : i >= nV + nA ? 1 - (i - nV - nA) / nV : 1; return 0.021 + 0.007 * Math.min(1, Math.max(0, (k - 0.6) / 0.4)); });
  out.bandes.push({ type: 'col', ferme: false, larg, ...cadre(col, false, dehors) });
  // œillets sur la bande du V, puis le laçage croisé et les deux bouts qui pendent
  const h = F.EP_COL + 0.0004;
  const oe = F.OEILLETS.map(y => [-1, 1].map(s => { const x = s * (bordV(y) + 0.0135); return [x, y, surZ(x, y) + h]; }));
  for (const paire of oe) for (const p of paire) out.oeillets.push(p);
  const leve = (a, b, hh) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.max(a[2], b[2]) + hh]; return [[a[0], a[1], a[2] + 0.0015], m, [b[0], b[1], b[2] + 0.0015]]; };
  out.lacets.push(leve(oe[0][0], oe[0][1], 0.001));
  for (let i = 0; i < oe.length - 1; i++) { out.lacets.push(leve(oe[i][0], oe[i + 1][1], 0.002)); out.lacets.push(leve(oe[i][1], oe[i + 1][0], 0.0035)); }
  for (const s of [0, 1]) {                                                  // bouts libres : sortent de l'œillet du haut et pendent
    const p = oe[oe.length - 1][s], sg = s ? 1 : -1, pts = [[p[0], p[1], p[2] + 0.0015]];
    const pas = [[0.006, 0.006], [0.012, -0.012], [0.016, -0.04], [0.02, -0.07], [0.019 + 0.006 * sg, -0.1], [0.022, -0.125]];
    for (const [dx, dy] of pas) { const x = p[0] + sg * dx, y = p[1] + dy; pts.push([x, y, surZ(x, y) + 0.0045]); }
    out.lacets.push(pts);
  }
  return out;
};

if (typeof WorkerGlobalScope !== 'undefined' && G instanceof WorkerGlobalScope) {
  G.onmessage = e => {
    const t0 = Date.now(), m = F.mailler(e.data.pas), b = F.bordures();
    G.postMessage({ m, b, ms: Date.now() - t0 }, [m.pos.buffer, m.nor.buffer, m.ao.buffer, m.tri.buffer]);
  };
} else G.CHANDAIL_FORME = F;
})(self);
