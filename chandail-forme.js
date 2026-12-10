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
// col croisé en V des chandails actuels : pointe du V (haut de la pièce de menton) à yV, bande de wV le long du V
F.COL = { a: 0.086, b: 0.068, z0: -0.004, yV: 0.772, pente: 0.5, wV: 0.028, menton: 0.034 };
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
  return smax(d, -(y + 0.1), 0.01);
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
F.mailler = function (pas, piece) {
  const ch = piece ? piece.champ : champ, [x0, y0, z0, x1, y1, z1] = piece ? piece.bornes : [-0.92, -0.12, -0.21, 0.92, 0.92, 0.23];
  const nx = Math.ceil((x1 - x0) / pas) + 1, ny = Math.ceil((y1 - y0) / pas) + 1, nz = Math.ceil((z1 - z0) / pas) + 1;
  const N = nx * ny * nz, v = new Float32Array(N), sxy = nx * ny;
  const B = 4, marge = B * pas * 1.9;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = ch(x0 + (i + B / 2) * pas, y0 + (j + B / 2) * pas, z0 + (k + B / 2) * pas), loin = Math.abs(c) > marge;
    for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) {
      let o = kk * sxy + jj * nx + i;
      for (let ii = i; ii < Math.min(i + B, nx); ii++, o++) v[o] = loin ? c : ch(x0 + ii * pas, y0 + jj * pas, z0 + kk * pas);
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
    let gx = ch(x + e, y, z) - ch(x - e, y, z), gy = ch(x, y + e, z) - ch(x, y - e, z), gz = ch(x, y, z + e) - ch(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    nor[p] = gx; nor[p + 1] = gy; nor[p + 2] = gz;
    // occlusion : combien le champ est plus proche que prévu le long de la normale (aisselles, plis, col)
    let occ = 0, w = 1;
    for (let s = 1; s <= 5; s++) { const h = 0.011 * s; occ += w * (h - ch(x + gx * h, y + gy * h, z + gz * h)); w *= 0.55; }
    ao[q] = Math.min(1, Math.max(0, 1 - occ * 9));
  }
  return { pos: P, nor, ao, tri: new Uint32Array(tri) };
};

/* ---------- bordures : col et ourlets ---------- */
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
F.EP_COL = 0.0036;                                              // épaisseur de la bande du col (deux plis)
F.bordures = function () {
  const out = { bandes: [] };
  // bas arrondi (dos plus long) : ourlet replié vers l'intérieur
  const bas = [];
  for (let i = 0; i < 220; i++) {
    const f = i / 220 * Math.PI * 2, dx = Math.cos(f), dz = Math.sin(f);
    let y = F.basY(0), r = 0;
    for (let k = 0; k < 3; k++) { r = rayon(0, y, 0, dx, 0, dz, 0.5); y = F.basY(dz * r); }
    bas.push([dx * r, y, dz * r]);
  }
  out.bandes.push({ type: 'ourlet', ferme: true, larg: bas.map(() => 0.026), ...cadre(bas, true, () => [0, 1, 0]) });
  // poignets : bande repliée de 4,5 cm cousue au bout de la manche
  for (const s of [1, -1]) {
    const M = F.MANCHE, d = [s * M.cos, -M.sin, 0], c = [s * M.ax + d[0] * M.poignet, M.ay + d[1] * M.poignet, 0];
    const e2 = norm([d[1], -d[0], 0]), pts = [];
    for (let i = 0; i < 130; i++) {
      const f = i / 130 * Math.PI * 2, dir = [e2[0] * Math.sin(f), e2[1] * Math.sin(f), Math.cos(f)];
      const r = rayon(c[0], c[1], c[2], dir[0], dir[1], dir[2], 0.3);
      pts.push([c[0] + dir[0] * r, c[1] + dir[1] * r, c[2] + dir[2] * r]);
    }
    out.bandes.push({ type: 'poignet', ferme: true, larg: pts.map(() => 0.045), ...cadre(pts, true, () => d.map(v => -v)) });
  }
  // col : couture d'encolure, du bas du V gauche, autour du cou par l'arrière, au bas du V droit.
  // La bande part de cette couture vers l'ouverture : à plat le long du V, relevée derrière le cou.
  const C = F.COL, bordV = y => (y - C.yV) * C.pente + C.wV;
  const ell = f => { const x = C.a * Math.cos(f), z = C.z0 + C.b * Math.sin(f); return [x, surY(x, z), z]; };
  let delta = 0;
  for (let i = 0; i < 400; i++) { delta = i * 0.005; const p = ell(Math.PI / 2 + delta); if (!(p[2] > 0.02 && Math.abs(p[0]) < bordV(p[1]) + 0.004)) break; }
  const arc = [];
  for (let i = 0; i <= 150; i++) arc.push(ell(Math.PI / 2 + delta + (2 * Math.PI - 2 * delta) * i / 150));
  const yG = arc[0][1], yD = arc[arc.length - 1][1];
  const bordPt = (y, s) => { const x = s * bordV(y); return [x, y, surZ(x, y)]; };
  const vG = [], vD = [];
  // les deux bandes descendent 1,2 cm sous la pointe du V et se croisent sur la pièce de menton, la droite par-dessus
  const yBas = C.yV - 0.012;
  for (let i = 0; i < 30; i++) vG.push(bordPt(yBas + (yG - yBas) * i / 30, -1));
  for (let i = 1; i <= 30; i++) vD.push(bordPt(yD - (yD - yBas) * i / 30, 1));
  const col = [...vG, ...arc, ...vD], nV = vG.length;
  const dehors = p => p[2] > 0.02 && Math.abs(p[0]) < bordV(p[1]) + 0.01 ? [Math.sign(p[0]), 0, 0] : norm([p[0], 0, p[2] - C.z0]);
  // relevé de la bande (0 = à plat, 1 = debout) et largeur : à plat sur le V, debout derrière le cou
  const derriere = col.map((p, i) => i < nV || i >= nV + arc.length ? 0 : Math.min(1, Math.max(0, (1 - (p[2] - C.z0) / C.b) / 2)));
  const cc = cadre(col, false, dehors), dir = [], ext = [];
  for (let i = 0; i < col.length; i++) {
    const k = derriere[i] * derriere[i] * (3 - 2 * derriere[i]), N = cc.nor[i], O = cc.out[i];
    const plat = norm([-O[0] * 0.99 + N[0] * 0.12, -O[1] * 0.99 + N[1] * 0.12, -O[2] * 0.99 + N[2] * 0.12]);   // vers l'ouverture, à peine relevée
    const r = norm([col[i][0], 0, col[i][2] - C.z0]), debout = norm([-r[0] * 0.22, 1, -r[2] * 0.22]);     // vers le haut, contre le cou
    const D = norm(plat.map((v, c) => v * (1 - k) + debout[c] * k));
    const a = Math.max(0, i - 1), bb = Math.min(col.length - 1, i + 1), T = norm(sub(col[bb], col[a]));
    let E = norm(cross(T, D)); if (dot(E, N.map((v, c) => v + O[c] * k * 1.5)) < 0) E = E.map(v => -v);
    dir.push(D); ext.push(E);
  }
  const hausse = col.map((p, i) => i >= nV + arc.length ? F.EP_COL * 1.1 * (1 - Math.min(1, Math.max(0, (p[1] - C.yV) / 0.03))) : 0);
  out.bandes.push({ type: 'col', ferme: false, larg: derriere.map(k => C.wV + 0.007 * k), hausse, ...cc, dir, ext });
  return out;
};

/* ---------- uniforme complet (demande de l'utilisateur du 10 décembre 2026, même thème que le chandail) ----------
   Culottes, bas, patins, casque et gants, posés sur un mannequin invisible : le bas du chandail tombe sur le haut
   des cuisses, la glace est à F.SOL. Chaque pièce a son champ et sa boîte ; les gants sont calculés à gauche du
   porteur (x > 0) et retournés en miroir pour la droite. */
F.SOL = -0.745;
F.CULOTTES = { haut: 0.30, bas: -0.205, cx: 0.112 };
F.BAS = { haut: -0.09, bas: -0.60, bande: [-0.44, -0.29] };
F.BAS_CX = y => 0.100 + 0.008 * sstep(-0.55, -0.10, y);
F.PATIN = { x: 0.100, semelle: F.SOL + 0.068 };
F.CASQUE = { c: [0, 1.05, -0.005], r: [0.104, 0.114, 0.13], ep: 0.013 };
F.casqueBord = z => 0.99 + 0.093 * sstep(0.02, 0.095, z);
F.GANT = { de: 0.64, poignet: 0.83, main: 0.915 };
function ellipsoide(x, y, z, a, b, c) {
  const u = x / a, v = y / b, w = z / c, k0 = Math.sqrt(u * u + v * v + w * w);
  const u2 = x / (a * a), v2 = y / (b * b), w2 = z / (c * c), k1 = Math.sqrt(u2 * u2 + v2 * v2 + w2 * w2);
  return k1 < 1e-9 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1;
}
function boite(x, y, z, hx, hy, hz, r) {
  const qx = Math.abs(x) - hx + r, qy = Math.abs(y) - hy + r, qz = Math.abs(z) - hz + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}
// boudin (capsule) de a à b, aplati selon la 2e coordonnée (k > 1 : plus épais que large)
function boudin(p0, p1, p2, a0, a1, a2, b0, b1, b2, r, k) {
  const d0 = b0 - a0, d1 = b1 - a1, d2 = b2 - a2, q0 = p0 - a0, q1 = p1 - a1, q2 = p2 - a2;
  const h = Math.min(1, Math.max(0, (q0 * d0 + q1 * d1 + q2 * d2) / (d0 * d0 + d1 * d1 + d2 * d2)));
  const e0 = q0 - d0 * h, e1 = (q1 - d1 * h) / k, e2 = q2 - d2 * h;
  return Math.sqrt(e0 * e0 + e1 * e1 + e2 * e2) - r;
}
function culottes(x, y, z) {
  const C = F.CULOTTES, ax = Math.abs(x);
  // sous le chandail (demi-profondeur 0,148), les culottes restent en dedans : 12,6 cm au plus
  const aj = 0.098 + 0.020 * sstep(-0.20, 0.03, y) + 0.004 * sstep(-0.17, -0.205, y), bj = 0.118 + 0.006 * sstep(-0.20, -0.06, y);
  const jambe = ellipse(ax - C.cx, z, aj, bj);
  let bassin = ellipse(x, z, 0.212 - 0.012 * sstep(0.12, 0.30, y), 0.12 - 0.006 * sstep(0.12, 0.30, y));
  bassin = smax(bassin, 0.035 - y, 0.05);
  let d = smin(jambe, bassin, 0.04);
  d = smax(d, y - C.haut, 0.01);
  d = smax(d, C.bas - y, 0.006);
  if (d > 0.03 || d < -0.03) return d;
  const n1 = bruit(x * 6 + 1, y * 6, z * 6);
  // coquilles rembourrées : protège-cuisse devant, hanches sur les côtés ; ourlet roulé au bas
  d -= 0.006 * Math.exp(-(((ax - 0.11) / 0.05) ** 2)) * sstep(0.0, 0.08, z) * sstep(-0.2, -0.16, y) * (1 - sstep(-0.06, -0.02, y));
  d -= 0.008 * Math.exp(-(((ax - 0.2) / 0.045) ** 2 + ((y - 0.11) / 0.07) ** 2)) * (1 - sstep(0.04, 0.1, Math.abs(z)));
  d -= 0.0028 * Math.exp(-(((y - C.bas - 0.008) / 0.006) ** 2));
  // plis du nylon : pli de l'aine devant, ondulations
  d += 0.0024 * Math.sin(y * 85 + 3 * n1) * Math.exp(-((((ax - 0.07)) / 0.06) ** 2)) * sstep(0, 0.06, z) * Math.exp(-((((y + 0.01)) / 0.05) ** 2));
  d += 0.0014 * fbm(x * 8, y * 8, z * 8) + 0.0012 * Math.sin(ax * 40 + 2 * n1) * sstep(-0.1, -0.2, y);
  return d;
}
function bas(x, y, z) {
  const B = F.BAS, ax = Math.abs(x) - F.BAS_CX(y);
  const a = 0.048 + 0.008 * sstep(-0.60, -0.50, y) + 0.010 * sstep(-0.50, -0.38, y) + 0.002 * sstep(-0.38, -0.24, y) + 0.006 * sstep(-0.24, -0.10, y);
  const b = 0.056 + 0.010 * sstep(-0.60, -0.50, y) + 0.014 * sstep(-0.50, -0.38, y) + 0.008 * sstep(-0.38, -0.24, y) + 0.002 * sstep(-0.24, -0.10, y);
  const zc = 0.004 - 0.008 * Math.exp(-(((y + 0.40) / 0.07) ** 2)) + 0.010 * Math.exp(-(((y + 0.24) / 0.05) ** 2));
  let d = ellipse(ax, z - zc, a, b);
  d = smax(d, Math.max(y - B.haut, B.bas - y), 0.004);
  if (d > 0.03 || d < -0.03) return d;
  const n1 = bruit(x * 7, y * 7 + 5, z * 7);
  // le bas tire sur le protège-tibia (devant lisse) et fronce au-dessus du patin
  d += 0.0026 * Math.sin(y * 170 + 2.6 * n1 + (x > 0 ? 0 : 1.7)) * sstep(-0.49, -0.56, y) * (0.5 + 0.5 * sstep(0.02, -0.03, z - zc));
  d += 0.0012 * fbm(x * 10, y * 10, z * 10) - 0.0016 * Math.exp(-(((z - zc - b) / 0.02) ** 2)) * Math.exp(-((ax / 0.02) ** 2)) * sstep(-0.5, -0.3, y);
  return d;
}
function patins(x, y, z) {
  const P = F.PATIN, ax = Math.abs(x) - P.x, ys = P.semelle;
  // pied : boîte arrondie, plus étroite et plus basse vers le bout
  const hx = 0.040 - 0.008 * sstep(0.08, 0.19, z), hy = 0.033 - 0.008 * sstep(0.06, 0.19, z);
  const pied = boite(ax, y - (ys + hy), z - 0.055, hx, hy, 0.135, 0.026);
  // cheville : haute, le protège-tendon monte derrière
  const yTop = ys + 0.150 + 0.03 * sstep(-0.03, -0.1, z);
  const cheville = smax(ellipse(ax, z + 0.035, 0.061, 0.074), Math.max(y - yTop, ys - y), 0.012);
  // languette, penchée vers l'avant au-dessus du coup-de-pied
  const ty = y - (ys + 0.13), tz = z - 0.03, c = 0.94, sn = 0.34;
  const langue = boite(ax, ty * c - tz * sn, ty * sn + tz * c, 0.03, 0.055, 0.011, 0.009);
  let d = smin(smin(pied, cheville, 0.035), langue, 0.012);
  d = smax(d, ys - y, 0.002);
  return d;
}
function casque(x, y, z) {
  const K = F.CASQUE, px = x - K.c[0], py = y - K.c[1], pz = z - K.c[2], ax = Math.abs(x);
  let dO = ellipsoide(px, py, pz, K.r[0], K.r[1], K.r[2]);
  const dI = ellipsoide(px, py, pz, K.r[0] - K.ep, K.r[1] - K.ep, K.r[2] - K.ep);
  // nervures du dessus, rebord derrière la nuque
  dO -= 0.0015 * Math.exp(-(((ax - 0.045) / 0.016) ** 2)) * sstep(1.09, 1.14, y);
  dO -= 0.0035 * Math.exp(-(((y - 1.018) / 0.011) ** 2)) * sstep(-0.04, -0.1, z);
  let d = smax(dO, -dI, 0.003);
  return smax(d, F.casqueBord(z) - y, 0.004);
}
function gant(x, y, z) {
  const M = F.MANCHE, G = F.GANT, px = x - M.ax, py = y - M.ay;
  const u = px * M.cos - py * M.sin, w = px * M.sin + py * M.cos, v = z;
  // manchette : tube qui rentre dans la manche, bourrelet au poignet
  let d = smax(ellipse(w, v, 0.058, 0.066), Math.max(G.de - u, u - G.poignet), 0.01);
  d -= 0.004 * Math.exp(-(((u - G.poignet + 0.012) / 0.008) ** 2));
  // dos de la main rembourré
  const main = boite(u - 0.875, w - 0.004, v - 0.003, 0.056, 0.038, 0.061, 0.03);
  d = smin(d, main, 0.018);
  // quatre doigts en boudins, légèrement repliés vers la paume ; pouce sur le devant
  const VD = [0.044, 0.0148, -0.0148, -0.044], LD = [0.074, 0.084, 0.081, 0.068];
  let doigts = 1;
  for (let i = 0; i < 4; i++) {
    const u0 = G.main, u1 = u0 + LD[i];
    doigts = smin(doigts, boudin(u, w, v, u0 - 0.01, 0.006, VD[i], u1, -0.008, VD[i] * 0.97, 0.0168, 1.55), 0.008);
  }
  d = smin(d, doigts, 0.012);
  d = smin(d, boudin(u, w, v, 0.845, -0.006, 0.058, 0.915, -0.022, 0.07, 0.02, 1.15), 0.014);
  if (d > 0.02 || d < -0.02) return d;
  // segments du dos de la main et jointures des doigts
  d += 0.003 * (Math.exp(-(((u - 0.842) / 0.004) ** 2)) + Math.exp(-(((u - 0.878) / 0.004) ** 2))) * sstep(0.0, 0.03, w);
  d += 0.0022 * Math.exp(-(((u - G.main - 0.045) / 0.004) ** 2)) * sstep(-0.01, 0.01, w);
  return d + 0.0008 * fbm(x * 12, y * 12, z * 12);
}
F.PIECES = {
  culottes: { champ: culottes, bornes: [-0.26, -0.22, -0.19, 0.26, 0.32, 0.2] },
  bas: { champ: bas, bornes: [-0.2, -0.615, -0.11, 0.2, -0.075, 0.125] },
  patins: { champ: patins, bornes: [-0.18, F.SOL + 0.06, -0.13, 0.18, -0.47, 0.22] },
  casque: { champ: casque, bornes: [-0.125, 0.97, -0.15, 0.125, 1.18, 0.145], fin: 0.66 },
  gants: { champ: gant, bornes: [0.62, 0.04, -0.11, 1.13, 0.48, 0.13], miroir: true },
};
F.champPiece = (k, x, y, z) => F.PIECES[k].champ(x, y, z);

if (typeof WorkerGlobalScope !== 'undefined' && G instanceof WorkerGlobalScope) {
  G.onmessage = e => {
    const t0 = Date.now(), P = e.data.piece && F.PIECES[e.data.piece];
    const m = F.mailler(P ? e.data.pas * (P.fin || 1) : e.data.pas, P), b = P ? null : F.bordures();
    G.postMessage({ m, b, ms: Date.now() - t0 }, [m.pos.buffer, m.nor.buffer, m.ao.buffer, m.tri.buffer]);
  };
} else G.CHANDAIL_FORME = F;
})(self);
