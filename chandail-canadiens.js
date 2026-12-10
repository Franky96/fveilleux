/* Chandail des Canadiens — concept alternatif en 3D (10 décembre 2026, demande de l'utilisateur).
   Le chandail est une forme lisse calculée (champ de distance signée : corps elliptique, épaules en pente, manches coniques
   fondues dans le corps, plis du tissu), maillée par « surface nets ». Les ouvertures (bas, poignets, col en V) sont
   découpées dans le nuanceur et bordées d'un bourrelet. Bande, lettrage et logos sont peints par le nuanceur à partir
   d'une image (atlas) dessinée au canevas : rien n'est téléchargé. Unités : mètres, bas du chandail à y = 0. */
'use strict';
(function () {
const $ = id => document.getElementById(id);
const DOUX = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- dimensions ---------- */
const MANCHE = { ax: 0.22, ay: 0.73, cos: 0.819, sin: 0.574, r0: 0.106, r1: 0.082, poignet: 0.72, fin: 0.75 };
const BANDE = { bas: 0.35, haut: 0.50 };                 // bleu en haut, blanc, rouge en bas (5 cm chacune)
const BANDE_MANCHE = { de: 0.40, a: 0.52 };              // le long de la manche, depuis l'emmanchure
const COL = { a: 0.086, b: 0.068, z0: -0.004, yV: 0.745, pente: 0.5 };

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const douxPlus = (x, k) => k * Math.log(1 + Math.exp(x / k));
function ellipse(x, z, a, b) {                          // distance approchée à une ellipse (négative dedans)
  const u = x / a, w = z / b, u2 = x / (a * a), w2 = z / (b * b), k0 = Math.sqrt(u * u + w * w), k1 = Math.sqrt(u2 * u2 + w2 * w2);
  return k1 < 1e-9 ? -Math.min(a, b) : k0 * (k0 - 1) / k1;
}

/* ---------- forme du chandail : distance signée ---------- */
function corps(x, y, z) {
  const W = 0.30 + 0.016 * (1 - sstep(0, 0.45, y));
  const D = 0.148 - 0.062 * sstep(0.6, 0.88, y) + 0.012 * Math.exp(-(((y - 0.56) / 0.13) ** 2));
  let d = ellipse(x, z - 0.004 * sstep(0.5, 0.8, y), W, D);
  const yHaut = 0.868 - 0.46 * douxPlus(Math.abs(x) - 0.075, 0.025);
  d = smax(d, (y - yHaut) * 0.9, 0.04);
  return smax(d, -(y + 0.03), 0.01);
}
function manche(x, y, z) {                              // retourne [distance, t le long de la manche]
  const s = x >= 0 ? 1 : -1, M = MANCHE;
  const px = x - s * M.ax, py = y - M.ay, dx = s * M.cos, dy = -M.sin;
  const t = px * dx + py * dy, tc = Math.min(Math.max(t, 0), M.fin);
  const r = M.r0 + (M.r1 - M.r0) * tc / M.fin - 0.012 * sstep(0.62, 0.71, tc);
  const qx = px - dx * tc, qy = py - dy * tc;
  return [Math.sqrt(qx * qx + qy * qy + z * z) - r, t, qx, qy, s];
}
function champ(x, y, z) {
  const b = corps(x, y, z), [m, t, qx, qy, s] = manche(x, y, z);
  let d = smin(b, m, 0.06);
  // plis : tombé vertical vers le bas, ondulations douces, plis de compression au coude et sous le bras
  const bas = 1 - sstep(0, 0.3, y);
  d += 0.0045 * bas * Math.sin(23 * x + 1.7 * Math.sin(9 * y + 2 * z) + (z > 0 ? 0 : 1.3));
  d += 0.0022 * Math.sin(11 * x + 3.1) * Math.sin(9 * y + 1.3) * Math.cos(7 * z + 0.5);
  // plis en biais qui partent des aisselles vers le centre (le tissu tiré par les manches)
  const ax = Math.abs(x) - 0.25, ay = y - 0.55, aisselle = Math.exp(-(ax * ax + ay * ay) / 0.012);
  d += 0.0032 * aisselle * Math.sin(36 * (Math.abs(x) * 0.6 + y * 0.8) + (x > 0 ? 0.7 : 0) + 4 * z);
  if (t > 0.05 && t < M_FIN) {
    const poids = Math.min(1, Math.max(0, (b - m) / 0.05));
    const dessous = 0.5 - 0.5 * ((-qx * s * MANCHE.sin - qy * MANCHE.cos) / (Math.sqrt(qx * qx + qy * qy + z * z) + 1e-6)); // 1 sous le bras
    d += poids * 0.0016 * (Math.sin(t * 46 + 3 * z + s) + 0.6 * Math.sin(t * 83 - 5 * z + 2 * s)) * sstep(0.12, 0.3, t) * (1 - sstep(0.58, 0.7, t)) * (0.45 + 0.55 * dessous);
  }
  return d;
}
const M_FIN = MANCHE.fin;

/* ---------- maillage : surface nets sur une grille de 6 mm ---------- */
function mailler(pas) {
  const x0 = -0.92, y0 = -0.06, z0 = -0.21, x1 = 0.92, y1 = 0.92, z1 = 0.23;
  const nx = Math.ceil((x1 - x0) / pas) + 1, ny = Math.ceil((y1 - y0) / pas) + 1, nz = Math.ceil((z1 - z0) / pas) + 1;
  const N = nx * ny * nz, v = new Float32Array(N), sxy = nx * ny;
  // passe grossière par blocs de 4 : un bloc loin de la surface est rempli sans calcul
  const B = 4, marge = B * pas * 1.9;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const cx = x0 + (i + B / 2) * pas, cy = y0 + (j + B / 2) * pas, cz = z0 + (k + B / 2) * pas;
    const c = champ(cx, cy, cz), loin = Math.abs(c) > marge;
    for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) {
      let o = kk * sxy + jj * nx + i;
      for (let ii = i; ii < Math.min(i + B, nx); ii++, o++)
        v[o] = loin ? c : champ(x0 + ii * pas, y0 + jj * pas, z0 + kk * pas);
    }
  }
  // un sommet par cellule traversée : moyenne des points de passage sur ses arêtes
  const idx = new Int32Array(N).fill(-1), pos = [], AR = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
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
  // faces : un quadrilatère par arête de la grille qui change de signe
  const tri = [];
  const quad = (a, b, c, d, inv) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (inv) tri.push(a, d, c, a, c, b); else tri.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = k * sxy + j * nx + i, dedans = v[o] < 0;
    if (dedans !== (v[o + 1] < 0))   // arête en x : cellules autour dans le plan (y, z)
      quad(idx[o - nx - sxy], idx[o - sxy], idx[o], idx[o - nx], !dedans);
    if (dedans !== (v[o + nx] < 0))  // arête en y : plan (z, x)
      quad(idx[o - sxy - 1], idx[o - 1], idx[o], idx[o - sxy], !dedans);
    if (dedans !== (v[o + sxy] < 0)) // arête en z : plan (x, y)
      quad(idx[o - 1 - nx], idx[o - nx], idx[o], idx[o - 1], !dedans);
  }
  // normales lisses : gradient du champ
  const nor = new Float32Array(pos.length), e = 0.0025;
  for (let p = 0; p < pos.length; p += 3) {
    const x = pos[p], y = pos[p + 1], z = pos[p + 2];
    let gx = champ(x + e, y, z) - champ(x - e, y, z), gy = champ(x, y + e, z) - champ(x, y - e, z), gz = champ(x, y, z + e) - champ(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1; nor[p] = gx / l; nor[p + 1] = gy / l; nor[p + 2] = gz / l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(tri);
  return g;
}

/* ---------- bordures : bas, poignets et col ---------- */
function rayonSurface(cx, cy, cz, dx, dy, dz, rMax) {   // premier passage dedans → dehors le long d'un rayon
  let a = 0, b = rMax;
  for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (champ(cx + dx * m, cy + dy * m, cz + dz * m) < 0) a = m; else b = m; }
  return (a + b) / 2;
}
function bordures() {
  const anneaux = [];
  // bas du chandail
  const bas = [];
  for (let i = 0; i < 180; i++) {
    const f = i / 180 * Math.PI * 2, dx = Math.cos(f), dz = Math.sin(f), r = rayonSurface(0, 0.002, 0, dx, 0, dz, 0.5);
    bas.push(new THREE.Vector3(dx * r, 0.002, dz * r));
  }
  anneaux.push([bas, 0.0055]);
  // poignets
  for (const s of [1, -1]) {
    const M = MANCHE, d = new THREE.Vector3(s * M.cos, -M.sin, 0), c = new THREE.Vector3(s * M.ax, M.ay, 0).addScaledVector(d, M.poignet - 0.003);
    const e1 = new THREE.Vector3(0, 0, 1), e2 = new THREE.Vector3().crossVectors(d, e1).normalize(), pts = [];
    for (let i = 0; i < 96; i++) {
      const f = i / 96 * Math.PI * 2, dir = e1.clone().multiplyScalar(Math.cos(f)).addScaledVector(e2, Math.sin(f));
      const r = rayonSurface(c.x, c.y, c.z, dir.x, dir.y, dir.z, 0.3);
      pts.push(c.clone().addScaledVector(dir, r));
    }
    anneaux.push([pts, 0.006]);
  }
  // col : ellipse sur le dessus des épaules, puis le V devant
  const C = COL, dansV = (x, y, z) => z > 0.03 && y > C.yV && Math.abs(x) < (y - C.yV) * C.pente;
  const surY = (x, z) => { let a = 0.6, b = 1.0; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (champ(x, m, z) < 0) a = m; else b = m; } return (a + b) / 2; };
  const surZ = (x, y) => { let a = 0.0, b = 0.3; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (champ(x, y, m) < 0) a = m; else b = m; } return (a + b) / 2; };
  const ell = f => { const x = C.a * Math.cos(f), z = C.z0 + C.b * Math.sin(f); return new THREE.Vector3(x, surY(x, z), z); };
  let delta = 0;
  for (let i = 0; i < 400; i++) { delta = i * 0.005; const p = ell(Math.PI / 2 + delta); if (!dansV(p.x, p.y, p.z)) break; }
  const col = [];
  for (let i = 0; i <= 120; i++) col.push(ell(Math.PI / 2 + delta + (2 * Math.PI - 2 * delta) * i / 120));
  const yJ = col[col.length - 1].y;
  for (let i = 1; i <= 24; i++) { const y = yJ - (yJ - C.yV) * i / 24, x = (y - C.yV) * C.pente; col.push(new THREE.Vector3(x, y, surZ(x, y))); }
  for (let i = 23; i >= 1; i--) { const y = yJ - (yJ - C.yV) * i / 24, x = -(y - C.yV) * C.pente; col.push(new THREE.Vector3(x, y, surZ(x, y))); }
  anneaux.push([col, 0.0085]);
  return anneaux;
}

/* ---------- atlas : lettrage et logos dessinés au canevas ---------- */
const AT = 2048;
const ZONES = {   // [x, y, l, h] en pixels, et taille réelle (hauteur, en m)
  habs: [0, 0, 2048, 512, 0.135],
  nom: [0, 512, 2048, 256, 0.06],
  num: [0, 768, 1024, 768, 0.20],
  ch: [1024, 768, 512, 512, 0.088],
  v0: [0, 1536, 512, 512, 0.07], v1: [512, 1536, 512, 512, 0.07], v2: [1024, 1536, 512, 512, 0.07], v3: [1536, 1536, 512, 512, 0.07],
};
const COUL = { noir: '#0f1012', bleu: '#192168', blanc: '#f2f2ee', rouge: '#af1e2d', vert: '#1d6a3c' };
const FEUILLE = [[50, 2], [42, 18], [34, 14], [38, 36], [26, 26], [24, 32], [12, 30], [16, 42], [8, 46], [30, 62], [26, 70], [48, 66], [48, 86], [52, 86], [52, 66], [74, 70], [70, 62], [92, 46], [84, 42], [88, 30], [76, 32], [74, 26], [62, 36], [66, 14], [58, 18]];

function dessinerCH(g, cx, cy, R) {                      // logo actuel, redessiné : C rouge, H blanc bordé de bleu
  const r = R * 0.52, a0 = 0.27 * Math.PI, a1 = 1.73 * Math.PI;
  const C = () => { g.beginPath(); g.arc(cx, cy, R, a0, a1, false); g.arc(cx, cy, r, a1, a0, true); g.closePath(); };
  g.lineJoin = 'miter';
  C(); g.lineWidth = R * 0.16; g.strokeStyle = COUL.blanc; g.stroke();
  C(); g.lineWidth = R * 0.07; g.strokeStyle = COUL.bleu; g.stroke();
  C(); g.fillStyle = COUL.rouge; g.fill();
  const h = R * 0.86, sw = R * 0.22, xg = cx - R * 0.36, xd = cx + R * 0.42, bh = R * 0.2;
  const H = () => { g.beginPath(); g.rect(xg, cy - h / 2, sw, h); g.rect(xd, cy - h / 2, sw, h); g.rect(xg, cy - bh / 2, xd - xg + sw, bh); };
  H(); g.lineWidth = R * 0.11; g.strokeStyle = COUL.bleu; g.stroke();
  // le H est fait de trois rectangles : on remplit sans le trait intérieur
  g.fillStyle = COUL.blanc; g.fillRect(xg, cy - h / 2, sw, h); g.fillRect(xd, cy - h / 2, sw, h); g.fillRect(xg, cy - bh / 2, xd - xg + sw, bh);
}
function lettre(g, txt, police, cx, cy, taille, fond, trait, epais) {
  const m = /^(\d{3}) (.*)$/.exec(police);                // « 700 Georgia… » : la graisse va avant la taille
  g.font = m ? `${m[1]} ${taille}px ${m[2]}` : `${taille}px ${police}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (trait) { g.lineWidth = epais; g.strokeStyle = trait; g.strokeText(txt, cx, cy); }
  g.fillStyle = fond; g.fillText(txt, cx, cy);
}
const ANCIENS = [
  { an: '1909-1910', nom: 'C du Club athlétique', f: (g, c, R) => lettre(g, 'C', '700 Georgia, "Times New Roman", serif', c, c + R * 0.07, R * 2.1, COUL.bleu, COUL.blanc, R * 0.1) },
  { an: '1910-1911', nom: 'C gothique', f: (g, c, R) => lettre(g, 'C', '"UnifrakturMaguntia", "Old English Text MT", serif', c, c + R * 0.1, R * 2.0, COUL.vert, COUL.blanc, R * 0.1) },
  { an: '1912-1913', nom: "Feuille d'érable, CAC", f: (g, c, R) => {
    g.beginPath(); FEUILLE.forEach(([x, y], i) => { const px = c + (x - 50) / 50 * R * 1.02, py = c + (y - 46) / 50 * R * 1.02; i ? g.lineTo(px, py) : g.moveTo(px, py); });
    g.closePath(); g.lineJoin = 'round'; g.lineWidth = R * 0.07; g.strokeStyle = COUL.rouge; g.fillStyle = COUL.blanc; g.fill(); g.stroke();
    lettre(g, 'CAC', '700 Georgia, "Times New Roman", serif', c, c - R * 0.1, R * 0.52, COUL.rouge);
  } },
  { an: '1917-1918', nom: 'Premier CH', f: (g, c, R) => {
    lettre(g, 'C', '700 Georgia, "Times New Roman", serif', c, c + R * 0.07, R * 2.15, COUL.rouge, COUL.blanc, R * 0.09);
    lettre(g, 'H', '700 Georgia, "Times New Roman", serif', c + R * 0.08, c + R * 0.04, R * 0.82, COUL.blanc, COUL.bleu, R * 0.07);
  } },
];
function dessinerAtlas(cv, nom, num) {
  const g = cv.getContext('2d');
  g.clearRect(0, 0, AT, AT);
  // HABS : noir, un peu moins haut que la bande (lettres de 12,5 cm dans une bande de 15)
  { const [x, y, l, h, m] = ZONES.habs, haut = 0.125 / m * h;   // hauteur de capitale voulue, en pixels
    g.font = '400px Graduate, "Arial Black", sans-serif';
    const me = g.measureText('HABS'), cap = (me.actualBoundingBoxAscent + me.actualBoundingBoxDescent) || 290;
    const taille = 400 * haut / cap; g.font = `${taille}px Graduate, "Arial Black", sans-serif`;
    const larg = g.measureText('HABS').width, sx = Math.min(1, (l * 0.94) / larg);
    g.save(); g.translate(x + l / 2, y + h / 2); g.scale(sx, 1); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const m2 = g.measureText('HABS'); g.fillStyle = '#0d0e10';
    g.fillText('HABS', 0, (m2.actualBoundingBoxAscent - m2.actualBoundingBoxDescent) / 2); g.restore(); }
  // nom
  { const [x, y, l, h] = ZONES.nom, t = (nom || '').toUpperCase();
    if (t) { g.font = `${h * 0.78}px Graduate, "Arial Black", sans-serif`; const sx = Math.min(1, l * 0.96 / g.measureText(t).width);
      g.save(); g.translate(x + l / 2, y + h / 2); g.scale(sx, 1); lettre(g, t, 'Graduate, "Arial Black", sans-serif', 0, h * 0.04, h * 0.78, COUL.blanc); g.restore(); } }
  // numéro : blanc, liseré rouge puis bleu
  { const [x, y, l, h] = ZONES.num, t = String(num ?? '');
    if (t) { g.font = `${h * 0.9}px Graduate, "Arial Black", sans-serif`; const sx = Math.min(1, l * 0.9 / g.measureText(t).width);
      g.save(); g.translate(x + l / 2, y + h / 2); g.scale(sx, 1);
      lettre(g, t, 'Graduate, "Arial Black", sans-serif', 0, h * 0.06, h * 0.9, COUL.blanc, COUL.bleu, h * 0.12);
      lettre(g, t, 'Graduate, "Arial Black", sans-serif', 0, h * 0.06, h * 0.9, COUL.blanc, COUL.rouge, h * 0.06);
      g.restore(); } }
  { const [x, y, l] = ZONES.ch; dessinerCH(g, x + l / 2, y + l / 2, l * 0.42); }
  ANCIENS.forEach((a, i) => { const [x, y, l] = ZONES['v' + i]; g.save(); g.beginPath(); g.rect(x, y, l, l); g.clip(); g.translate(x, y); a.f(g, l / 2, l * 0.4); g.restore(); });
}
const rectUV = k => { const [x, y, l, h] = ZONES[k]; return new THREE.Vector4(x / AT, 1 - (y + h) / AT, l / AT, h / AT); };
const tailleM = k => { const [, , l, h, m] = ZONES[k]; return new THREE.Vector2(m * l / h, m); };   // largeur, hauteur en m

/* ---------- nuanceur : couleurs, lettrage, logos, maille du tissu, ouvertures ---------- */
const lin = h => { const c = new THREE.Color(h).convertSRGBToLinear(); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };  // couleurs CSS (sRGB) passées en linéaire pour le nuanceur
const GLSL = () => `
uniform sampler2D tAtlas;
uniform vec4 rHabs, rNom, rNum, rCH, rV0, rV1, rV2, rV3;
uniform vec2 sHabs, sNom, sNum, sCH, sV;
varying vec3 vPosO; varying vec3 vNorO;
const vec3 cNoir = ${lin(COUL.noir)}, cBleu = ${lin(COUL.bleu)}, cBlanc = ${lin(COUL.blanc)}, cRouge = ${lin(COUL.rouge)}, cDedans = ${lin('#1b1c1f')};
vec4 atl(vec2 uv, vec4 r) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  vec4 c = texture2D(tAtlas, r.xy + uv * r.zw); c.rgb = pow(c.rgb, vec3(2.2)); return c;
}
void poser(inout vec3 col, vec4 c) { col = mix(col, c.rgb, c.a); }
float mancheT(vec3 p, float s) { return dot(p - vec3(s * ${MANCHE.ax}, ${MANCHE.ay}, 0.0), vec3(s * ${MANCHE.cos}, -${MANCHE.sin}, 0.0)); }
float mancheD(vec3 p, float s) {
  vec3 A = vec3(s * ${MANCHE.ax}, ${MANCHE.ay}, 0.0), d = vec3(s * ${MANCHE.cos}, -${MANCHE.sin}, 0.0);
  float t = clamp(dot(p - A, d), 0.0, ${MANCHE.fin});
  return length(p - A - d * t) - mix(${MANCHE.r0}, ${MANCHE.r1}, t / ${MANCHE.fin});
}
float corpsD(vec3 p) {
  float W = 0.30 + 0.016 * (1.0 - smoothstep(0.0, 0.45, p.y));
  float D = 0.148 - 0.062 * smoothstep(0.6, 0.88, p.y);
  vec2 q = vec2(p.x / W, p.z / D); float k0 = length(q), k1 = length(vec2(p.x / (W * W), p.z / (D * D)));
  return k0 * (k0 - 1.0) / max(k1, 1e-5);
}
bool ouvert(vec3 p) {
  if (p.y < 0.0) return true;
  float s = p.x >= 0.0 ? 1.0 : -1.0;
  if (mancheT(p, s) > ${MANCHE.poignet} && abs(p.x) > 0.3) return true;
  vec2 e = vec2(p.x / ${COL.a}, (p.z - ${COL.z0}) / ${COL.b});
  if (p.y > 0.72 && dot(e, e) < 1.0) return true;
  if (p.z > 0.03 && p.y > ${COL.yV} && abs(p.x) < (p.y - ${COL.yV}) * ${COL.pente}) return true;
  return false;
}
float bandes(float x, float a, float b, float w) { return smoothstep(a - w, a + w, x) - smoothstep(b - w, b + w, x); }
vec3 tricolore(float h, float bas, float haut, float w) {        // h : position (haut = bleu)
  float e = (haut - bas) / 3.0;
  vec3 c = cRouge;
  c = mix(c, cBlanc, smoothstep(bas + e - w, bas + e + w, h));
  c = mix(c, cBleu, smoothstep(bas + 2.0 * e - w, bas + 2.0 * e + w, h));
  return c;
}
vec3 chandail(vec3 p, vec3 n) {
  vec3 col = cNoir;
  float s = p.x >= 0.0 ? 1.0 : -1.0;
  float dm = mancheD(p, s), dc = corpsD(p);
  bool manche = dm < dc - 0.004 && mancheT(p, s) > 0.12;
  float w = max(fwidth(p.y), 1e-4) * 0.75;
  // bande de poitrine, tout autour du corps
  if (!manche) {
    float m = bandes(p.y, ${BANDE.bas.toFixed(3)}, ${BANDE.haut.toFixed(3)}, w);
    col = mix(col, tricolore(p.y, ${BANDE.bas.toFixed(3)}, ${BANDE.haut.toFixed(3)}, w), m);
    // HABS devant, centré dans la bande
    if (p.z > 0.0) poser(col, atl(vec2(p.x / sHabs.x + 0.5, (p.y - ${((BANDE.bas + BANDE.haut) / 2).toFixed(4)}) / sHabs.y + 0.5), rHabs));
    if (p.z < 0.0) {
      // dos : nom, numéro, puis les anciens logos le long de la colonne
      poser(col, atl(vec2(-p.x / sNom.x + 0.5, (p.y - 0.775) / sNom.y + 0.5), rNom));
      poser(col, atl(vec2(-p.x / sNum.x + 0.5, (p.y - 0.632) / sNum.y + 0.5), rNum));
      vec2 u = vec2(-p.x / sV.x + 0.5, 0.0);
      poser(col, atl(vec2(u.x, (p.y - 0.290) / sV.y + 0.5), rV0));
      poser(col, atl(vec2(u.x, (p.y - 0.210) / sV.y + 0.5), rV1));
      poser(col, atl(vec2(u.x, (p.y - 0.130) / sV.y + 0.5), rV2));
      poser(col, atl(vec2(u.x, (p.y - 0.050) / sV.y + 0.5), rV3));
    }
  } else {
    // bande des manches
    float t = mancheT(p, s), wt = max(fwidth(t), 1e-4) * 0.75;
    float m = bandes(t, ${BANDE_MANCHE.de.toFixed(3)}, ${BANDE_MANCHE.a.toFixed(3)}, wt);
    col = mix(col, tricolore(-t, -${BANDE_MANCHE.a.toFixed(3)}, -${BANDE_MANCHE.de.toFixed(3)}, wt), m);
  }
  // CH sur les épaules
  vec3 d = vec3(s * ${MANCHE.cos}, -${MANCHE.sin}, 0.0), nOut = vec3(s * ${MANCHE.sin}, ${MANCHE.cos}, 0.0);
  vec3 C = vec3(s * ${MANCHE.ax}, ${MANCHE.ay}, 0.0) + d * 0.075 + nOut * 0.112;
  vec3 q = p - C, haut = -d, droite = vec3(0.0, 0.0, -s);
  if (dot(n, nOut) > 0.25 && abs(dot(q, nOut)) < 0.06)
    poser(col, atl(vec2(dot(q, droite) / sCH.x + 0.5, dot(q, haut) / sCH.y + 0.5), rCH));
  return col;
}
float maille(vec3 p) {                                           // tricot en maille du chandail, période de 3,5 mm
  vec3 k = p * 1795.0;
  float h = sin(k.x) * sin(k.y) + sin(k.y) * sin(k.z) + sin(k.z) * sin(k.x);
  float flou = length(fwidth(k));
  return h * (1.0 - smoothstep(0.6, 1.6, flou));
}
vec3 bosseNormale(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection) {
  vec3 vSigmaX = dFdx(surf_pos), vSigmaY = dFdy(surf_pos), vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN), R2 = cross(vN, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
`;

/* ---------- scène ---------- */
const cv = $('vue3d');
const rendu = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: false });
rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
rendu.outputEncoding = THREE.sRGBEncoding;
rendu.toneMapping = THREE.ACESFilmicToneMapping;
rendu.toneMappingExposure = 0.95;
rendu.shadowMap.enabled = true;
rendu.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(rendu);
scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
cam.position.set(0.9, 0.62, 2.55);
const ctl = new THREE.OrbitControls(cam, cv);
ctl.target.set(0, 0.42, 0);
ctl.enableDamping = true; ctl.dampingFactor = 0.08;
ctl.enablePan = false; ctl.minDistance = 0.7; ctl.maxDistance = 6;
ctl.minPolarAngle = 0.25; ctl.maxPolarAngle = Math.PI * 0.62;
ctl.autoRotate = !DOUX; ctl.autoRotateSpeed = 1.1;

const cle = new THREE.DirectionalLight(0xffffff, 1.6);
cle.position.set(1.4, 2.6, 2.0); cle.castShadow = true;
cle.shadow.mapSize.set(2048, 2048); cle.shadow.bias = -0.0004; cle.shadow.normalBias = 0.01;
Object.assign(cle.shadow.camera, { left: -1.1, right: 1.1, top: 1.2, bottom: -0.6, near: 0.5, far: 6 });
scene.add(cle);
const contre = new THREE.DirectionalLight(0xbfd4ff, 0.9); contre.position.set(-1.8, 1.4, -2.2); scene.add(contre);
scene.add(new THREE.HemisphereLight(0xffffff, 0x30343a, 0.35));
const sol = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.24 }));
sol.rotation.x = -Math.PI / 2; sol.position.y = -0.22; sol.receiveShadow = true; scene.add(sol);

const groupe = new THREE.Group(); scene.add(groupe);
const atlasCv = document.createElement('canvas'); atlasCv.width = atlasCv.height = AT;
const atlas = new THREE.CanvasTexture(atlasCv);
atlas.anisotropy = Math.min(8, rendu.capabilities.getMaxAnisotropy());

const tissu = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0, sheen: 0.6, sheenRoughness: 0.75, sheenColor: new THREE.Color(0x5a6068).convertSRGBToLinear(), envMapIntensity: 0.45, side: THREE.DoubleSide });
tissu.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, {
    tAtlas: { value: atlas }, rHabs: { value: rectUV('habs') }, rNom: { value: rectUV('nom') }, rNum: { value: rectUV('num') }, rCH: { value: rectUV('ch') },
    rV0: { value: rectUV('v0') }, rV1: { value: rectUV('v1') }, rV2: { value: rectUV('v2') }, rV3: { value: rectUV('v3') },
    sHabs: { value: tailleM('habs') }, sNom: { value: tailleM('nom') }, sNum: { value: tailleM('num') }, sCH: { value: tailleM('ch') }, sV: { value: tailleM('v0') },
  });
  sh.vertexShader = 'varying vec3 vPosO; varying vec3 vNorO;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPosO = position; vNorO = normal;');
  sh.fragmentShader = GLSL() + sh.fragmentShader
    .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (ouvert(vPosO)) discard;')
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = gl_FrontFacing ? chandail(vPosO, normalize(vNorO)) : cDedans;')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float hm = maille(vPosO) * 0.00045; normal = bosseNormale(-vViewPosition, normal, vec2(dFdx(hm), dFdy(hm)), faceDirection); }');
};
const bourrelet = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(COUL.noir).convertSRGBToLinear(), roughness: 0.9, sheen: 0.4, sheenRoughness: 0.8, sheenColor: new THREE.Color(0x3c4046).convertSRGBToLinear(), envMapIntensity: 0.4 });

/* ---------- vues ---------- */
const VUES = { face: [0, 0.55, 2.5], dos: [0, 0.55, -2.5], profil: [2.5, 0.55, 0.15] };
let anim = null;
function allerA(nomVue) {
  document.querySelectorAll('.vues button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vue === nomVue || (nomVue !== 'tourne' ? false : b.dataset.vue === 'tourne'))));
  if (nomVue === 'tourne') { ctl.autoRotate = true; anim = null; return; }
  ctl.autoRotate = false;
  const de = cam.position.clone(), a = new THREE.Vector3(...VUES[nomVue]).sub(ctl.target).multiplyScalar(recul).add(ctl.target), t0 = performance.now(), dur = DOUX ? 1 : 900;
  // trajet sur une sphère autour du chandail, pas en ligne droite à travers
  const sph0 = new THREE.Spherical().setFromVector3(de.clone().sub(ctl.target)), sph1 = new THREE.Spherical().setFromVector3(a.clone().sub(ctl.target));
  let dth = sph1.theta - sph0.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
  anim = now => {
    const k = Math.min(1, (now - t0) / dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const sp = new THREE.Spherical(sph0.radius + (sph1.radius - sph0.radius) * e, sph0.phi + (sph1.phi - sph0.phi) * e, sph0.theta + dth * e);
    cam.position.setFromSpherical(sp).add(ctl.target);
    if (k >= 1) anim = null;
  };
}
document.querySelectorAll('.vues button').forEach(b => b.addEventListener('click', () => allerA(b.dataset.vue)));
cv.addEventListener('pointerdown', () => { if (ctl.autoRotate) { ctl.autoRotate = false; document.querySelector('[data-vue="tourne"]').setAttribute('aria-pressed', 'false'); } anim = null; });

/* ---------- personnalisation ---------- */
const PREF = 'chandailHabs';
let perso = { nom: 'VEILLEUX', num: '96' };
try { perso = { ...perso, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; } catch (e) {}
$('nom').value = perso.nom; $('numero').value = perso.num;
let attente = 0;
function majLettrage() {
  perso.nom = $('nom').value.replace(/[^\p{L} .'-]/gu, '').toUpperCase().slice(0, 14);
  perso.num = $('numero').value.replace(/\D/g, '').slice(0, 2);
  try { localStorage.setItem(PREF, JSON.stringify(perso)); } catch (e) {}
  dessinerAtlas(atlasCv, perso.nom, perso.num); atlas.needsUpdate = true;
}
['nom', 'numero'].forEach(id => $(id).addEventListener('input', () => { clearTimeout(attente); attente = setTimeout(majLettrage, 120); }));

/* ---------- vignettes des anciens logos ---------- */
$('logos').innerHTML = ANCIENS.map((a, i) => `<figure><canvas width="192" height="192" data-i="${i}" aria-hidden="true"></canvas><figcaption><b>${a.an}</b>${a.nom}</figcaption></figure>`).join('');
function vignettes() {
  document.querySelectorAll('#logos canvas').forEach(c => { const g = c.getContext('2d'); g.clearRect(0, 0, 192, 192); ANCIENS[+c.dataset.i].f(g, 96, 76); });
}

/* ---------- taille et boucle ---------- */
let recul = 1;
function taille() {
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  rendu.setSize(w, h, false); cam.aspect = w / h;
  // écran en hauteur (téléphone) : on recule pour que les manches tiennent dans le cadre
  const r = Math.max(1, 1.45 / Math.max(cam.aspect, 0.4)) * (cam.aspect < 1 ? 0.92 : 1);
  if (Math.abs(r - recul) > 0.01) { cam.position.sub(ctl.target).multiplyScalar(r / recul).add(ctl.target); recul = r; }
  cam.updateProjectionMatrix();
}
new ResizeObserver(taille).observe(cv);
let visible = true;
new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(cv);
function boucle(now) {
  requestAnimationFrame(boucle);
  if (!visible || document.hidden) return;
  if (anim) anim(now);
  ctl.update();
  rendu.render(scene, cam);
}

/* ---------- construction ---------- */
async function construire() {
  try { await Promise.race([Promise.all(['400px Graduate', '400px UnifrakturMaguntia'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
  dessinerAtlas(atlasCv, perso.nom, perso.num); atlas.needsUpdate = true; vignettes();
  await new Promise(r => setTimeout(r, 30));            // laisse s'afficher « Couture du chandail… »
  const t0 = performance.now();
  const geo = mailler(matchMedia('(max-width: 760px)').matches ? 0.0075 : 0.006);
  const chandail = new THREE.Mesh(geo, tissu);
  chandail.castShadow = true; chandail.receiveShadow = true;
  groupe.add(chandail);
  for (const [pts, r] of bordures()) {
    const courbe = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    const m = new THREE.Mesh(new THREE.TubeGeometry(courbe, pts.length * 3, r, 10, true), bourrelet);
    m.castShadow = true; groupe.add(m);
  }
  window.__chandail = { ms: Math.round(performance.now() - t0), sommets: geo.attributes.position.count, triangles: geo.index.count / 3 };
  $('charge').classList.add('fini');
  document.documentElement.dataset.chandail = 'pret';
}
taille();
requestAnimationFrame(boucle);
construire();
})();
