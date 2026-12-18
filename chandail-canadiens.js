/* Chandail des Canadiens — concept alternatif en 3D (10 décembre 2026, demande de l'utilisateur ; réalisme et vrais
   logos le même jour). La forme vient de chandail-forme.js (champ de distance, surface nets, occlusion, bordures, laçage),
   calculée dans un Web Worker. Ici : la scène, l'atlas (lettrage, vrais logos du club dans chandail/), et le nuanceur
   qui peint la bande, les coutures, le sergé cousu en couches avec son point zigzag, les broderies, le filet et la maille. */
'use strict';
(function () {
const $ = id => document.getElementById(id);
const DOUX = matchMedia('(prefers-reduced-motion: reduce)').matches;
const F = window.CHANDAIL_FORME, { MANCHE, BANDE, BANDE_MANCHE, COL } = F;
const TEL = matchMedia('(max-width: 760px)').matches;

/* ---------- vrais logos (Wikimedia Commons, voir chandail/SOURCES.md) ---------- */
const LOGOS = {
  ch: 'chandail/ch.svg',
  lnh: 'chandail/lnh.svg',
  anciens: [
    { src: 'chandail/1909-1910.svg', an: '1909-1910', nom: 'Le C de la première saison' },
    { src: 'chandail/1910-1911.svg', an: '1910-1911', nom: 'C gothique dans la feuille d’érable' },
    { src: 'chandail/1912-1913.svg', an: '1912-1913', nom: 'Feuille d’érable « CAC »' },
    { src: 'chandail/1913-1917.svg', an: '1913-1917', nom: '« CA », Club athlétique' },
    { src: 'chandail/1917-1918.svg', an: '1917-1918', nom: 'Premier « CH »' },
    // le CH actuel : offert au devant seulement (jamais dans la rangée du dos, où il n'a jamais été)
    { src: 'chandail/ch.svg', an: 'actuel', court: 'Actuel', nom: 'Le CH actuel', devantSeul: true },
  ],
};
/* Anciens logos : parties qu'on peut recolorer (couleur d'origine dans le SVG, nom), côté de la zone au devant (m), et les
   deux parties dont le numéro prend les couleurs quand le logo est au devant (indice de partie, ou 'b' : contour brodé). */
const PARTIES = [
  { p: [['#263b82', 'C']], devant: 0.28, num: [0, 'b'] },
  { p: [['#14904d', 'Feuille'], ['#fcfdfb', 'C ou lettres']], devant: 0.27, num: [0, 'b'] },
  { p: [['#fff', 'Feuille'], ['#ca2037', 'Bordure'], ['#263b81', 'Lettres']], devant: 0.29, num: [0, 1] },
  { p: [['#ca202b', 'Lettres'], ['#253c84', 'Liséré']], devant: 0.34, num: [0, 'b'] },
  { p: [['#c8102e', 'C'], ['#fff', 'Blanc'], ['#003087', 'H et liséré']], devant: 0.36, num: [0, 'b'] },
  { p: [['#af1e2d', 'C'], ['#192168', 'H et liséré'], ['#fff', 'Blanc']], devant: 0.36, num: [0, 'b'] },
];
const charger = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i.naturalWidth ? i : null); i.onerror = () => ok(null); i.src = src; });

/* ---------- atlas : couleurs (tAtlas) et relief (tRelief : gris = hauteur, une couche de sergé = 85) ---------- */
const AT = 2048;
const ZONES = {   // [x, y, l, h] en pixels, et hauteur réelle en m
  habs: [0, 0, 2048, 512, 0.15],
  vert: [0, 0, 512, 512, 0.27],      // ancien logo au devant, à la place de HABS (même place de l'atlas ; côté réel : PARTIES[i].devant)
  nom: [0, 512, 2048, 256, 0.095],
  num: [0, 768, 1024, 768, 0.40],
  numM: [1024, 1280, 512, 256, 0.085],
  lnh: [0, 1920, 128, 128, 0.03],
  ch: [1024, 768, 512, 512, 0.10],
  tag: [1536, 768, 512, 256, 0.035],
  v0: [0, 1536, 512, 384, 0.07], v1: [512, 1536, 512, 384, 0.07], v2: [1024, 1536, 512, 384, 0.07], v3: [1536, 1536, 512, 384, 0.07], v4: [1536, 1024, 512, 384, 0.07],
};
const COUL = { noir: '#040505', bleu: '#192168', blanc: '#f2f2ee', rouge: '#af1e2d' };
const COUL_NUM = { bleu: COUL.bleu, blanc: COUL.blanc, rouge: COUL.rouge, noir: '#030304' };   // anciens choix de couleur du numéro, enregistrés par nom
const COULEURS_IDS = /^(corps|manches|epaules|cotes|basChandail|col|menton|poignets|ourlet|bande[HMB]|manche[HMB]|habs|nom|numFond|numBord|culottes|bas|gants|casque|patins|L[0-5]\.(\d|b))$/;
const ATHL = 'Graduate, "Arial Black", sans-serif';

function texte(g, txt, taille, cx, cy, sx) {
  g.font = `${taille}px ${ATHL}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  const m = g.measureText(txt), dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  g.save(); g.translate(cx, cy + dy); g.scale(sx, 1);
  return () => g.restore();
}
// une couche de sergé : dessinée en couleur dans l'atlas, et en gris ajouté dans le relief
function couche(g, r, dessin, couleur, haut = 85, ombre = 0, flou = 2) {
  if (ombre) { g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = ombre; g.shadowOffsetY = ombre * 0.35; dessin(g, 'rgba(0,0,0,0.35)'); g.restore(); }
  g.save(); dessin(g, couleur); g.restore();
  r.save(); r.globalCompositeOperation = 'lighter'; if (flou) r.filter = `blur(${flou}px)`; dessin(r, `rgb(${haut},${haut},${haut})`); r.restore();
}
// silhouette d'une image, d'une seule couleur
function silhouette(img, w, h, couleur) {
  const t = document.createElement('canvas'); t.width = Math.ceil(w); t.height = Math.ceil(h);
  const tg = t.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.drawImage(img, 0, 0, w, h);
  tg.globalCompositeOperation = 'source-in'; tg.fillStyle = couleur; tg.fillRect(0, 0, w, h);
  return t;
}
// logo brodé : l'image ajustée dans sa zone, et sa forme en gris dans le relief ; contour = bordure brodée blanche (px).
// satin (px) : largeur du point plat le long des bords de chaque couleur (canal vert du relief, voir bordsBroderie) ;
// avec un contour, la pièce projette une ombre douce sur le chandail.
function imageDans(g, r, img, x, y, l, h, haut, marge = 0.06, contour = 0, satin = 0, couleurContour = COUL.blanc) {
  const k = Math.min(l * (1 - 2 * marge) / img.naturalWidth, h * (1 - 2 * marge) / img.naturalHeight);
  const w = img.naturalWidth * k, hh = img.naturalHeight * k, px = x + (l - w) / 2, py = y + (h - hh) / 2;
  const forme = silhouette(img, w, hh, `rgb(${haut},${haut},${haut})`);
  if (contour && satin) {
    const o = Math.max(3, contour * 0.8);
    g.save(); g.beginPath(); g.rect(x, y, l, h); g.clip();
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = o * 1.6; g.shadowOffsetY = o * 0.5;
    const noir = silhouette(img, w, hh, 'rgba(0,0,0,0.6)');
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.drawImage(noir, px + Math.cos(a) * contour, py + Math.sin(a) * contour); }
    g.restore();
  }
  if (contour) {
    const blanc = silhouette(img, w, hh, couleurContour), gris = silhouette(img, w, hh, `rgb(${haut * 0.75},${haut * 0.75},${haut * 0.75})`);
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2, dx = Math.cos(a) * contour, dy = Math.sin(a) * contour;
      g.drawImage(blanc, px + dx, py + dy);
      r.save(); r.globalCompositeOperation = 'lighten'; r.drawImage(gris, px + dx, py + dy); r.restore();
    }
  }
  g.imageSmoothingQuality = 'high'; g.drawImage(img, px, py, w, hh);
  r.save(); r.globalCompositeOperation = 'lighten'; r.drawImage(forme, px, py); r.restore();
  if (satin) bordsBroderie(g, r, Math.round(x), Math.round(y), Math.round(l), Math.round(h), satin);
}
/* distance de chaque point brodé au bord le plus proche (bord de la pièce ou changement de couleur), en px, par chanfrein
   3-4 ; écrite dans le canal vert du relief : 255 au bord, 0 à « satin » px vers l'intérieur. Le nuanceur y coud le point
   plat (fils en travers du bord) et remplit le reste au point « tatami ». */
function bordsBroderie(g, r, x, y, W, H, D) {
  const ci = g.getImageData(x, y, W, H).data, ri = r.getImageData(x, y, W, H), rd = ri.data, N = W * H, d = new Float32Array(N);
  const dedans = k => rd[k * 4] > 20, ecart = (a, b) => Math.abs(ci[a] - ci[b]) + Math.abs(ci[a + 1] - ci[b + 1]) + Math.abs(ci[a + 2] - ci[b + 2]);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    if (!dedans(k)) { d[k] = 0; continue; }
    let bord = i === 0 || j === 0 || i === W - 1 || j === H - 1;
    if (!bord) for (const v of [k - 1, k + 1, k - W, k + W]) if (!dedans(v) || ecart(k * 4, v * 4) > 70) { bord = true; break; }
    d[k] = bord ? 0.5 : 1e6;
  }
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
    const k = j * W + i; if (d[k] === 0) continue;
    d[k] = Math.min(d[k], d[k - 1] + 3, d[k - W] + 3, d[k - W - 1] + 4, d[k - W + 1] + 4);
  }
  for (let j = H - 2; j > 0; j--) for (let i = W - 2; i > 0; i--) {
    const k = j * W + i; if (d[k] === 0) continue;
    d[k] = Math.min(d[k], d[k + 1] + 3, d[k + W] + 3, d[k + W + 1] + 4, d[k + W - 1] + 4);
  }
  for (let k = 0; k < N; k++) rd[k * 4 + 1] = dedans(k) ? Math.round(255 * Math.max(0, 1 - d[k] / 3 / D)) : 0;
  r.putImageData(ri, x, y);
}
/* e : { nom, num, devant (indice du logo au devant, ou null : HABS), imgs (les 5 anciens logos, recolorés), bords (couleur du
   contour brodé de chacun), coul: { habs, nom, numFond, numBord }, ch, lnh }. Rend la liste des logos de la rangée du dos. */
function dessinerAtlas(cv, rv, e) {
  const { nom, num, img = e, coul } = e, logoD = e.devant !== null && e.imgs[e.devant];
  const coulNum = { fond: coul.numFond, bord: coul.numBord };
  const g = cv.getContext('2d'), r = rv.getContext('2d');
  g.clearRect(0, 0, AT, AT); r.fillStyle = '#000'; r.fillRect(0, 0, AT, AT);
  // devant : un ancien logo brodé, ou HABS en grosses lettres de sergé (trait épaissi de 8 % de la taille), 14,2 cm de haut
  // dans la bande de 15, cousues au point zigzag, avec leur ombre sur la bande
  if (logoD) { const [x, y, l, h] = ZONES.vert; imageDans(g, r, logoD, x, y, l, h, 120, 0.03, 9, 9.5, e.bords[e.devant]); }
  else { const [x, y, l, h, m] = ZONES.habs, cap = 0.142 / m * h, EP = 0.08;
    for (const c of [g, r]) { c.save(); c.beginPath(); c.rect(x, y, l, h); c.clip(); }
    g.font = `400px ${ATHL}`; const me = g.measureText('HABS'), hc = (me.actualBoundingBoxAscent + me.actualBoundingBoxDescent) || 290;
    const taille = cap / (hc / 400 + EP);
    g.font = `${taille}px ${ATHL}`; const sx = Math.min(1, l * 0.9 / (g.measureText('HABS').width + taille * EP * 4));
    couche(g, r, (c, col) => { const fin = texte(c, 'HABS', taille, x + l / 2, y + h / 2, sx); c.lineJoin = 'round'; c.lineWidth = taille * EP; c.strokeStyle = col; c.strokeText('HABS', 0, 0); c.fillStyle = col; c.fillText('HABS', 0, 0); fin(); }, coul.habs, 120, 14, 2);
    g.restore(); r.restore(); }
  // nom : sergé blanc
  { const [x, y, l, h, m] = ZONES.nom, t = (nom || '').toUpperCase();   // 7 cm de corps (capitales d'environ 5 cm), au plus 46 cm de large
    if (t) { const taille = h * 0.74; g.font = `${taille}px ${ATHL}`; const sx = Math.min(1, Math.min(l * 0.96, 0.46 * h / m) / g.measureText(t).width);
      couche(g, r, (c, col) => { const fin = texte(c, t, taille, x + l / 2, y + h / 2, sx); c.fillStyle = col; c.fillText(t, 0, 0); fin(); }, coul.nom, 85, 8); } }
  // numéros : sergé sur une couche qui déborde (le contour), cousus au zigzag ; couleurs assorties au logo (dos, manches, casque)
  numero(g, r, ZONES.num, String(num ?? ''), -0.03, 0.345, coulNum);   // dos : 34,5 cm, le haut du trou du 6 sur le haut de la blanche ; chiffres rapprochés de 3 cm
  numero(g, r, ZONES.numM, String(num ?? ''), 0, 0, coulNum);               // manches
  // CH des épaules : écusson brodé
  { const [x, y, l] = ZONES.ch; if (img.ch) imageDans(g, r, img.ch, x, y, l, l, 120, 0.06, 0, 13); }
  // étiquette tissée du bas : petit CH et la taille, 54
  { const [x, y, l, h] = ZONES.tag, m = 14;
    couche(g, r, (c, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x + m, y + m, l - 2 * m, h - 2 * m, 16); c.fill(); }, '#1c1d21', 45);
    g.strokeStyle = '#cfcfca'; g.lineWidth = 5; g.setLineDash([12, 9]); g.beginPath(); g.roundRect(x + m + 14, y + m + 14, l - 2 * m - 28, h - 2 * m - 28, 10); g.stroke(); g.setLineDash([]);
    if (img.ch) imageDans(g, r, img.ch, x + 44, y + 44, h - 88, h - 88, 30, 0);
    g.fillStyle = COUL.blanc; g.font = `${h * 0.4}px ${ATHL}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('54', x + l * 0.7, y + h * 0.53); }
  // écusson de la LNH, au bas du V du col
  { const [x, y, l, h] = ZONES.lnh; if (img.lnh) imageDans(g, r, img.lnh, x, y, l, h, 110, 0.02, 0, 6); }
  // anciens logos : écussons brodés ; celui du devant n'est plus dans la rangée du dos
  const rangee = e.imgs.map((im, k) => im && !LOGOS.anciens[k].devantSeul && !(logoD && k === e.devant) ? k : -1).filter(k => k >= 0);
  rangee.forEach((k, n) => { const [x, y, l, h] = ZONES['v' + n]; imageDans(g, r, e.imgs[k], x, y, l, h, 120, 0.05, 7, 14, e.bords[k]); });
  return rangee;
}
// numéro du dos : 34,5 cm avec son contour ; placé pour que le haut du trou du 6 (vu, contour compris) tombe
// sur le haut de la blanche de la bande. Le trou du 6 de Graduate monte à 42,4 % du chiffre (mesuré au canevas).
const H_CHIFFRE = 0.345 * (1 - 0.085), TROU_6 = 0.424;
const yNumPour = blancHaut => blancHaut - TROU_6 * H_CHIFFRE + H_CHIFFRE / 2;   // bande d'origine : 0,474 (de 0,30 à 0,65)
function numero(g, r, Z, t, ecart, hautM, coul = { fond: '#030304', bord: COUL.rouge }) {
  const [x, y, l, h, m] = Z;
  if (!t) return;
  const px = h / m, haut = Math.min(hautM || m * 0.9, m * 0.9) * px, ep = haut * 0.085;
  g.font = `100px ${ATHL}`; const me = g.measureText(t), hc = (me.actualBoundingBoxAscent + me.actualBoundingBoxDescent) || 70;
  const taille = (haut - ep) / (hc / 100);
  g.font = `${taille}px ${ATHL}`;
  const ch = t.length === 2 && ecart ? [...t] : [t], larg = ch.map(c => g.measureText(c).width + ep);
  const vide = ch.length === 2 ? ecart * px : 0, sx = Math.min(1, (l * 0.96 - vide) / larg.reduce((a, b) => a + b, 0));
  const cx = x + l / 2, cy = y + h / 2;
  const pos = ch.length === 2 ? [cx - vide / 2 - larg[0] * sx / 2, cx + vide / 2 + larg[1] * sx / 2] : [cx];
  const lettre = e => (c, col) => ch.forEach((k, i) => { const fin = texte(c, k, taille, pos[i], cy, sx); c.lineJoin = 'round'; if (e) { c.lineWidth = e; c.strokeStyle = col; c.strokeText(k, 0, 0); } c.fillStyle = col; c.fillText(k, 0, 0); fin(); });
  couche(g, r, lettre(ep), coul.bord, 85, Math.round(ep * 0.5));
  couche(g, r, lettre(0), coul.fond);
}
const rectUV = k => { const [x, y, l, h] = ZONES[k]; return new THREE.Vector4(x / AT, 1 - (y + h) / AT, l / AT, h / AT); };
const tailleM = (k, haut) => { const [, , l, h, m] = ZONES[k]; const H = haut || m; return new THREE.Vector2(H * l / h, H); };

/* ---------- nuanceur ---------- */
const lin = h => { const c = new THREE.Color(h).convertSRGBToLinear(); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
const f4 = x => (+x).toFixed(4);
// sections du chandail : ligne de l'empiècement des épaules (y = yE − pE·|x|), demi-largeur des panneaux de côté, hauteur de la bande du bas
const SECT = { yE: 0.665, pE: 0.12, cote: 0.04, bas: 0.055 };
const GLSL = () => `
uniform sampler2D tAtlas, tRelief;
uniform vec4 rDevant, rNom, rNum, rNumM, rLnh, rCH, rTag, rV0, rV1, rV2, rV3, rV4;
uniform float yDevant, brodeDevant, kBande, bandeVisible, manchesVisible;
uniform vec2 sDevant, sNom, sNum, sNumM, sCH, sTag, sV, sLnh;
uniform float yLogos, pasLogos, yNum;
uniform float nV;
varying vec3 vPosO; varying vec3 vNorO; varying float vAO;
uniform vec3 cNoir, cBleu, cBlanc, cRouge, cDedans, cCulottes, cBas, cPatins, cCasque, cGants;   // couleurs au choix (zones de COULEURS)
uniform vec3 cManches, cEpaules, cCotes, cBasCh, cMenton, cMancheH, cMancheM, cMancheB, fSect;   // sections du chandail ; fSect : couture là où la couleur change
const vec3 cLacet = ${lin(COUL.blanc)};
const float PI = 3.14159265;
float gH = 0.0, gBrille = 0.0, gAA = 1e-4, gCouvre = 0.0;
float th(float x) { float e = exp(2.0 * clamp(x, -9.0, 9.0)); return (e - 1.0) / (e + 1.0); }
float basY(float z) { return -0.024 + 0.024 * th(z / 0.07); }
float mancheT(vec3 p, float s) { return dot(p - vec3(s * ${MANCHE.ax}, ${MANCHE.ay}, 0.0), vec3(s * ${MANCHE.cos}, -${MANCHE.sin}, 0.0)); }
float mancheD(vec3 p, float s) {
  vec3 A = vec3(s * ${MANCHE.ax}, ${MANCHE.ay}, 0.0), d = vec3(s * ${MANCHE.cos}, -${MANCHE.sin}, 0.0);
  float t = clamp(dot(p - A, d), 0.0, ${MANCHE.fin});
  return length(p - A - d * t) - mix(${MANCHE.r0}, ${MANCHE.r1}, t / ${MANCHE.fin});
}
float corpsD(vec3 p) {
  float W = 0.30 + 0.016 * (1.0 - smoothstep(0.0, 0.45, p.y));
  float D = 0.148 - 0.062 * smoothstep(0.6, 0.88, p.y) + 0.012 * exp(-pow((p.y - 0.56) / 0.13, 2.0));
  vec2 q = vec2(p.x / W, p.z / D); float k0 = length(q), k1 = length(vec2(p.x / (W * W), p.z / (D * D)));
  return k0 * (k0 - 1.0) / max(k1, 1e-5);
}
bool ouvert(vec3 p) {
  if (p.y < basY(p.z)) return true;
  float s = p.x >= 0.0 ? 1.0 : -1.0;
  if (mancheT(p, s) > ${MANCHE.poignet} && abs(p.x) > 0.3) return true;
  vec2 e = vec2(p.x / ${COL.a}, (p.z - ${f4(COL.z0)}) / ${COL.b});
  if (p.y > ${COL.yV} && p.z > 0.02 && abs(p.x) < (p.y - ${COL.yV}) * ${COL.pente} + ${COL.wV}) return true;
  return p.y > 0.72 && dot(e, e) < 1.0;
}
/* ----- pièces appliquées : couleur de l'atlas, relief des couches, point zigzag au bord de chaque couche ----- */
/* Les gradients de texture sont pris AVANT de sortir hors du rectangle de l'écusson : sur les GPU de téléphone, une lecture
   sautée par une partie des pixels voisins fausse le niveau de mipmap au bord, ce qui dessinait un fin carré autour du logo.
   (WebGL 2 : textureGrad ; WebGL 1, rare : lecture ordinaire.) */
vec2 gdx, gdy;
#if __VERSION__ >= 300
#define LIRE(t, c) textureGrad(t, c, gdx, gdy)
#else
#define LIRE(t, c) texture2D(t, c)
#endif
void decal(inout vec3 col, vec2 uv, vec4 r, vec2 tm, float brode) {
  vec2 a = r.xy + uv * r.zw; gdx = dFdx(a); gdy = dFdy(a);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return;
  vec4 c = LIRE(tAtlas, a); c.rgb = pow(c.rgb, vec3(2.2));
  float h = LIRE(tRelief, a).r;
  vec2 e = vec2(1.6 / ${AT}.0, 0.0);
  float gx = LIRE(tRelief, a + e.xy).r - LIRE(tRelief, a - e.xy).r;
  float gy = LIRE(tRelief, a + e.yx).r - LIRE(tRelief, a - e.yx).r;
  float bord = clamp(length(vec2(gx, gy)) * 2.8, 0.0, 1.0);
  vec2 m = uv * tm;                                             // position en mètres dans la pièce
  col = mix(col, c.rgb, c.a);
  if (brode > 1.5) {                                            // autocollant de vinyle (casque) : à plat, lustré
    gH += h * 0.00025; gBrille = max(gBrille, c.a * 0.7);
  } else if (brode > 0.5) {
    /* broderie (d'après des écussons brodés) : point plat serré le long des bords de chaque couleur, fils en travers
       du bord, gonflé et brillant ; remplissage au point « tatami » (rangs de points de 3 mm décalés) ; la broderie
       cache le tricot et les coutures du chandail ; l'ombre portée vient de l'atlas (hors de la forme) */
    float dedans = smoothstep(0.03, 0.09, h);
    vec4 rl = LIRE(tRelief, a);
    vec2 gd = vec2(LIRE(tRelief, a + e.xy * 1.5).g - LIRE(tRelief, a - e.xy * 1.5).g, LIRE(tRelief, a + e.yx * 1.5).g - LIRE(tRelief, a - e.yx * 1.5).g);
    float gl2 = length(gd);
    vec2 tgS = gl2 > 1e-4 ? vec2(-gd.y, gd.x) / gl2 : vec2(1.0, 0.0);
    float satinZ = smoothstep(0.03, 0.18, rl.g) * dedans;
    float ps = dot(m, tgS) / 0.00055, fS = 1.0 - smoothstep(0.45, 1.1, fwidth(ps));
    float qS = abs(fract(ps) - 0.5) * 2.0, filS = sqrt(max(0.0, 1.0 - qS * qS));
    vec2 dr = vec2(0.819, 0.574), pr = vec2(-0.574, 0.819);
    float rang = dot(m, pr) / 0.00058, le = dot(m, dr) / 0.0032 + floor(rang) * 0.37, fT = 1.0 - smoothstep(0.45, 1.1, fwidth(rang));
    float qT = abs(fract(rang) - 0.5) * 2.0, filT = sqrt(max(0.0, 1.0 - qT * qT)) * (1.0 - 0.55 * smoothstep(0.86, 1.0, abs(fract(le) - 0.5) * 2.0));
    float fil = mix(mix(0.72, filT, fT), mix(0.72, filS, fS), satinZ);
    col = mix(col, col * (0.42 + 0.62 * fil) * mix(0.92, 1.08, satinZ), dedans);
    col = mix(col, col * 0.55, dedans * smoothstep(0.85, 1.0, rl.g));              // creux du bord, entre deux couleurs
    gH = mix(gH, 0.0, dedans);
    gH += dedans * (0.0008 + 0.00045 * sqrt(satinZ) + 0.00014 * fil);
    gBrille = max(gBrille, dedans * mix(0.3, 0.85, satinZ));
    gCouvre = max(gCouvre, dedans);
    col = mix(col, col * 0.72, bord * 0.5);                     // bourdon du contour
  } else {                                                      // sergé : couches de 1 mm, bord arrondi, cousues au point zigzag
    float cache = smoothstep(0.02, 0.06, h); gH = mix(gH, 0.0, cache); gCouvre = max(gCouvre, cache);
    gH += h * 0.003;
    vec2 gr = vec2(gx, gy); float gl = length(gr) + 1e-5;
    vec2 tg = vec2(-gr.y, gr.x) / gl, nr = gr / gl;              // le long du bord, et en travers
    float zone = smoothstep(0.05, 0.14, gl);                     // étroite bande au bord, où passe le zigzag
    float fil = 0.5 + 0.5 * sin(2.0 * PI * (dot(m, tg) + 0.55 * abs(fract(dot(m, nr) / 0.0026) - 0.5) * 0.0026) / 0.00085);
    float lum = dot(col, vec3(0.3, 0.59, 0.11));
    vec3 cFil = lum > 0.3 ? col * 0.9 : max(col.r, max(col.g, col.b)) > 0.05 ? col * 0.7 : vec3(0.013, 0.0135, 0.015);
    col = mix(col, cFil * (0.75 + 0.4 * fil), zone * 0.9);
    gH += zone * (0.00022 + 0.00018 * fil);
    gBrille = max(gBrille, zone * 0.55);
  }
}
/* ----- coutures : un creux, et des points de fil (double aiguille : deux lignes à 3 mm de part et d'autre) ----- */
void couture(inout vec3 col, float d, float along, float deux) {
  gH -= 0.0006 * exp(-d * d / 3.2e-6);
  float pts = step(0.3, fract(along / 0.0036));
  float l1 = 1.0 - smoothstep(0.00028, 0.00028 + gAA, abs(d - 0.003));
  float l2 = deux > 0.5 ? 1.0 - smoothstep(0.00028, 0.00028 + gAA, abs(d + 0.003)) : 0.0;
  float l = max(l1, l2) * pts;
  float lum = dot(col, vec3(0.3, 0.59, 0.11));
  col = mix(col, lum > 0.3 ? col * 0.8 : col * 2.2 + 0.015, l * 0.8);
  gH += l * 0.00012;
}
float bandes(float x, float a, float b, float w) { return smoothstep(a - w, a + w, x) - smoothstep(b - w, b + w, x); }
vec3 tricoloreC(float h, float bas, float haut, float w, float k, vec3 cb, vec3 cm, vec3 ch) {   // k : part de la ligne du bas et de celle du haut
  float e = (haut - bas) * k;
  vec3 c = mix(cb, cm, smoothstep(bas + e - w, bas + e + w, h));
  return mix(c, ch, smoothstep(haut - e - w, haut - e + w, h));
}
vec3 tricoloreK(float h, float bas, float haut, float w, float k) { return tricoloreC(h, bas, haut, w, k, cRouge, cBlanc, cBleu); }
vec3 tricolore(float h, float bas, float haut, float w) { return tricoloreK(h, bas, haut, w, 1.0 / 3.0); }
vec3 chandail(vec3 p, vec3 n) {
  gAA = max(length(fwidth(p)), 2e-5);
  vec3 col = cNoir;
  float s = p.x >= 0.0 ? 1.0 : -1.0;
  float dm = mancheD(p, s), dc = corpsD(p), t = mancheT(p, s);
  bool manche = dm < dc - 0.004 && t > 0.12;
  float w = max(fwidth(p.y), 1e-4) * 0.75, autour = atan(p.z, p.x) * 0.27;
  vec3 A = vec3(s * ${MANCHE.ax}, ${MANCHE.ay}, 0.0), d = vec3(s * ${MANCHE.cos}, -${MANCHE.sin}, 0.0), nOut = vec3(s * ${MANCHE.sin}, ${MANCHE.cos}, 0.0);
  vec3 q = p - A - d * t;                                        // position autour de l'axe de la manche
  if (!manche) {
    // sections au choix : épaules (empiècement), côtés (panneaux sous les bras), bas du chandail ; couture là où la couleur change
    float yE = ${f4(SECT.yE)} - ${f4(SECT.pE)} * abs(p.x), yB = basY(p.z) + ${f4(SECT.bas)}, wz = max(fwidth(p.z), 1e-4) * 0.75;
    col = mix(col, cEpaules, smoothstep(yE - w, yE + w, p.y));
    col = mix(col, cCotes, (1.0 - smoothstep(${f4(SECT.cote)} - wz, ${f4(SECT.cote)} + wz, abs(p.z))) * step(0.2, abs(p.x)) * (1.0 - smoothstep(0.58 - w, 0.58 + w, p.y)));
    col = mix(col, cBasCh, 1.0 - smoothstep(yB - w, yB + w, p.y));
    if (fSect.x > 0.5) couture(col, p.y - yE, autour, 0.0);
    if (fSect.y > 0.5 && abs(p.x) > 0.2 && p.y < 0.58) couture(col, abs(p.z) - ${f4(SECT.cote)}, p.y, 0.0);
    if (fSect.z > 0.5) couture(col, p.y - yB, autour, 0.0);
    // bande de poitrine : trois panneaux cousus
    if (bandeVisible > 0.5) {                                     // bascule « Sans bande » : corps tout noir
    col = mix(col, tricoloreK(p.y, ${f4(BANDE.bas)}, ${f4(BANDE.haut)}, w, kBande), bandes(p.y, ${f4(BANDE.bas)}, ${f4(BANDE.haut)}, w));
    float e = ${f4(BANDE.haut - BANDE.bas)} * kBande;
    couture(col, p.y - ${f4(BANDE.bas)}, autour, 0.0); couture(col, p.y - ${f4(BANDE.bas)} - e, autour, 0.0);
    couture(col, p.y - ${f4(BANDE.haut)} + e, autour, 0.0); couture(col, p.y - ${f4(BANDE.haut)}, autour, 0.0);
    }
    // bas arrondi : ourlet à double aiguille, 2,2 cm du bord
    couture(col, p.y - basY(p.z) - 0.022, autour, 1.0);
    // coutures de côté et d'épaule
    if (abs(p.x) > 0.2 && p.y < 0.58) couture(col, p.z, p.y, 0.0);
    if (p.y > 0.7 && abs(p.x) > 0.1 && abs(p.x) < 0.3) couture(col, p.z + 0.004, p.x, 0.0);
    // filet aéré sous les bras
    float ax = abs(p.x) - 0.285, ay = p.y - 0.52, filet = smoothstep(0.0032, 0.0016, ax * ax + ay * ay) * smoothstep(0.1, 0.07, abs(p.z));
    if (filet > 0.0) {
      vec2 g = vec2(p.z, p.y) / 0.0042; g.x += 0.5 * mod(floor(g.y), 2.0);
      float trou = smoothstep(0.34, 0.24, length(fract(g) - 0.5)) * filet;
      col = mix(col, col * 0.2, trou); gH -= trou * 0.0005;
    }
    if (p.z > 0.02 && p.y > ${COL.yV - COL.menton - 0.01} && p.y < ${COL.yV + 0.01}) {
      float yb = ${f4(COL.yV - COL.menton)}, demi = ${COL.wV} * clamp((p.y - yb) / 0.016, 0.0, 1.0);
      float dm2 = max(abs(p.x) - demi, max(yb - p.y, p.y - ${COL.yV}));
      if (dm2 < 0.0) { col = cMenton * 0.92; gH += 0.0007 * smoothstep(0.0, -0.0015, dm2); }
      couture(col, dm2 + 0.0026, p.x + p.y, 0.0);
      decal(col, vec2(p.x / sLnh.x + 0.5, (p.y - ${f4(COL.yV - 0.0165)}) / sLnh.y + 0.5), rLnh, sLnh, 1.0);
    }
    if (p.z > 0.0) {
      decal(col, vec2(p.x / sDevant.x + 0.5, (p.y - yDevant) / sDevant.y + 0.5), rDevant, sDevant, brodeDevant);   // HABS ou logo vert
      decal(col, vec2((p.x - 0.19) / sTag.x + 0.5, (p.y - 0.062) / sTag.y + 0.5), rTag, sTag, 0.0);
    } else {
      decal(col, vec2(-p.x / sNom.x + 0.5, (p.y - 0.758) / sNom.y + 0.5), rNom, sNom, 0.0);
      decal(col, vec2(-p.x / sNum.x + 0.5, (p.y - yNum) / sNum.y + 0.5), rNum, sNum, 0.0);
      // anciens logos en rangée sous le numéro, du plus vieux (à gauche, vu de dos) au plus récent
      float v = (p.y - yLogos) / sV.y + 0.5, x0 = -p.x + (nV - 1.0) / 2.0 * pasLogos;
      decal(col, vec2(x0 / sV.x + 0.5, v), rV0, sV, 1.0);
      if (nV > 1.5) decal(col, vec2((x0 - pasLogos) / sV.x + 0.5, v), rV1, sV, 1.0);
      if (nV > 2.5) decal(col, vec2((x0 - 2.0 * pasLogos) / sV.x + 0.5, v), rV2, sV, 1.0);
      if (nV > 3.5) decal(col, vec2((x0 - 3.0 * pasLogos) / sV.x + 0.5, v), rV3, sV, 1.0);
      if (nV > 4.5) decal(col, vec2((x0 - 4.0 * pasLogos) / sV.x + 0.5, v), rV4, sV, 1.0);
    }
  } else {
    float wt = max(fwidth(t), 1e-4) * 0.75, ang = atan(q.z, dot(q, nOut)) * 0.09;
    col = cManches;
    if (bandeVisible * manchesVisible > 0.5) {                    // sans bande, ou manches sans bande : manches toutes noires
    col = mix(col, tricoloreC(-t, -${f4(BANDE_MANCHE.a)}, -${f4(BANDE_MANCHE.de)}, wt, kBande, cMancheB, cMancheM, cMancheH), bandes(t, ${f4(BANDE_MANCHE.de)}, ${f4(BANDE_MANCHE.a)}, wt));
    float e = ${f4(BANDE_MANCHE.a - BANDE_MANCHE.de)} * kBande;
    couture(col, t - ${f4(BANDE_MANCHE.de)}, ang, 0.0); couture(col, t - ${f4(BANDE_MANCHE.de)} - e, ang, 0.0);
    couture(col, t - ${f4(BANDE_MANCHE.a)} + e, ang, 0.0); couture(col, t - ${f4(BANDE_MANCHE.a)}, ang, 0.0);
    }
    if (dot(q, nOut) < 0.0) couture(col, q.z, t, 0.0);                          // couture sous la manche
  }
  // emmanchure, là où la manche rejoint le corps
  if (t > 0.02 && t < 0.3) couture(col, (dm - dc) * 0.5, p.y * 0.7 + p.z, 0.0);
  // CH brodé sur l'épaule, numéro en sergé sur le haut de la manche
  vec3 haut = -d, droite = vec3(0.0, 0.0, -s);
  if (dot(n, nOut) > 0.2) {
    vec3 q1 = p - (A + d * 0.075 + nOut * 0.112);
    if (abs(dot(q1, nOut)) < 0.06) decal(col, vec2(dot(q1, droite) / sCH.x + 0.5, dot(q1, haut) / sCH.y + 0.5), rCH, sCH, 1.0);
    vec3 q2 = p - (A + d * 0.27 + nOut * 0.1);
    if (abs(dot(q2, nOut)) < 0.06) decal(col, vec2(dot(q2, droite) / sNumM.x + 0.5, dot(q2, haut) / sNumM.y + 0.5), rNumM, sNumM, 0.0);
  }
  return col;
}
float maille(vec3 p) {                                           // tricot du chandail (période 3,5 mm), estompé au loin
  vec3 k = p * 1795.0;
  float h = sin(k.x) * sin(k.y) + sin(k.y) * sin(k.z) + sin(k.z) * sin(k.x);
  return h * (1.0 - smoothstep(0.6, 1.6, length(fwidth(k))));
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
const rendu = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
rendu.outputEncoding = THREE.sRGBEncoding;
rendu.toneMapping = THREE.ACESFilmicToneMapping;
rendu.toneMappingExposure = 1.0;
rendu.shadowMap.enabled = true;
rendu.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(rendu);
scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
cam.position.set(0.9, 0.62, 2.55);
const ctl = new THREE.OrbitControls(cam, cv);
ctl.target.set(0, 0.41, 0);
ctl.enableDamping = true; ctl.dampingFactor = 0.08;
ctl.enablePan = false; ctl.minDistance = 0.35; ctl.maxDistance = 12;
ctl.minPolarAngle = 0.25; ctl.maxPolarAngle = Math.PI * 0.62;
ctl.autoRotate = !DOUX; ctl.autoRotateSpeed = 1.4;

// éclairage de studio : grande lumière chaude en haut à droite, contre-jour froid, débouchage à gauche
const cle = new THREE.DirectionalLight(0xfff4e8, 1.7);
cle.position.set(1.5, 2.7, 2.1); cle.castShadow = true;
cle.shadow.mapSize.set(TEL ? 2048 : 3072, TEL ? 2048 : 3072); cle.shadow.bias = -0.0004; cle.shadow.normalBias = 0.012;
Object.assign(cle.shadow.camera, { left: -1.45, right: 1.45, top: 1.55, bottom: -1.25, near: 0.5, far: 7 });
scene.add(cle);
const contre = new THREE.DirectionalLight(0xc4d6ff, 1.1); contre.position.set(-1.9, 1.5, -2.3); scene.add(contre);
const lateral = new THREE.DirectionalLight(0xffffff, 0.35); lateral.position.set(-2.4, 0.6, 1.2); scene.add(lateral);
scene.add(new THREE.HemisphereLight(0xffffff, 0x2c3036, 0.3));
const sol = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.24 }));
sol.rotation.x = -Math.PI / 2; sol.position.y = -0.24; sol.receiveShadow = true; scene.add(sol);

const groupe = new THREE.Group(); scene.add(groupe);
const tenue = new THREE.Group(); groupe.add(tenue);
const atlasCv = document.createElement('canvas'), reliefCv = document.createElement('canvas');
atlasCv.width = atlasCv.height = reliefCv.width = reliefCv.height = AT;
const atlas = new THREE.CanvasTexture(atlasCv), relief = new THREE.CanvasTexture(reliefCv);
atlas.anisotropy = relief.anisotropy = Math.min(8, rendu.capabilities.getMaxAnisotropy());
const coulU = h => new THREE.Color(h).convertSRGBToLinear();
const U = {
  cNoir: { value: coulU(COUL.noir) }, cBleu: { value: coulU(COUL.bleu) }, cBlanc: { value: coulU(COUL.blanc) }, cRouge: { value: coulU(COUL.rouge) }, cDedans: { value: coulU('#0a0b0c') }, fSect: { value: new THREE.Vector3() },
  cCol: { value: coulU(COUL.noir) }, cPoignets: { value: coulU(COUL.noir) }, cOurlet: { value: coulU(COUL.noir) }, cManches: { value: coulU(COUL.noir) }, cEpaules: { value: coulU(COUL.noir) }, cCotes: { value: coulU(COUL.noir) }, cBasCh: { value: coulU(COUL.noir) }, cMenton: { value: coulU(COUL.noir) }, cMancheH: { value: coulU(COUL.bleu) }, cMancheM: { value: coulU(COUL.blanc) }, cMancheB: { value: coulU(COUL.rouge) },
  cCulottes: { value: coulU(COUL.noir) }, cBas: { value: coulU(COUL.noir) }, cPatins: { value: coulU('#0b0c0e') }, cCasque: { value: coulU('#060708') }, cGants: { value: coulU('#0a0b0d') },
  tAtlas: { value: atlas }, tRelief: { value: relief }, nV: { value: 0 },
  rDevant: { value: rectUV('habs') }, yDevant: { value: (BANDE.bas + BANDE.haut) / 2 }, brodeDevant: { value: 0 }, kBande: { value: 1 / 3 }, bandeVisible: { value: 1 }, manchesVisible: { value: 1 }, rNom: { value: rectUV('nom') }, rNum: { value: rectUV('num') }, rNumM: { value: rectUV('numM') }, rLnh: { value: rectUV('lnh') }, rCH: { value: rectUV('ch') }, rTag: { value: rectUV('tag') },
  rV0: { value: rectUV('v0') }, rV1: { value: rectUV('v1') }, rV2: { value: rectUV('v2') }, rV3: { value: rectUV('v3') }, rV4: { value: rectUV('v4') },
  sDevant: { value: tailleM('habs') }, sNom: { value: tailleM('nom') }, sNum: { value: tailleM('num') }, sNumM: { value: tailleM('numM') }, sLnh: { value: tailleM('lnh', 0.03) }, yLogos: { value: 0.196 }, yNum: { value: yNumPour(BANDE.haut - (BANDE.haut - BANDE.bas) / 3) }, pasLogos: { value: 0.097 },
  sCH: { value: tailleM('ch') }, sTag: { value: tailleM('tag') }, sV: { value: tailleM('v0') },
  sCHp: { value: tailleM('ch', 0.072) }, sNumC: { value: tailleM('num', 0.046) }, sLnhC: { value: tailleM('lnh', 0.026) },
};

const tissu = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0, sheen: 0.24, sheenRoughness: 0.55, sheenColor: new THREE.Color(0x32363c).convertSRGBToLinear(), specularIntensity: 0.6, envMapIntensity: 0.25, side: THREE.DoubleSide });
tissu.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, U);
  sh.vertexShader = 'attribute float ao; varying vec3 vPosO; varying vec3 vNorO; varying float vAO;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPosO = position; vNorO = normal; vAO = ao;');
  sh.fragmentShader = GLSL() + sh.fragmentShader
    .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (ouvert(vPosO)) discard;')
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = gl_FrontFacing ? chandail(vPosO, normalize(vNorO)) : cDedans;')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.42, gBrille);')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float hm = maille(vPosO) * 0.00042 * (1.0 - gCouvre) + gH; normal = bosseNormale(-vViewPosition, normal, vec2(dFdx(hm), dFdy(hm)), faceDirection); }')
    .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float o = gl_FrontFacing ? vAO : vAO * 0.6; reflectedLight.indirectDiffuse *= o; reflectedLight.indirectSpecular *= o; reflectedLight.directDiffuse *= mix(1.0, o, 0.55); reflectedLight.directSpecular *= o; }');
};
/* ---------- uniforme complet : nuanceurs des pièces (même thème : noir, bandes bleu-blanc-rouge) ---------- */
const { CULOTTES, BAS, PATIN, CASQUE, GANT } = F;
const GLSL_COMMUN = `
uniform vec2 sCHp, sNumC, sLnhC;
float gRugo = -1.0, gClear = 1.0;
float ellipsoideD(vec3 q, vec3 r) { float k0 = length(q / r), k1 = length(q / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-6); }
float sergeFin(vec3 p) { float f = (p.x * 0.7 + p.y + p.z * 0.7) * 5200.0; return sin(f) * (1.0 - smoothstep(0.4, 1.4, length(fwidth(p)) * 5200.0 / 6.2832)); }
`;
const GLSL_PIECE = {
  culottes: `
vec3 piece(vec3 p, vec3 n) {
  gAA = max(length(fwidth(p)), 2e-5);
  vec3 col = cCulottes;
  float ax = abs(p.x), ang = atan(p.z, ax - ${CULOTTES.cx}), arc = ang * 0.115, wa = max(fwidth(arc), 1e-4) * 0.75;
  // bande tricolore verticale sur le côté de chaque jambe : bleu devant, blanc, rouge derrière
  col = mix(col, tricolore(arc, -0.024, 0.024, wa), bandes(arc, -0.024, 0.024, wa));
  for (int i = 0; i < 4; i++) couture(col, arc - (-0.024 + float(i) * 0.016), p.y, 0.0);
  couture(col, p.y - ${f4(CULOTTES.bas + 0.014)}, arc, 1.0);                       // ourlet du bas, double piqûre
  if (p.y < 0.03) couture(col, (PI - abs(ang)) * 0.115, p.y, 0.0);                // entrejambe
  if (p.z > 0.05 && p.y > 0.0) couture(col, p.x, p.y, 0.0);                      // braguette
  if (p.z > 0.03) { vec2 e = vec2((ax - 0.11) / 0.065, (p.y + 0.095) / 0.095); couture(col, (length(e) - 1.0) * 0.065, atan(e.y, e.x) * 0.065, 0.0); }
  if (p.z > 0.0 && p.x > 0.0) decal(col, vec2((p.x - ${CULOTTES.cx}) / sCHp.x + 0.5, (p.y + 0.105) / sCHp.y + 0.5), rCH, sCHp, 1.0);
  return col;
}
float relief(vec3 p) { return 0.0; }`,
  bas: `
vec3 piece(vec3 p, vec3 n) {
  gAA = max(length(fwidth(p)), 2e-5);
  vec3 col = cBas;
  float w = max(fwidth(p.y), 1e-4) * 0.75, cx = 0.100 + 0.008 * smoothstep(-0.55, -0.10, p.y), ax = abs(p.x) - cx;
  if (bandeVisible > 0.5) {                                                         // sans bande : bas tout noirs
    col = mix(col, tricolore(p.y, ${f4(BAS.bande[0])}, ${f4(BAS.bande[1])}, w), bandes(p.y, ${f4(BAS.bande[0])}, ${f4(BAS.bande[1])}, w));
    float e = ${f4((BAS.bande[1] - BAS.bande[0]) / 3)};
    for (int i = 0; i < 4; i++) couture(col, p.y - (${f4(BAS.bande[0])} + float(i) * e), atan(p.z, ax) * 0.07, 0.0);
  }
  if (p.z < 0.0) couture(col, ax, p.y, 0.0);                                       // couture derrière le mollet
  return col;
}
float relief(vec3 p) { float cx = 0.100 + 0.008 * smoothstep(-0.55, -0.10, p.y), a = atan(p.z, abs(p.x) - cx) * 80.0;
  return maille(p) * 0.00035 + sin(a) * 0.0002 * (1.0 - smoothstep(0.4, 1.2, fwidth(a) / 6.2832)); }`,
  patins: `
vec3 piece(vec3 p, vec3 n) {
  gAA = max(length(fwidth(p)), 2e-5);
  vec3 col = cPatins;
  float ax = abs(p.x) - ${PATIN.x}, ys = ${f4(PATIN.semelle)};
  if (p.y < ys + 0.007) { col = ${lin('#161719')}; gRugo = 0.55; gClear = 0.0; }        // tranche de la semelle
  couture(col, p.y - (ys + 0.016), p.z * 0.8 + ax, 0.0);
  if (p.z < -0.04) couture(col, ax, p.y, 0.0);                                     // couture du talon
  // laçage : œillets de métal, lacets blancs croisés sur la languette
  vec2 a0 = vec2(0.13, ys + 0.058), a1 = vec2(0.03, ys + 0.152), dz = normalize(a1 - a0);
  float t = dot(vec2(p.z, p.y) - a0, dz), L = length(a1 - a0), hw = 0.021;
  if (t > 0.0 && t < L && abs(ax) < hw + 0.007 && (n.y > 0.25 || n.z > 0.45)) {
    float f = fract(t / 0.0185), oe = length(vec2((abs(ax) - hw) / 0.0034, (f - 0.5) * 0.0185 / 0.0034));
    if (oe < 1.0) { col = ${lin('#9a9da3')}; gRugo = 0.25; gH += 0.0006 * (1.0 - oe * oe); }
    else if (abs(ax) < hw) {
      float u = ax / hw, l = min(abs(f - (u + 1.0) * 0.5), abs(f - (1.0 - u) * 0.5));
      float lacet = 1.0 - smoothstep(0.11, 0.15, l);
      col = mix(col, cLacet * 0.8, lacet); gH += lacet * 0.0014; if (lacet > 0.5) { gRugo = 0.85; gClear = 0.0; }
    }
  }
  // haut de la tige : col rembourré
  if (p.y > ys + 0.135 && p.z < 0.0) { float hz = p.y - (ys + 0.15 + 0.03 * smoothstep(-0.03, -0.1, p.z)); if (hz > -0.012) { col = ${lin('#141518')}; gRugo = 0.9; gClear = 0.0; } }
  return col;
}
float relief(vec3 p) { return 0.0; }`,
  casque: `
vec3 piece(vec3 p, vec3 n) {
  gAA = max(length(fwidth(p)), 2e-5);
  vec3 q = p - vec3(${CASQUE.c.join(', ')}), R = vec3(${CASQUE.r.join(', ')});
  float dO = abs(ellipsoideD(q, R)), dI = abs(ellipsoideD(q, R - ${CASQUE.ep})), bord = p.y - (0.99 + 0.093 * smoothstep(0.02, 0.095, p.z));
  if (dI < dO && bord > 0.0035) { gRugo = 0.95; gClear = 0.0; return ${lin('#1b1c1f')}; }   // mousse intérieure
  if (bord < 0.0035) { gRugo = 0.7; gClear = 0.0; return ${lin('#0a0a0b')}; }               // bord de caoutchouc
  vec3 col = cCasque;
  // évents du dessus et de l'arrière
  float ev = 1.0;
  for (int i = 0; i < 4; i++) { float xk = float(i) < 1.5 ? (float(i) < 0.5 ? -0.062 : -0.022) : (float(i) < 2.5 ? 0.022 : 0.062);
    ev = min(ev, length(max(abs(vec2(p.x - xk, p.z - 0.005)) - vec2(0.0, abs(xk) > 0.04 ? 0.016 : 0.026), 0.0)) - 0.0045); }
  if (p.y > 1.11) { if (ev < 0.0) { col *= 0.1; gH -= 0.0012; gClear = 0.0; } gH -= 0.0004 * exp(-ev * ev / 2e-6); }
  // numéro sur les côtés et derrière, écusson de la LNH derrière : autocollants
  if (abs(n.x) > 0.45 && abs(p.x) > 0.06) {
    float s = sign(p.x), uu = s > 0.0 ? -(p.z + 0.048) : (p.z + 0.048);
    decal(col, vec2(uu / sNumC.x + 0.5, (p.y - 1.072) / sNumC.y + 0.5), rNum, sNumC, 2.0);
  }
  if (n.z < -0.4 && p.z < -0.07) {
    decal(col, vec2(-p.x / sNumC.x + 0.5, (p.y - 1.082) / sNumC.y + 0.5), rNum, sNumC, 2.0);
    decal(col, vec2(-p.x / sLnhC.x + 0.5, (p.y - 1.034) / sLnhC.y + 0.5), rLnh, sLnhC, 2.0);
  }
  return col;
}
float relief(vec3 p) { return 0.0; }`,
  gants: `
vec3 piece(vec3 p, vec3 n) {
  gAA = max(length(fwidth(p)), 2e-5);
  vec3 A = vec3(${MANCHE.ax}, ${MANCHE.ay}, 0.0), d = vec3(${MANCHE.cos}, -${MANCHE.sin}, 0.0), o = vec3(${MANCHE.sin}, ${MANCHE.cos}, 0.0);
  float u = dot(p - A, d), w = dot(p - A, o), v = p.z, nw = dot(n, o), wu = max(fwidth(u), 1e-4) * 0.75;
  vec3 col = cGants;
  if (u < ${GANT.poignet}) { if (bandeVisible > 0.5) {                             // manchette : bande tricolore, bleu vers l'épaule (sauf sans bande)
    col = mix(col, tricolore(-u, -0.80, -0.745, wu), bandes(u, 0.745, 0.80, wu));
    for (int i = 0; i < 4; i++) couture(col, u - (0.745 + float(i) * 0.018333), atan(v, w) * 0.06, 0.0);
  } } else {
    if (nw < -0.3 && u > 0.84) { col = ${lin('#3a3b3f')}; gRugo = 0.95; gH += sergeFin(p * 0.6) * 0.00008; }   // paume en suède
    else {
      if (u > ${GANT.main} && w > -0.006) { couture(col, v, u, 0.0); couture(col, abs(v) - 0.029, u, 0.0); }
      couture(col, u - 0.86, v, 0.0);
    }
  }
  return col;
}
float relief(vec3 p) { return maille(p * 1.4) * 0.0002; }`,
};
function matPiece(k, opts) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, side: THREE.DoubleSide, ...opts });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute float ao; varying vec3 vPosO; varying vec3 vNorO; varying float vAO;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPosO = position; vNorO = normal; vAO = ao;');
    sh.fragmentShader = GLSL() + GLSL_COMMUN + GLSL_PIECE[k] + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = gl_FrontFacing ? piece(vPosO, normalize(vNorO)) : cDedans;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gRugo >= 0.0 ? gRugo : mix(roughnessFactor, 0.4, gBrille);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float hm = relief(vPosO) + gH; normal = bosseNormale(-vViewPosition, normal, vec2(dFdx(hm), dFdy(hm)), faceDirection); }')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= gClear;\n#endif')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float o = gl_FrontFacing ? vAO : vAO * 0.6; reflectedLight.indirectDiffuse *= o; reflectedLight.indirectSpecular *= o; reflectedLight.directDiffuse *= mix(1.0, o, 0.55); reflectedLight.directSpecular *= o; }');
  };
  m.customProgramCacheKey = () => 'piece-' + k;
  return m;
}
const GRIS = new THREE.Color(0x32363c).convertSRGBToLinear();
const MAT_PIECE = {
  culottes: matPiece('culottes', { roughness: 0.5, sheen: 0.3, sheenRoughness: 0.4, sheenColor: GRIS, specularIntensity: 0.8, envMapIntensity: 0.35 }),
  bas: matPiece('bas', { roughness: 0.88, sheen: 0.26, sheenRoughness: 0.6, sheenColor: GRIS, specularIntensity: 0.6, envMapIntensity: 0.25 }),
  patins: matPiece('patins', { roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.18, envMapIntensity: 0.6 }),
  casque: matPiece('casque', { roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.75 }),
  gants: matPiece('gants', { roughness: 0.62, sheen: 0.2, sheenRoughness: 0.5, sheenColor: GRIS, specularIntensity: 0.7, envMapIntensity: 0.3 }),
};
// porte-lame et lame des patins, visière : profils extrudés et nappe, hors du champ de distance
function geoPorteLame() {
  const ys = PATIN.semelle, b = F.SOL + 0.016, S = new THREE.Shape();
  S.moveTo(-0.088, ys + 0.004); S.lineTo(0.178, ys + 0.004); S.quadraticCurveTo(0.19, ys - 0.012, 0.17, b + 0.007); S.lineTo(0.158, b);
  S.lineTo(-0.068, b); S.quadraticCurveTo(-0.088, b + 0.006, -0.094, ys - 0.014); S.closePath();
  const H = new THREE.Path();
  H.moveTo(-0.03, b + 0.009); H.lineTo(0.1, b + 0.009); H.quadraticCurveTo(0.112, b + 0.01, 0.106, b + 0.022);
  H.quadraticCurveTo(0.088, ys - 0.016, 0.04, ys - 0.018); H.quadraticCurveTo(-0.018, ys - 0.018, -0.034, b + 0.022); H.closePath();
  S.holes.push(H);
  const g = new THREE.ExtrudeGeometry(S, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0016, bevelSegments: 2, curveSegments: 14 });
  g.rotateY(-Math.PI / 2); g.translate(0.006, 0, 0); return g;
}
function geoLame() {
  const y0 = F.SOL, S = new THREE.Shape(), pts = [];
  for (let i = 0; i <= 24; i++) { const z = -0.085 + 0.255 * i / 24; pts.push([z, y0 + 0.007 * ((z - 0.045) / 0.13) ** 2]); }
  S.moveTo(-0.098, y0 + 0.022); S.quadraticCurveTo(-0.1, y0 + 0.008, pts[0][0], pts[0][1]);
  pts.forEach(([z, y]) => S.lineTo(z, y));
  S.quadraticCurveTo(0.19, y0 + 0.008, 0.188, y0 + 0.022); S.closePath();
  const g = new THREE.ExtrudeGeometry(S, { depth: 0.0032, bevelEnabled: false, curveSegments: 10 });
  g.rotateY(-Math.PI / 2); g.translate(0.0016, 0, 0); return g;
}
function geoVisiere() {
  const K = CASQUE, nU = 56, nV = 10, th0 = 1.22, yH = 1.086, pos = [], idx = [];
  for (let i = 0; i <= nU; i++) {
    const th = -th0 + 2 * th0 * i / nU, e = th / th0, yB = 1.014 + 0.016 * e ** 4, R = 0.127 - 0.012 * e * e;
    for (let j = 0; j <= nV; j++) { const v = j / nV, r = R + 0.005 * (1 - v); pos.push(r * Math.sin(th), yB + (yH - yB) * v, K.c[2] - 0.006 + r * Math.cos(th) * 1.04); }
  }
  for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) { const a = i * (nV + 1) + j, b = a + nV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* bandes cousues (d'après des chandails actuels des Canadiens) : col en côte 1x1 de deux plis, à plat le long du V
   croisé et relevé contre le cou derrière, avec ruban d'encolure à l'intérieur et bande tricolore au centre du dos ;
   poignets en bande repliée de 4,5 cm ; ourlet du bas. Intérieur du col noir (blanc sur les chandails d'origine).
   Attribut bd = (longueur le long du bord, distance à la couture le long de la bande, largeur, face 1 dessus / 0 dessous). */
const rubanCv = document.createElement('canvas'); rubanCv.width = 1024; rubanCv.height = 64;
const tRuban = new THREE.CanvasTexture(rubanCv); tRuban.wrapS = THREE.RepeatWrapping;
function dessinerRuban(ch) {
  const g = rubanCv.getContext('2d');
  g.fillStyle = '#26272c'; g.fillRect(0, 0, 1024, 64);
  g.fillStyle = '#9a9ca3'; g.font = `600 30px ${ATHL}`; g.textBaseline = 'middle'; g.textAlign = 'center';
  for (let k = 0; k < 2; k++) {
    const x0 = k * 512;
    if (ch) g.drawImage(ch, x0 + 22, 14, 52, 36);
    g.fillText('CANADIENS · MONTRÉAL', x0 + 290, 34);
  }
  tRuban.needsUpdate = true;
}
dessinerRuban(null);
function matBande(type) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.88, sheen: 0.26, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x32363c).convertSRGBToLinear(), specularIntensity: 0.6, envMapIntensity: 0.25, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.tRuban = { value: tRuban }; for (const k of ['cCol', 'cPoignets', 'cOurlet', 'cBleu', 'cBlanc', 'cRouge']) sh.uniforms[k] = U[k];
    sh.vertexShader = 'attribute vec4 bd; varying vec4 vBd; varying vec3 vPosB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBd = bd; vPosB = position;');
    sh.fragmentShader = `uniform sampler2D tRuban; varying vec4 vBd; varying vec3 vPosB; float hB = 0.0, lisseB = 0.0;
      uniform vec3 cCol, cPoignets, cOurlet, cBleu, cBlanc, cRouge;
      float ligneB(float o, float a, float aa) { return 1.0 - smoothstep(0.00028, 0.00028 + aa, abs(o - a)); }
      vec3 bande() {
        vec3 c = ${type === 'col' ? 'cCol' : type === 'poignet' ? 'cPoignets' : 'cOurlet'}; float u = vBd.x, o = vBd.y, w = vBd.z, dessus = step(0.5, vBd.w);
        float aa = max(fwidth(o), 2e-5), pts = step(0.32, fract(u / 0.0034));
        ${type === 'col' ? `
        float cote = 0.5 + 0.5 * cos(6.2832 * u / 0.0026), net = 1.0 - smoothstep(0.4, 1.2, fwidth(u) / 0.0026);
        if (dessus > 0.5 && vPosB.z < 0.0 && abs(vPosB.x) < 0.016) {            // bande tricolore au centre du dos
          c = vPosB.x > 0.0053 ? cBleu : vPosB.x < -0.0053 ? cRouge : cBlanc;
        }
        hB += cote * 0.0004 * net; c *= mix(1.0, 0.74 + 0.48 * cote, net);
        float l = max(ligneB(o, 0.0065, aa), ligneB(o, 0.0105, aa)) * pts * dessus;
        c = mix(c, dot(c, vec3(0.3, 0.59, 0.11)) > 0.3 ? c * 0.8 : c * 2.4 + 0.016, l * 0.85); hB += l * 0.00014;
        if (dessus < 0.5 && vPosB.z < 0.01 && o > 0.005 && o < 0.017) {         // ruban d'encolure, à l'intérieur du dos
          vec3 r = pow(texture2D(tRuban, vec2(u / 0.16, (o - 0.005) / 0.012)).rgb, vec3(2.2));
          c = r; hB = 0.0; lisseB = 1.0;
        }` : `
        vec3 k = vPosB * 1795.0; hB += (sin(k.x) * sin(k.y) + sin(k.y) * sin(k.z) + sin(k.z) * sin(k.x)) * 0.0004 * (1.0 - smoothstep(0.6, 1.6, length(fwidth(k))));`}
        ${type === 'poignet' ? `
        float l = max(ligneB(o, w - 0.004, aa), ligneB(o, w - 0.0105, aa)) * pts * dessus;      // double piqûre près de la couture
        c = mix(c, c * 2.4 + 0.016, l * 0.85); hB += l * 0.00014 - 0.00025 * exp(-pow((o - w + 0.0072) / 0.0016, 2.0)) * dessus;` : ''}
        return c;
      }
      vec3 bosseB(vec3 sp, vec3 sn, vec2 d, float fd) {
        vec3 sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, sn), r2 = cross(sn, sx);
        float det = dot(sx, r1) * fd;
        return normalize(abs(det) * sn - sign(det) * (d.x * r1 + d.y * r2));
      }
      ` + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = bande();')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.5, lisseB);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bosseB(-vViewPosition, normal, vec2(dFdx(hB), dFdy(hB)), faceDirection);');
  };
  m.customProgramCacheKey = () => 'bande-' + type;               // sinon THREE réutilise le même programme pour les trois
  return m;
}
const MAT_BANDE = { col: matBande('col'), poignet: matBande('poignet'), ourlet: matBande('ourlet') };
/* profils en coupe : [s, t, face] ; position = point + direction de la bande × s + côté extérieur × t.
   Col : s part de la couture vers l'ouverture, pli au bout ; ourlets : s part du bord vers l'intérieur de la pièce. */
const arcPli = (cx, cy, r, de, a) => { const p = []; for (let k = 0; k <= 6; k++) { const t = (de + (a - de) * k / 6) * Math.PI / 180; p.push([cx + r * Math.cos(t), cy + r * Math.sin(t), k > 3 ? 1 : 0]); } return p; };
const PROFILS = {
  col: w => { const T = F.EP_COL; return [[-0.004, -T * 0.3, 0], [0, -T / 2, 0], [0.006, -T / 2, 0], [w * 0.5, -T / 2, 0], [w - T / 2, -T / 2, 0],
    ...arcPli(w - T / 2, 0, T / 2, -90, 90),
    [w * 0.5, T / 2, 1], [0.012, T / 2, 1], [0.0065, T * 0.46, 1], [0.0035, T * 0.28, 1], [0.0012, T * 0.42, 1], [-0.002, T * 0.2, 1], [-0.006, -T * 0.15, 1]]; },
  poignet: w => [[w, -0.0017, 0], [w * 0.5, -0.0017, 0], [0.004, -0.0017, 0],
    ...arcPli(0.0007, 0, 0.0017, 270, 90),
    [0.004, 0.0018, 1], [w * 0.5, 0.0017, 1], [w - 0.006, 0.0016, 1], [w - 0.0025, 0.0011, 1], [w - 0.001, 0.0005, 1], [w + 0.0015, -0.0002, 1], [w + 0.004, -0.0008, 1]],
  ourlet: w => [[w, -0.0026, 0], [w * 0.5, -0.0026, 0], [0.004, -0.0025, 0],
    ...arcPli(0.0003, -0.0009, 0.0012, 270, 90),
    [0.003, 0.00055, 1], [0.006, 0.00045, 1], [0.0085, 0.00015, 1], [0.0105, -0.0004, 1]],
};
function geoBande(b) {
  const n = b.pts.length, ferme = b.ferme, prof = b.larg.map(w => PROFILS[b.type](w)), m = prof[0].length;
  const pos = new Float32Array(n * m * 3), bd = new Float32Array(n * m * 4), idx = [];
  let u = 0;
  for (let i = 0; i < n; i++) {
    if (i) u += Math.hypot(b.pts[i][0] - b.pts[i - 1][0], b.pts[i][1] - b.pts[i - 1][1], b.pts[i][2] - b.pts[i - 1][2]);
    const P = b.pts[i], D = (b.dir || b.out)[i], E = (b.ext || b.nor)[i];
    for (let k = 0; k < m; k++) {
      const [sv, tv, face] = prof[i][k], q = i * m + k;
      const hh = b.hausse ? b.hausse[i] : 0;
      for (let c = 0; c < 3; c++) pos[q * 3 + c] = P[c] + D[c] * sv + E[c] * (tv + hh);
      bd.set([u, sv, b.larg[i], face], q * 4);
    }
  }
  const segs = ferme ? n : n - 1;
  for (let i = 0; i < segs; i++) { const j = (i + 1) % n; for (let k = 0; k < m - 1; k++) { const a = i * m + k, b2 = j * m + k; idx.push(a, b2, a + 1, b2, b2 + 1, a + 1); } }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('bd', new THREE.BufferAttribute(bd, 4));
  geo.setIndex(idx); geo.computeVertexNormals();
  // sens des triangles : la face de dessus doit regarder vers l'extérieur
  const prof0 = prof[0]; let k = prof0.findIndex(p => p[2] === 1);
  prof0.forEach((p, j) => { if (p[2] === 1 && p[1] > prof0[k][1]) k = j; });
  const i0 = Math.floor(n / 2), nv = geo.attributes.normal, E0 = (b.ext || b.nor)[i0], q0 = i0 * m + k;
  if (nv.getX(q0) * E0[0] + nv.getY(q0) * E0[1] + nv.getZ(q0) * E0[2] < 0) { for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]]; geo.setIndex(idx); geo.computeVertexNormals(); }
  return geo;
}

/* ---------- vues ---------- */
// directions de caméra (prises par rapport au centre du chandail, y = 0,41) ; l'uniforme complet est cadré plus loin
const VUES = { face: [0, 0.55, 2.5], dos: [0, 0.55, -2.5], profil: [2.5, 0.55, 0.15], col: [0.16, 0.98, 0.78] };
// centre visé plus bas sur téléphone : la barre des vues couvre le bas de la scène
const MODES = { complet: { y: TEL ? -0.03 : 0.15, k: 1.75, large: 1.2, sol: F.SOL }, chandail: { y: 0.41, k: 1, large: 1.45, sol: -0.24 } };
let anim = null, recul = 1, mode = 'chandail', vueActive = 'tourne';   // la caméra de départ est cadrée pour le chandail
const facteur = (m, r) => r * MODES[m].k;
function allerA(nomVue) {
  vueActive = nomVue;
  document.querySelectorAll('.vues button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vue === nomVue)));
  if (nomVue === 'tourne') { ctl.autoRotate = true; anim = null; return; }
  ctl.autoRotate = false;
  const col = nomVue === 'col', cible1 = new THREE.Vector3(0, col ? 0.79 : MODES[mode].y, 0);
  const k = col ? Math.min(recul, 1.25) : facteur(mode, recul);
  const a = new THREE.Vector3(...VUES[nomVue]).sub(new THREE.Vector3(0, col ? 0.79 : 0.41, 0)).multiplyScalar(k);
  glisser(cible1, a);
}
function glisser(cible1, a) {
  const cible0 = ctl.target.clone(), de = cam.position.clone().sub(cible0), t0 = performance.now(), dur = DOUX ? 1 : 900;
  const sph0 = new THREE.Spherical().setFromVector3(de), sph1 = new THREE.Spherical().setFromVector3(a);
  let dth = sph1.theta - sph0.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
  anim = now => {
    const u = Math.min(1, (now - t0) / dur), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    ctl.target.lerpVectors(cible0, cible1, e);
    cam.position.setFromSpherical(new THREE.Spherical(sph0.radius + (sph1.radius - sph0.radius) * e, sph0.phi + (sph1.phi - sph0.phi) * e, sph0.theta + dth * e)).add(ctl.target);
    if (u >= 1) anim = null;
  };
}
// uniforme complet ou chandail seul : on garde l'angle de vue, on recadre
function choisirMode(m, doux) {
  if (!MODES[m]) m = 'complet';
  const avant = facteur(mode, recul); mode = m;
  document.querySelectorAll('.tenue button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  tenue.visible = m === 'complet'; sol.position.y = MODES[m].sol - 0.001;
  const r = calculRecul(); recul = r;
  const de = cam.position.clone().sub(ctl.target).multiplyScalar(facteur(m, r) / avant);
  if (vueActive !== 'tourne' && vueActive !== 'col') return allerA(vueActive);
  if (doux === false) { ctl.target.y = MODES[m].y; cam.position.copy(ctl.target).add(de); return; }
  glisser(new THREE.Vector3(0, MODES[m].y, 0), de);
}
document.querySelectorAll('.tenue button').forEach(b => b.addEventListener('click', () => {
  choisirMode(b.dataset.mode); perso.mode = mode; try { localStorage.setItem(PREF, JSON.stringify(perso)); } catch (e) {}
}));
document.querySelectorAll('.vues button').forEach(b => b.addEventListener('click', () => allerA(b.dataset.vue)));
cv.addEventListener('pointerdown', () => { if (ctl.autoRotate) { ctl.autoRotate = false; vueActive = ''; document.querySelector('[data-vue="tourne"]').setAttribute('aria-pressed', 'false'); } anim = null; });

/* ---------- personnalisation ----------
   perso.devant : 'habs', ou l'indice (0 à 4) de l'ancien logo mis au devant (il quitte alors la rangée du dos), ou 5 : le CH actuel.
   perso.coul : { zone: '#rrggbb' }, les couleurs choisies. Zones fixes (COULEURS), et pour chaque ancien logo
   « L<i>.<j> » (partie j de PARTIES[i]) et « L<i>.b » (contour brodé). Une zone absente garde sa couleur d'origine. */
const PREF = 'chandailHabs';
let perso = { nom: 'VEILLEUX', num: '96' }, IMG = { ch: null, lnh: null, base: [] }, SVG = [], rangee = [], autoNum = { fond: '#030304', bord: COUL.rouge };
try { perso = { ...perso, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; } catch (e) {}
if (perso.devant === 'vert') perso.devant = 1;                                  // ancien réglage « logo vert au devant »
if (!(Number.isInteger(perso.devant) && PARTIES[perso.devant])) perso.devant = 'habs';
perso.coul = perso.coul && typeof perso.coul === 'object' ? perso.coul : {};
for (const k of ['numFond', 'numBord']) { if (COUL_NUM[perso[k]]) perso.coul[k] = COUL_NUM[perso[k]]; delete perso[k]; }   // anciens choix par nom
{ // anciennes bascules de couleur du logo de 1910-1911 (retirées) et ancienne zone « col, poignets et ourlet » : gardées comme couleurs de zone
  const garder = (id, c) => { if (!perso.coul[id]) perso.coul[id] = c; };
  if (perso.noir) garder('L1.0', '#0d0e10');
  if (perso.bleuRouge) { garder('L1.0', COUL.bleu); garder('L1.b', COUL.rouge); }
  if (perso.cRouge) garder('L1.1', COUL.rouge);
  if (perso.coul.bords) for (const id of ['col', 'poignets', 'ourlet']) garder(id, perso.coul.bords);
  delete perso.noir; delete perso.bleuRouge; delete perso.cRouge; delete perso.coul.bords;
  for (const id in perso.coul) if (!COULEURS_IDS.test(id)) delete perso.coul[id];   // zones inconnues
}
const sauver = () => { try { localStorage.setItem(PREF, JSON.stringify(perso)); } catch (e) {} };
$('nom').value = perso.nom; $('numero').value = perso.num;
let attente = 0;

// zones de couleur fixes : [nom, couleur d'origine, uniforme du nuanceur (sinon : repeint dans l'atlas), section du panneau]
const COULEURS = {
  corps: ['Corps du chandail', COUL.noir, 'cNoir', 0], manches: ['Manches', '=corps', 'cManches', 0], epaules: ['Épaules', '=corps', 'cEpaules', 0],
  cotes: ['Côtés', '=corps', 'cCotes', 0], basChandail: ['Bas du chandail', '=corps', 'cBasCh', 0],
  col: ['Col', COUL.noir, 'cCol', 0], menton: ['Pièce du col', '=epaules', 'cMenton', 0], poignets: ['Poignets', COUL.noir, 'cPoignets', 0], ourlet: ['Ourlet du bas', COUL.noir, 'cOurlet', 0],
  bandeH: ['Bande, ligne du haut', COUL.bleu, 'cBleu', 1], bandeM: ['Bande, ligne du milieu', COUL.blanc, 'cBlanc', 1], bandeB: ['Bande, ligne du bas', COUL.rouge, 'cRouge', 1],
  mancheH: ['Manches, ligne du haut', '=bandeH', 'cMancheH', 1], mancheM: ['Manches, ligne du milieu', '=bandeM', 'cMancheM', 1], mancheB: ['Manches, ligne du bas', '=bandeB', 'cMancheB', 1],
  habs: ['Lettres HABS', '#030304', '', 2], nom: ['Nom', COUL.blanc, '', 2], numFond: ['Numéro, intérieur', '', '', 2], numBord: ['Numéro, contour', '', '', 2],
  culottes: ['Culottes', COUL.noir, 'cCulottes', 4], bas: ['Bas', COUL.noir, 'cBas', 4], gants: ['Gants', '#0a0b0d', 'cGants', 4], casque: ['Casque', '#060708', 'cCasque', 4], patins: ['Patins', '#0b0c0e', 'cPatins', 4],
};
const SECTIONS = ['Chandail', 'Bandes', 'Lettrage', 'Logo du devant', 'Équipement'];   // titres du panneau (4e colonne de COULEURS ; 3 : les parties du logo du devant)
const PALETTE = [['Noir', COUL.noir], ['Bleu', COUL.bleu], ['Blanc', COUL.blanc], ['Rouge', COUL.rouge], ['Vert', '#14904d'], ['Gris', '#8d9299'], ['Or', '#c9a227']];
const hex6 = c => { c = String(c).toLowerCase(); return c.length === 4 ? '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c; };
const zoneLogo = id => { const m = /^L(\d)\.(\d|b)$/.exec(id); return m && PARTIES[+m[1]] ? [+m[1], m[2] === 'b' ? 'b' : +m[2]] : null; };
const devantIdx = () => Number.isInteger(perso.devant) && IMG.base[perso.devant] ? perso.devant : null;
// couleur d'une zone : le choix de l'utilisateur, sinon sa couleur d'origine, qui peut suivre une autre zone ('=corps' : les manches suivent le corps tant qu'on ne les a pas colorées)
const partie = (i, j) => perso.coul[`L${i}.${j}`] || PARTIES[i].p[j][0];
const bordLogo = i => perso.coul[`L${i}.b`] || COUL.blanc;
const defautZone = id => { const l = zoneLogo(id); if (l) return l[1] === 'b' ? COUL.blanc : PARTIES[l[0]].p[l[1]][0];
  if (id === 'numFond') return autoNum.fond; if (id === 'numBord') return autoNum.bord;
  const d = COULEURS[id][1]; return d[0] === '=' ? coulZone(d.slice(1)) : d; };
const coulZone = id => perso.coul[id] || defautZone(id);
const nomZone = id => { const l = zoneLogo(id); return l ? `Logo ${LOGOS.anciens[l[0]].an} : ${l[1] === 'b' ? 'contour brodé' : PARTIES[l[0]].p[l[1]][1].toLowerCase()}` : COULEURS[id][0]; };

/* logos recolorés : on remplace les couleurs d'origine dans le texte du SVG, et on charge l'image obtenue (gardée en cache).
   Pour le logo de 1910-1911, la bascule « CAC » remplace d'abord le C par les lettres du logo de 1912-1913 : la feuille est
   percée en forme de C (2e sous-tracé de son .cls-3, après « m »), on la remplit, puis on pose le tracé des lettres
   (boîte dans son SVG : x 9,409, y 14,557, 10,959 × 7,238) à 82 %, centré en (10,2 ; 12,0). */
const TROU_C = /(<path class="cls-3" d=")(M[^m"]*)m[^"]*"/, TRACE_C = /<path class="cls-1" d="[^"]*"/;
const K_CAC = 0.82, posCAC = `translate(${(10.2 - K_CAC * (9.409 + 10.959 / 2)).toFixed(3)} ${(12.0 - K_CAC * (14.557 + 7.238 / 2)).toFixed(3)}) scale(${K_CAC})`;
const cacheLogo = new Map(), dernierLogo = [];
function texteLogo(i) {
  let t = SVG[i]; if (!t) return '';
  if (i === 1 && perso.cac) { const d = (SVG[2].match(/<path class="cls-3" d="([^"]+)"/) || [])[1];
    if (d && TROU_C.test(t) && TRACE_C.test(t)) t = t.replace(TROU_C, '$1$2"').replace(TRACE_C, `<path class="cls-1" transform="${posCAC}" d="${d}"`); }
  const table = {}; PARTIES[i].p.forEach(([o], j) => { const c = partie(i, j); if (hex6(c) !== hex6(o)) table[hex6(o)] = c; });
  return Object.keys(table).length ? t.replace(/#[0-9a-fA-F]{3,8}\b/g, m => table[hex6(m)] || m) : t;
}
function imgLogo(i) {
  const base = IMG.base[i], t = texteLogo(i);
  if (!base || !t || t === SVG[i]) return (dernierLogo[i] = base);
  const c = cacheLogo.get(t);
  if (c && !c.then) return (dernierLogo[i] = c);
  if (!c) cacheLogo.set(t, charger(URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }))).then(im => { cacheLogo.set(t, im || base); redessiner(); }));
  return dernierLogo[i] || base;                                               // en attendant : l'image d'avant
}
function appliquerCouleurs() {
  for (const k in COULEURS) if (COULEURS[k][2]) U[COULEURS[k][2]].value.set(coulZone(k)).convertSRGBToLinear();
  U.cDedans.value.set(perso.coul.corps || '#0a0b0c').convertSRGBToLinear(); if (perso.coul.corps) U.cDedans.value.multiplyScalar(0.5);   // l'envers, plus sombre
  const autre = id => hex6(coulZone(id)) !== hex6(coulZone('corps')) ? 1 : 0;    // une couture seulement là où la section change de couleur
  U.fSect.value.set(autre('epaules'), autre('cotes'), autre('basChandail'));
}
const redessiner = () => {
  const d = devantIdx(), imgs = PARTIES.map((_, i) => imgLogo(i)), bords = PARTIES.map((_, i) => bordLogo(i));
  // numéros assortis au logo du devant (deux de ses couleurs) ; avec HABS, noirs bordés de rouge
  autoNum = { fond: '#030304', bord: COUL.rouge };
  if (d !== null) { const c = k => k === 'b' ? bords[d] : partie(d, k), [a, b] = PARTIES[d].num; autoNum = { fond: c(a) === '#0d0e10' ? '#030304' : c(a), bord: c(b) }; }
  rangee = dessinerAtlas(atlasCv, reliefCv, { nom: perso.nom, num: perso.num, devant: d, imgs, bords, ch: IMG.ch, lnh: IMG.lnh,
    coul: { habs: coulZone('habs'), nom: coulZone('nom'), numFond: coulZone('numFond'), numBord: coulZone('numBord') } });
  atlas.needsUpdate = relief.needsUpdate = true;
  U.kBande.value = perso.bandeLarge ? 0.15 : perso.bandeMoyenne ? 0.24 : 1 / 3;   // blanc large : bleu et rouge de 2,25 cm ; moyen : de 3,6 cm
  // le numéro suit le haut de la blanche (sans bande : place de la bande d'origine)
  U.yNum.value = yNumPour(BANDE.haut - (BANDE.haut - BANDE.bas) * (perso.sansBande ? 1 / 3 : U.kBande.value));
  U.bandeVisible.value = perso.sansBande ? 0 : 1;                  // sans bande : ni à la poitrine, ni aux coudes, ni aux bas, ni aux gants
  U.manchesVisible.value = perso.sansManches ? 0 : 1;              // manches sans bande : seulement les coudes
  // devant : HABS en sergé dans la bande, ou un ancien logo brodé, centré sur la bande comme le CH du chandail d'origine
  U.rDevant.value = rectUV(d !== null ? 'vert' : 'habs'); U.sDevant.value = d !== null ? tailleM('vert', PARTIES[d].devant) : tailleM('habs'); U.brodeDevant.value = d !== null ? 1 : 0;
  U.nV.value = rangee.length;
  appliquerCouleurs(); majBascules(); majCouleurs();
};
// bascules : logo de 1910-1911 au devant (sinon HABS ou un autre logo), ses lettres CAC, largeur de la blanche, sans bande… (les couleurs se règlent par zone)
const BASCULES = { devant: () => perso.devant === 1, cac: () => !!perso.cac, bande: () => !!perso.bandeLarge, bandeMoyenne: () => !!perso.bandeMoyenne, sansBande: () => !!perso.sansBande, sansManches: () => !!perso.sansManches || !!perso.sansBande };
const majBascules = () => {
  Object.keys(BASCULES).forEach(id => $(id).setAttribute('aria-checked', String(BASCULES[id]())));
  $('bande').disabled = $('bandeMoyenne').disabled = $('sansManches').disabled = !!perso.sansBande;   // ces deux-là n'ont de sens qu'avec la bande
  $('largeur-note').textContent = perso.sansBande ? '(sans effet : bande retirée)' : '(un seul choix)';
  $('manches-note').textContent = perso.sansBande ? '(déjà retirées avec la bande)' : '(la bande de poitrine reste)';
  document.querySelectorAll('#tuiles button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.d === String(perso.devant))));
};
const basculer = { devant: () => { perso.devant = perso.devant === 1 ? 'habs' : 1; },
  cac: () => { perso.cac = !perso.cac; },
  bande: () => { perso.bandeLarge = !perso.bandeLarge; if (perso.bandeLarge) perso.bandeMoyenne = false; },
  bandeMoyenne: () => { perso.bandeMoyenne = !perso.bandeMoyenne; if (perso.bandeMoyenne) perso.bandeLarge = false; },   // les deux largeurs s'excluent
  sansBande: () => { perso.sansBande = !perso.sansBande; }, sansManches: () => { perso.sansManches = !perso.sansManches; } };
Object.keys(BASCULES).forEach(id => $(id).addEventListener('click', () => { basculer[id](); sauver(); redessiner(); }));

/* ----- devant du chandail : HABS ou l'un des cinq anciens logos ----- */
$('tuiles').innerHTML = `<button type="button" role="radio" data-d="habs" aria-checked="false"><b>HABS</b><span>Lettres</span></button>`
  + [5, 0, 1, 2, 3, 4].map(i => { const l = LOGOS.anciens[i]; return `<button type="button" role="radio" data-d="${i}" aria-checked="false" title="${l.nom}"><img src="${l.src}" alt=""><span>${l.court || l.an.slice(0, 4)}</span></button>`; }).join('');   // le CH actuel tout de suite après HABS
$('tuiles').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; perso.devant = b.dataset.d === 'habs' ? 'habs' : +b.dataset.d; sauver(); redessiner(); });

/* ----- couleurs : une puce par zone dans le panneau, et la palette, ouverte par une puce ou en touchant l'uniforme ----- */
const zonesPanneau = () => {
  const d = devantIdx(), L = SECTIONS.map(() => []);
  for (const k in COULEURS) if (k !== 'habs' || d === null) L[COULEURS[k][3]].push(k);
  if (d !== null) { PARTIES[d].p.forEach((_, j) => L[3].push(`L${d}.${j}`)); L[3].push(`L${d}.b`); }
  return L;
};
let clePuces = '';
function majCouleurs() {
  const L = zonesPanneau(), cle = JSON.stringify(L), titres = SECTIONS.map((t, s) => s === 3 && devantIdx() !== null ? `${t} (${LOGOS.anciens[devantIdx()].an})` : t);
  if (cle !== clePuces) { clePuces = cle;
    $('puces').innerHTML = L.map((ids, s) => ids.length ? `<p class="sous-titre">${titres[s]}</p><div class="puces-rang">` + ids.map(id => `<button type="button" class="puce" data-zone="${id}"><i></i><span>${(zoneLogo(id) ? nomZone(id).split(' : ')[1] : nomZone(id)).replace(/^./, c => c.toUpperCase())}</span></button>`).join('') + '</div>' : '').join(''); }
  document.querySelectorAll('.puce').forEach(b => { b.querySelector('i').style.background = coulZone(b.dataset.zone); b.classList.toggle('choisie', !!perso.coul[b.dataset.zone]); });
  $('defaut').disabled = !Object.keys(perso.coul).length;
  if (!pal.hidden) majPalette();
}
const pal = document.createElement('div'); pal.className = 'palette'; pal.hidden = true; pal.setAttribute('role', 'dialog'); pal.setAttribute('aria-label', 'Choisir une couleur');
pal.innerHTML = `<p class="palette-titre"></p><div class="palette-choix">${PALETTE.map(([n, c]) => `<button type="button" data-c="${c}" title="${n}" aria-label="${n}" style="background:${c}"></button>`).join('')}
  <label class="palette-libre" title="Autre couleur"><input type="color" aria-label="Autre couleur"><span aria-hidden="true">+</span></label></div>
  <div class="palette-pied"><button type="button" class="palette-defaut">Couleur d'origine</button><button type="button" class="palette-fermer">Fermer</button></div>`;
let zonePal = '', redessinPrevu = 0;
function majPalette() {
  const c = hex6(coulZone(zonePal));
  pal.querySelector('.palette-titre').textContent = nomZone(zonePal);
  pal.querySelectorAll('.palette-choix button').forEach(b => b.setAttribute('aria-pressed', String(hex6(b.dataset.c) === c)));
  const libre = pal.querySelector('input'); if (document.activeElement !== libre) libre.value = c;
  pal.querySelector('.palette-libre').classList.toggle('active', !PALETTE.some(p => hex6(p[1]) === c) && !!perso.coul[zonePal]);
  pal.querySelector('.palette-defaut').disabled = !perso.coul[zonePal];
}
function ouvrirPalette(id, x, y) {
  zonePal = id;
  const parent = document.querySelector('.scene.plein') || document.body;      // en plein écran, seule la scène est affichée
  if (pal.parentNode !== parent) parent.appendChild(pal);
  pal.hidden = false; majPalette();
  const l = pal.offsetWidth, h = pal.offsetHeight, W = innerWidth, H = innerHeight;
  // à côté du point touché quand il y a la place (la zone reste visible), sinon dessous ou dessus
  const cote = x + 30 + l < W - 8 ? x + 30 : x - 30 - l > 8 ? x - 30 - l : null;
  pal.style.left = (cote !== null ? cote : Math.max(8, Math.min(W - l - 8, x - l / 2))) + 'px';
  pal.style.top = (cote !== null ? Math.max(8, Math.min(H - h - 8, y - h / 2)) : y + 18 + h < H - 8 ? y + 18 : Math.max(8, y - h - 18)) + 'px';
}
const fermerPalette = () => { pal.hidden = true; };
function choisirCouleur(id, c, vite) {
  if (c) perso.coul[id] = hex6(c); else delete perso.coul[id];
  sauver();
  if (!zoneLogo(id) && COULEURS[id][2]) { appliquerCouleurs(); majCouleurs(); return; }   // zone du nuanceur : immédiat
  clearTimeout(redessinPrevu); if (vite) redessiner(); else redessinPrevu = setTimeout(redessiner, 90);   // zone de l'atlas : on repeint
  majCouleurs();
}
pal.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.c) choisirCouleur(zonePal, b.dataset.c, true);
  else if (b.classList.contains('palette-defaut')) choisirCouleur(zonePal, null, true);
  else fermerPalette();
});
pal.querySelector('input').addEventListener('input', e => choisirCouleur(zonePal, e.target.value, false));
$('puces').addEventListener('click', e => { const b = e.target.closest('.puce'); if (!b) return; const r = b.getBoundingClientRect(); ouvrirPalette(b.dataset.zone, r.left + r.width / 2, r.bottom - 12); });
$('defaut').addEventListener('click', () => { perso.coul = {}; sauver(); fermerPalette(); redessiner(); });
document.addEventListener('pointerdown', e => { if (!pal.hidden && !pal.contains(e.target) && !e.target.closest('.puce') && e.target !== cv) fermerPalette(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pal.hidden) { fermerPalette(); e.stopPropagation(); } }, true);

/* ----- toucher l'uniforme : quelle zone est sous le doigt ? (mêmes calculs que le nuanceur, en JavaScript) ----- */
const lancer = new THREE.Raycaster(), M = MANCHE;
const lisse = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const basYJ = z => -0.024 + 0.024 * Math.tanh(z / 0.07);
const mancheTJ = (p, s) => (p.x - s * M.ax) * s * M.cos - (p.y - M.ay) * M.sin;
function mancheDJ(p, s) {
  const t = Math.min(Math.max(mancheTJ(p, s), 0), M.fin);
  return Math.hypot(p.x - s * M.ax - s * M.cos * t, p.y - M.ay + M.sin * t, p.z) - (M.r0 + (M.r1 - M.r0) * t / M.fin);
}
function corpsDJ(p) {
  const W = 0.30 + 0.016 * (1 - lisse(0, 0.45, p.y)), D = 0.148 - 0.062 * lisse(0.6, 0.88, p.y) + 0.012 * Math.exp(-(((p.y - 0.56) / 0.13) ** 2));
  const k0 = Math.hypot(p.x / W, p.z / D), k1 = Math.hypot(p.x / (W * W), p.z / (D * D));
  return k0 * (k0 - 1) / Math.max(k1, 1e-5);
}
function ouvertJ(p) {                                                           // les ouvertures, que le nuanceur ne dessine pas
  if (p.y < basYJ(p.z)) return true;
  const s = p.x >= 0 ? 1 : -1;
  if (mancheTJ(p, s) > M.poignet && Math.abs(p.x) > 0.3) return true;
  if (p.y > COL.yV && p.z > 0.02 && Math.abs(p.x) < (p.y - COL.yV) * COL.pente + COL.wV) return true;
  return p.y > 0.72 && (p.x / COL.a) ** 2 + ((p.z - COL.z0) / COL.b) ** 2 < 1;
}
// couleur de l'atlas au point (u, v) d'une zone, si une pièce cousue ou brodée s'y trouve (relief non nul)
function pixelAtlas(zone, u, v) {
  if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) return null;
  const [x, y, l, h] = ZONES[zone], px = Math.min(AT - 1, Math.floor(x + u * l)), py = Math.min(AT - 1, Math.floor(y + (1 - v) * h));
  if (reliefCv.getContext('2d').getImageData(px, py, 1, 1).data[0] < 20) return null;
  const d = atlasCv.getContext('2d').getImageData(px, py, 1, 1).data;
  return d[3] > 60 ? [d[0], d[1], d[2]] : null;
}
const proche = (rgb, ids) => {                                                   // la zone dont la couleur est la plus proche du pixel
  let mieux = ids[0], dm = 1e9;
  for (const id of ids) { const c = new THREE.Color(coulZone(id)), d = (c.r * 255 - rgb[0]) ** 2 + (c.g * 255 - rgb[1]) ** 2 + (c.b * 255 - rgb[2]) ** 2; if (d < dm) { dm = d; mieux = id; } }
  return mieux;
};
const zonesDuLogo = i => [...PARTIES[i].p.map((_, j) => `L${i}.${j}`), `L${i}.b`];
const rayure = (x, bas, haut, k) => { const e = (haut - bas) * k; return x < bas + e ? 'bandeB' : x > haut - e ? 'bandeH' : 'bandeM'; };
function zoneChandail(p, n) {
  const s = p.x >= 0 ? 1 : -1, t = mancheTJ(p, s), manche = mancheDJ(p, s) < corpsDJ(p) - 0.004 && t > 0.12, bande = U.bandeVisible.value > 0.5, k = U.kBande.value;
  if (!manche) {
    if (p.z > 0) {
      const sd = U.sDevant.value, c = pixelAtlas(devantIdx() !== null ? 'vert' : 'habs', p.x / sd.x + 0.5, (p.y - U.yDevant.value) / sd.y + 0.5);
      if (c) return devantIdx() !== null ? proche(c, zonesDuLogo(devantIdx())) : 'habs';
    } else {
      const sn = U.sNom.value, su = U.sNum.value, sv = U.sV.value, pas = U.pasLogos.value;
      if (pixelAtlas('nom', -p.x / sn.x + 0.5, (p.y - 0.758) / sn.y + 0.5)) return 'nom';
      const c = pixelAtlas('num', -p.x / su.x + 0.5, (p.y - U.yNum.value) / su.y + 0.5);
      if (c) return proche(c, ['numFond', 'numBord']);
      const x0 = -p.x + (rangee.length - 1) / 2 * pas, v = (p.y - U.yLogos.value) / sv.y + 0.5;
      for (let i = 0; i < rangee.length; i++) { const cl = pixelAtlas('v' + i, (x0 - i * pas) / sv.x + 0.5, v); if (cl) return proche(cl, zonesDuLogo(rangee[i])); }
    }
    if (bande && p.y >= BANDE.bas && p.y <= BANDE.haut) return rayure(p.y, BANDE.bas, BANDE.haut, k);
    // pièce du col, puis les sections dans l'ordre du nuanceur (la dernière posée gagne)
    const yb = COL.yV - COL.menton;
    if (p.z > 0.02 && p.y >= yb && p.y <= COL.yV && Math.abs(p.x) <= COL.wV * Math.min(Math.max((p.y - yb) / 0.016, 0), 1)) return 'menton';
    if (p.y < basYJ(p.z) + SECT.bas) return 'basChandail';
    if (Math.abs(p.z) < SECT.cote && Math.abs(p.x) > 0.2 && p.y < 0.58) return 'cotes';
    return p.y > SECT.yE - SECT.pE * Math.abs(p.x) ? 'epaules' : 'corps';
  }
  // manche : numéro du haut de la manche, puis bande du coude
  const nO = { x: s * M.sin, y: M.cos }, q = { x: p.x - (s * M.ax + s * M.cos * 0.27 + nO.x * 0.1), y: p.y - (M.ay - M.sin * 0.27 + nO.y * 0.1), z: p.z };
  if (n.x * nO.x + n.y * nO.y > 0.2 && Math.abs(q.x * nO.x + q.y * nO.y) < 0.06) {
    const sm = U.sNumM.value, c = pixelAtlas('numM', -s * q.z / sm.x + 0.5, (-q.x * s * M.cos + q.y * M.sin) / sm.y + 0.5);
    if (c) return proche(c, ['numFond', 'numBord']);
  }
  return bande && U.manchesVisible.value > 0.5 && t >= BANDE_MANCHE.de && t <= BANDE_MANCHE.a ? rayure(-t, -BANDE_MANCHE.a, -BANDE_MANCHE.de, k).replace('bande', 'manche') : 'manches';
}
function zonePiece(k, p) {
  const bande = U.bandeVisible.value > 0.5;
  if (k === 'bas' && bande && p.y >= BAS.bande[0] && p.y <= BAS.bande[1]) return rayure(p.y, BAS.bande[0], BAS.bande[1], 1 / 3);
  if (k === 'gants') { const u = (p.x - M.ax) * M.cos - (p.y - M.ay) * M.sin; if (bande && u >= 0.745 && u <= 0.80) return rayure(-u, -0.80, -0.745, 1 / 3); }
  if (k === 'culottes') { const arc = Math.atan2(p.z, Math.abs(p.x) - CULOTTES.cx) * 0.115; if (Math.abs(arc) <= 0.024) return rayure(arc, -0.024, 0.024, 1 / 3); }
  return k;
}
function zoneSous(x, y) {
  const r = cv.getBoundingClientRect(), v = new THREE.Vector2((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  if (cam.view && cam.view.enabled) v.x += 2 * cam.view.offsetX / cam.view.fullWidth;   // l'uniforme est décalé quand le tiroir est ouvert
  lancer.setFromCamera(v, cam);
  for (const h of lancer.intersectObject(groupe, true)) {
    const z = h.object.userData.zone; if (!z || (!tenue.visible && h.object.parent === tenue)) continue;
    const p = h.object.worldToLocal(h.point.clone());
    if (z === 'chandail') { if (ouvertJ(p)) continue; return zoneChandail(p, h.face ? h.face.normal : { x: 0, y: 0, z: 1 }); }
    return z === 'col' || z === 'poignets' || z === 'ourlet' ? z : zonePiece(z, p);
  }
  return null;
}
{ let appui = null;
  cv.addEventListener('pointerdown', e => { appui = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  cv.addEventListener('pointerup', e => {
    if (!appui) return;
    const court = Math.hypot(e.clientX - appui.x, e.clientY - appui.y) < 6 && performance.now() - appui.t < 600; appui = null;
    if (!court) return;                                                        // un glissement : on tourne l'uniforme
    const z = zoneSous(e.clientX, e.clientY);
    if (z) ouvrirPalette(z, e.clientX, e.clientY); else fermerPalette();
  });
}
majBascules();
function majLettrage() {
  perso.nom = $('nom').value.replace(/[^\p{L} .'-]/gu, '').toUpperCase().slice(0, 14);
  perso.num = $('numero').value.replace(/\D/g, '').slice(0, 2);
  sauver();
  redessiner();
}
['nom', 'numero'].forEach(id => $(id).addEventListener('input', () => { clearTimeout(attente); attente = setTimeout(majLettrage, 120); }));

/* ---------- plein écran ----------
   La scène passe en plein écran (API Fullscreen, ou position fixe là où elle manque, comme sur iPhone).
   Le panneau Personnaliser y est déplacé tel quel (ses écouteurs restent) et devient un tiroir
   qu'on montre ou cache avec « Réglages » ; il retourne à sa place en sortant.
   Sur ordinateur, le tiroir est à gauche et l'uniforme glisse vers la droite (décalage de la vue). */
let decalX = 0;
{
  const scene = document.querySelector('.scene'), panneau = $('perso'), btnP = $('btnPlein'), btnO = $('btnOptions');
  const place = { parent: panneau.parentNode, suivant: panneau.nextSibling };
  const fsOk = !!(scene.requestFullscreen && document.fullscreenEnabled);
  const options = ouvert => {
    scene.classList.toggle('options', ouvert); btnO.setAttribute('aria-expanded', String(ouvert));
    decalX = ouvert && !TEL ? (panneau.offsetWidth + 12) * 0.5 : 0; taille();   // moitié de la place prise par le tiroir
  };
  const marquer = plein => {
    scene.classList.toggle('plein', plein); document.documentElement.classList.toggle('sans-defil', plein && !fsOk);
    btnP.setAttribute('aria-pressed', String(plein)); btnP.title = plein ? 'Quitter le plein écran' : 'Plein écran';
    btnP.querySelector('.etiq').textContent = plein ? 'Quitter' : 'Plein écran';
    btnP.querySelector('.ouvrir').style.display = plein ? 'none' : ''; btnP.querySelector('.fermer').style.display = plein ? '' : 'none';
    if (plein) { scene.appendChild(panneau); options(!TEL); }
    else { place.parent.insertBefore(panneau, place.suivant); options(false); }
  };
  const entrer = () => { marquer(true); if (fsOk) scene.requestFullscreen().catch(() => {}); };
  const sortir = () => { if (fsOk && document.fullscreenElement) document.exitFullscreen().catch(() => {}); marquer(false); };
  btnP.addEventListener('click', () => scene.classList.contains('plein') ? sortir() : entrer());
  btnO.addEventListener('click', () => options(!scene.classList.contains('options')));
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && scene.classList.contains('plein')) marquer(false); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !scene.classList.contains('plein')) return;
    if (scene.classList.contains('options') && panneau.contains(document.activeElement)) { options(false); btnO.focus(); }
    else if (!fsOk) sortir();
  });
}

/* ---------- taille et boucle ---------- */
const calculRecul = () => Math.max(1, MODES[mode].large / Math.max(cam.aspect, 0.4)) * (cam.aspect < 1 ? 0.92 : 1);   // écran étroit : on recule
function taille() {
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  rendu.setSize(w, h, false); cam.aspect = w / h;
  if (decalX) cam.setViewOffset(w, h, -Math.min(decalX, w * 0.25), 0, w, h); else cam.clearViewOffset();
  const r = calculRecul();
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
function forme(pas, piece) {
  const P = piece && F.PIECES[piece];
  const direct = () => { const t0 = performance.now(), m = F.mailler(P ? pas * (P.fin || 1) : pas, P), b = P ? null : F.bordures(); return { m, b, ms: Math.round(performance.now() - t0) }; };
  return new Promise(ok => {
    try {
      const w = new Worker(document.querySelector('script[src^="chandail-forme.js"]').getAttribute('src'));
      w.onmessage = e => { ok(e.data); w.terminate(); };
      w.onerror = e => { e.preventDefault(); w.terminate(); ok(null); };
      w.postMessage({ pas, piece });
    } catch (e) { ok(null); }
  }).then(r => r || direct());
}
const v3 = a => new THREE.Vector3(a[0], a[1], a[2]);
async function construire() {
  const PAS = TEL ? 0.0075 : 0.006, calcul = forme(PAS), calculs = Object.keys(F.PIECES).map(k => forme(PAS, k).then(r => [k, r]));
  const imgs = await Promise.all([charger(LOGOS.ch), charger(LOGOS.lnh), ...LOGOS.anciens.map(l => charger(l.src))]);
  const [ch, lnh, ...anciens] = imgs;
  try { await Promise.race([document.fonts.load(`400px ${ATHL}`), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
  // texte des SVG des anciens logos, pour les recolorer (texteLogo)
  SVG = await Promise.all(LOGOS.anciens.map(l => fetch(l.src).then(r => r.ok ? r.text() : '').catch(() => '')));
  IMG = { ch, lnh, base: anciens };
  dessinerRuban(ch);
  redessiner();
  $('logos').innerHTML = LOGOS.anciens.map((l, i) => anciens[i] && !l.devantSeul ? `<figure><img src="${l.src}" alt="Logo ${l.an}"><figcaption><b>${l.an}</b>${l.nom}</figcaption></figure>` : '').join('');
  const { m, b, ms } = await calcul;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3));
  geo.setAttribute('ao', new THREE.BufferAttribute(m.ao, 1));
  geo.setIndex(new THREE.BufferAttribute(m.tri, 1));
  const maillage = new THREE.Mesh(geo, tissu);
  maillage.castShadow = true; maillage.receiveShadow = true; maillage.userData.zone = 'chandail';
  groupe.add(maillage);
  for (const bande of b.bandes) {
    const m2 = new THREE.Mesh(geoBande(bande), MAT_BANDE[bande.type]);
    m2.castShadow = true; m2.receiveShadow = true; m2.userData.zone = { col: 'col', poignet: 'poignets', ourlet: 'ourlet' }[bande.type]; groupe.add(m2);
  }
  // uniforme complet : culottes, bas, patins, casque, gants
  let sommets = m.pos.length / 3, triangles = m.tri.length / 3;
  for (const [k, r] of await Promise.all(calculs)) {
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(r.m.pos, 3));
    g2.setAttribute('normal', new THREE.BufferAttribute(r.m.nor, 3));
    g2.setAttribute('ao', new THREE.BufferAttribute(r.m.ao, 1));
    g2.setIndex(new THREE.BufferAttribute(r.m.tri, 1));
    sommets += r.m.pos.length / 3; triangles += r.m.tri.length / 3;
    for (const sx of F.PIECES[k].miroir ? [1, -1] : [1]) {
      const p = new THREE.Mesh(g2, MAT_PIECE[k]); p.scale.x = sx;
      p.castShadow = true; p.receiveShadow = true; p.userData.zone = k; tenue.add(p);
    }
  }
  const plastique = new THREE.MeshPhysicalMaterial({ color: 0x0c0d0f, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.6 });
  const acier = new THREE.MeshPhysicalMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.16, envMapIntensity: 1.1 });
  const gPorte = geoPorteLame(), gLame = geoLame();
  for (const sx of [1, -1]) {
    const porte = new THREE.Mesh(gPorte, plastique), lame = new THREE.Mesh(gLame, acier);
    porte.position.x = lame.position.x = sx * PATIN.x;
    porte.castShadow = lame.castShadow = true; tenue.add(porte, lame);
    const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 20), acier);
    vis.rotation.z = Math.PI / 2; vis.position.set(sx * 0.1085, 1.046, 0.03); tenue.add(vis);
  }
  const visiere = new THREE.Mesh(geoVisiere(), new THREE.MeshPhysicalMaterial({ color: 0xe4ecf2, roughness: 0.04, transparent: true, opacity: 0.17, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.3, side: THREE.DoubleSide, depthWrite: false }));
  visiere.renderOrder = 2; tenue.add(visiere);
  window.__chandail = { ms, sommets, triangles, pieces: tenue.children.length, logos: IMG.base.filter((im, i) => im && !LOGOS.anciens[i].devantSeul).length + (ch ? 1 : 0) + (lnh ? 1 : 0) };
  $('charge').classList.add('fini');
  document.documentElement.dataset.chandail = 'pret';
}
window.__zone = (x, y) => zoneSous(x, y);   // pour les essais
window.__cam = a => { ctl.autoRotate = false; anim = null; cam.position.set(a[0], a[1], a[2]); ctl.target.set(a[3], a[4], a[5]); };   // pour les essais
taille();
choisirMode(perso.mode || 'complet', false);
requestAnimationFrame(boucle);
construire();
})();
