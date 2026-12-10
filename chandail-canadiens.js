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
  ],
};
const charger = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i.naturalWidth ? i : null); i.onerror = () => ok(null); i.src = src; });

/* ---------- atlas : couleurs (tAtlas) et relief (tRelief : gris = hauteur, une couche de sergé = 85) ---------- */
const AT = 2048;
const ZONES = {   // [x, y, l, h] en pixels, et hauteur réelle en m
  habs: [0, 0, 2048, 512, 0.15],
  nom: [0, 512, 2048, 256, 0.095],
  num: [0, 768, 1024, 768, 0.40],
  numM: [1024, 1280, 512, 256, 0.085],
  lnh: [0, 1920, 128, 128, 0.03],
  ch: [1024, 768, 512, 512, 0.10],
  tag: [1536, 768, 512, 256, 0.035],
  v0: [0, 1536, 512, 384, 0.07], v1: [512, 1536, 512, 384, 0.07], v2: [1024, 1536, 512, 384, 0.07], v3: [1536, 1536, 512, 384, 0.07], v4: [1536, 1024, 512, 384, 0.07],
};
const COUL = { noir: '#040505', bleu: '#192168', blanc: '#f2f2ee', rouge: '#af1e2d' };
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
// logo brodé : l'image ajustée dans sa zone, et sa forme en gris dans le relief ; contour = bordure brodée blanche (px)
function imageDans(g, r, img, x, y, l, h, haut, marge = 0.06, contour = 0) {
  const k = Math.min(l * (1 - 2 * marge) / img.naturalWidth, h * (1 - 2 * marge) / img.naturalHeight);
  const w = img.naturalWidth * k, hh = img.naturalHeight * k, px = x + (l - w) / 2, py = y + (h - hh) / 2;
  const forme = silhouette(img, w, hh, `rgb(${haut},${haut},${haut})`);
  if (contour) {
    const blanc = silhouette(img, w, hh, COUL.blanc), gris = silhouette(img, w, hh, `rgb(${haut * 0.75},${haut * 0.75},${haut * 0.75})`);
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2, dx = Math.cos(a) * contour, dy = Math.sin(a) * contour;
      g.drawImage(blanc, px + dx, py + dy);
      r.save(); r.globalCompositeOperation = 'lighten'; r.drawImage(gris, px + dx, py + dy); r.restore();
    }
  }
  g.imageSmoothingQuality = 'high'; g.drawImage(img, px, py, w, hh);
  r.save(); r.globalCompositeOperation = 'lighten'; r.drawImage(forme, px, py); r.restore();
}
function dessinerAtlas(cv, rv, nom, num, img) {
  const g = cv.getContext('2d'), r = rv.getContext('2d');
  g.clearRect(0, 0, AT, AT); r.fillStyle = '#000'; r.fillRect(0, 0, AT, AT);
  // HABS : grosses lettres de sergé noir (trait épaissi de 8 % de la taille), 12,5 cm de haut dans la bande de 15,
  // cousues au point zigzag, avec leur ombre sur la bande
  { const [x, y, l, h, m] = ZONES.habs, cap = 0.142 / m * h, EP = 0.08;
    for (const c of [g, r]) { c.save(); c.beginPath(); c.rect(x, y, l, h); c.clip(); }
    g.font = `400px ${ATHL}`; const me = g.measureText('HABS'), hc = (me.actualBoundingBoxAscent + me.actualBoundingBoxDescent) || 290;
    const taille = cap / (hc / 400 + EP);
    g.font = `${taille}px ${ATHL}`; const sx = Math.min(1, l * 0.9 / (g.measureText('HABS').width + taille * EP * 4));
    couche(g, r, (c, col) => { const fin = texte(c, 'HABS', taille, x + l / 2, y + h / 2, sx); c.lineJoin = 'round'; c.lineWidth = taille * EP; c.strokeStyle = col; c.strokeText('HABS', 0, 0); c.fillStyle = col; c.fillText('HABS', 0, 0); fin(); }, '#030304', 120, 14, 2);
    g.restore(); r.restore(); }
  // nom : sergé blanc
  { const [x, y, l, h, m] = ZONES.nom, t = (nom || '').toUpperCase();   // 7 cm de corps (capitales d'environ 5 cm), au plus 46 cm de large
    if (t) { const taille = h * 0.74; g.font = `${taille}px ${ATHL}`; const sx = Math.min(1, Math.min(l * 0.96, 0.46 * h / m) / g.measureText(t).width);
      couche(g, r, (c, col) => { const fin = texte(c, t, taille, x + l / 2, y + h / 2, sx); c.fillStyle = col; c.fillText(t, 0, 0); fin(); }, COUL.blanc, 85, 8); } }
  // numéros : sergé noir sur une couche rouge qui déborde (le contour), cousus au zigzag
  numero(g, r, ZONES.num, String(num ?? ''), -0.018, 0.345);           // dos : 34,5 cm de haut, jusqu'à 1 cm du bas de la bande, chiffres rapprochés de 1,8 cm
  numero(g, r, ZONES.numM, String(num ?? ''), 0);                 // manches
  // CH des épaules : écusson brodé
  { const [x, y, l] = ZONES.ch; if (img.ch) imageDans(g, r, img.ch, x, y, l, l, 120); }
  // étiquette tissée du bas : petit CH et la taille, 54
  { const [x, y, l, h] = ZONES.tag, m = 14;
    couche(g, r, (c, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x + m, y + m, l - 2 * m, h - 2 * m, 16); c.fill(); }, '#1c1d21', 45);
    g.strokeStyle = '#cfcfca'; g.lineWidth = 5; g.setLineDash([12, 9]); g.beginPath(); g.roundRect(x + m + 14, y + m + 14, l - 2 * m - 28, h - 2 * m - 28, 10); g.stroke(); g.setLineDash([]);
    if (img.ch) imageDans(g, r, img.ch, x + 44, y + 44, h - 88, h - 88, 30, 0);
    g.fillStyle = COUL.blanc; g.font = `${h * 0.4}px ${ATHL}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('54', x + l * 0.7, y + h * 0.53); }
  // écusson de la LNH, au bas du V du col
  { const [x, y, l, h] = ZONES.lnh; if (img.lnh) imageDans(g, r, img.lnh, x, y, l, h, 110, 0.02); }
  // anciens logos : écussons brodés
  img.anciens.forEach((im, i) => { const [x, y, l, h] = ZONES['v' + i]; imageDans(g, r, im, x, y, l, h, 120, 0.05, 7); });
}
const Y_NUM = 0.5325;                                            // centre du numéro du dos : de 0,36 (1 cm au-dessus du bas de la bande, 0,35 à 0,50) à 0,705
function numero(g, r, Z, t, ecart, hautM) {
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
  couche(g, r, lettre(ep), COUL.rouge, 85, Math.round(ep * 0.5));
  couche(g, r, lettre(0), '#030304');
}
const rectUV = k => { const [x, y, l, h] = ZONES[k]; return new THREE.Vector4(x / AT, 1 - (y + h) / AT, l / AT, h / AT); };
const tailleM = (k, haut) => { const [, , l, h, m] = ZONES[k]; const H = haut || m; return new THREE.Vector2(H * l / h, H); };

/* ---------- nuanceur ---------- */
const lin = h => { const c = new THREE.Color(h).convertSRGBToLinear(); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
const f4 = x => (+x).toFixed(4);
const GLSL = () => `
uniform sampler2D tAtlas, tRelief;
uniform vec4 rHabs, rNom, rNum, rNumM, rLnh, rCH, rTag, rV0, rV1, rV2, rV3, rV4;
uniform vec2 sHabs, sNom, sNum, sNumM, sCH, sTag, sV, sLnh;
uniform float yLogos, pasLogos;
uniform float nV;
varying vec3 vPosO; varying vec3 vNorO; varying float vAO;
const vec3 cNoir = ${lin(COUL.noir)}, cBleu = ${lin(COUL.bleu)}, cBlanc = ${lin(COUL.blanc)}, cRouge = ${lin(COUL.rouge)}, cDedans = ${lin('#0a0b0c')};
const float PI = 3.14159265;
float gH = 0.0, gBrille = 0.0, gAA = 1e-4;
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
void decal(inout vec3 col, vec2 uv, vec4 r, vec2 tm, float brode) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return;
  vec2 a = r.xy + uv * r.zw;
  vec4 c = texture2D(tAtlas, a); c.rgb = pow(c.rgb, vec3(2.2));
  float h = texture2D(tRelief, a).r;
  vec2 e = vec2(1.6 / ${AT}.0, 0.0);
  float gx = texture2D(tRelief, a + e.xy).r - texture2D(tRelief, a - e.xy).r;
  float gy = texture2D(tRelief, a + e.yx).r - texture2D(tRelief, a - e.yx).r;
  float bord = clamp(length(vec2(gx, gy)) * 2.8, 0.0, 1.0);
  vec2 m = uv * tm;                                             // position en mètres dans la pièce
  col = mix(col, c.rgb, c.a);
  if (brode > 0.5) {                                            // broderie au point plat : fils parallèles et brillants
    float satin = 0.5 + 0.5 * sin((m.x * 0.55 + m.y) * 2.0 * PI / 0.0009);
    col *= mix(1.0, 0.84 + 0.28 * satin, c.a);
    gH += c.a * 0.0007 + c.a * satin * 0.00012;
    gBrille = max(gBrille, c.a);
    col = mix(col, col * 0.72, bord * 0.5);                     // bourdon du contour
  } else {                                                      // sergé : couches de 1 mm, bord arrondi, cousues au point zigzag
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
vec3 tricolore(float h, float bas, float haut, float w) {
  float e = (haut - bas) / 3.0;
  vec3 c = mix(cRouge, cBlanc, smoothstep(bas + e - w, bas + e + w, h));
  return mix(c, cBleu, smoothstep(bas + 2.0 * e - w, bas + 2.0 * e + w, h));
}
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
    // bande de poitrine : trois panneaux cousus
    col = mix(col, tricolore(p.y, ${f4(BANDE.bas)}, ${f4(BANDE.haut)}, w), bandes(p.y, ${f4(BANDE.bas)}, ${f4(BANDE.haut)}, w));
    float e = ${f4((BANDE.haut - BANDE.bas) / 3)};
    for (int i = 0; i < 4; i++) couture(col, p.y - (${f4(BANDE.bas)} + float(i) * e), autour, 0.0);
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
      if (dm2 < 0.0) { col *= 0.92; gH += 0.0007 * smoothstep(0.0, -0.0015, dm2); }
      couture(col, dm2 + 0.0026, p.x + p.y, 0.0);
      decal(col, vec2(p.x / sLnh.x + 0.5, (p.y - ${f4(COL.yV - 0.0165)}) / sLnh.y + 0.5), rLnh, sLnh, 1.0);
    }
    if (p.z > 0.0) {
      decal(col, vec2(p.x / sHabs.x + 0.5, (p.y - ${f4((BANDE.bas + BANDE.haut) / 2)}) / sHabs.y + 0.5), rHabs, sHabs, 0.0);
      decal(col, vec2((p.x - 0.19) / sTag.x + 0.5, (p.y - 0.062) / sTag.y + 0.5), rTag, sTag, 0.0);
    } else {
      decal(col, vec2(-p.x / sNom.x + 0.5, (p.y - 0.758) / sNom.y + 0.5), rNom, sNom, 0.0);
      decal(col, vec2(-p.x / sNum.x + 0.5, (p.y - ${f4(Y_NUM)}) / sNum.y + 0.5), rNum, sNum, 0.0);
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
    col = mix(col, tricolore(-t, -${f4(BANDE_MANCHE.a)}, -${f4(BANDE_MANCHE.de)}, wt), bandes(t, ${f4(BANDE_MANCHE.de)}, ${f4(BANDE_MANCHE.a)}, wt));
    float e = ${f4((BANDE_MANCHE.a - BANDE_MANCHE.de) / 3)};
    for (int i = 0; i < 4; i++) couture(col, t - (${f4(BANDE_MANCHE.de)} + float(i) * e), ang, 0.0);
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
ctl.enablePan = false; ctl.minDistance = 0.35; ctl.maxDistance = 6;
ctl.minPolarAngle = 0.25; ctl.maxPolarAngle = Math.PI * 0.62;
ctl.autoRotate = !DOUX; ctl.autoRotateSpeed = 1.4;

// éclairage de studio : grande lumière chaude en haut à droite, contre-jour froid, débouchage à gauche
const cle = new THREE.DirectionalLight(0xfff4e8, 1.7);
cle.position.set(1.5, 2.7, 2.1); cle.castShadow = true;
cle.shadow.mapSize.set(2048, 2048); cle.shadow.bias = -0.0004; cle.shadow.normalBias = 0.012;
Object.assign(cle.shadow.camera, { left: -1.1, right: 1.1, top: 1.2, bottom: -0.6, near: 0.5, far: 6 });
scene.add(cle);
const contre = new THREE.DirectionalLight(0xc4d6ff, 1.1); contre.position.set(-1.9, 1.5, -2.3); scene.add(contre);
const lateral = new THREE.DirectionalLight(0xffffff, 0.35); lateral.position.set(-2.4, 0.6, 1.2); scene.add(lateral);
scene.add(new THREE.HemisphereLight(0xffffff, 0x2c3036, 0.3));
const sol = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.24 }));
sol.rotation.x = -Math.PI / 2; sol.position.y = -0.24; sol.receiveShadow = true; scene.add(sol);

const groupe = new THREE.Group(); scene.add(groupe);
const atlasCv = document.createElement('canvas'), reliefCv = document.createElement('canvas');
atlasCv.width = atlasCv.height = reliefCv.width = reliefCv.height = AT;
const atlas = new THREE.CanvasTexture(atlasCv), relief = new THREE.CanvasTexture(reliefCv);
atlas.anisotropy = relief.anisotropy = Math.min(8, rendu.capabilities.getMaxAnisotropy());
const U = {
  tAtlas: { value: atlas }, tRelief: { value: relief }, nV: { value: 0 },
  rHabs: { value: rectUV('habs') }, rNom: { value: rectUV('nom') }, rNum: { value: rectUV('num') }, rNumM: { value: rectUV('numM') }, rLnh: { value: rectUV('lnh') }, rCH: { value: rectUV('ch') }, rTag: { value: rectUV('tag') },
  rV0: { value: rectUV('v0') }, rV1: { value: rectUV('v1') }, rV2: { value: rectUV('v2') }, rV3: { value: rectUV('v3') }, rV4: { value: rectUV('v4') },
  sHabs: { value: tailleM('habs') }, sNom: { value: tailleM('nom') }, sNum: { value: tailleM('num') }, sNumM: { value: tailleM('numM') }, sLnh: { value: tailleM('lnh', 0.03) }, yLogos: { value: 0.255 }, pasLogos: { value: 0.097 },
  sCH: { value: tailleM('ch') }, sTag: { value: tailleM('tag') }, sV: { value: tailleM('v0') },
};

const tissu = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0, sheen: 0.24, sheenRoughness: 0.55, sheenColor: new THREE.Color(0x32363c).convertSRGBToLinear(), specularIntensity: 0.6, envMapIntensity: 0.25, side: THREE.DoubleSide });
tissu.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, U);
  sh.vertexShader = 'attribute float ao; varying vec3 vPosO; varying vec3 vNorO; varying float vAO;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPosO = position; vNorO = normal; vAO = ao;');
  sh.fragmentShader = GLSL() + sh.fragmentShader
    .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (ouvert(vPosO)) discard;')
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = gl_FrontFacing ? chandail(vPosO, normalize(vNorO)) : cDedans;')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.42, gBrille);')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float hm = maille(vPosO) * 0.00042 + gH; normal = bosseNormale(-vViewPosition, normal, vec2(dFdx(hm), dFdy(hm)), faceDirection); }')
    .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float o = gl_FrontFacing ? vAO : vAO * 0.6; reflectedLight.indirectDiffuse *= o; reflectedLight.indirectSpecular *= o; reflectedLight.directDiffuse *= mix(1.0, o, 0.55); reflectedLight.directSpecular *= o; }');
};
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
    sh.uniforms.tRuban = { value: tRuban };
    sh.vertexShader = 'attribute vec4 bd; varying vec4 vBd; varying vec3 vPosB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBd = bd; vPosB = position;');
    sh.fragmentShader = `uniform sampler2D tRuban; varying vec4 vBd; varying vec3 vPosB; float hB = 0.0, lisseB = 0.0;
      const vec3 cNoirB = ${lin(COUL.noir)}, cBleuB = ${lin(COUL.bleu)}, cBlancB = ${lin(COUL.blanc)}, cRougeB = ${lin(COUL.rouge)};
      float ligneB(float o, float a, float aa) { return 1.0 - smoothstep(0.00028, 0.00028 + aa, abs(o - a)); }
      vec3 bande() {
        vec3 c = cNoirB; float u = vBd.x, o = vBd.y, w = vBd.z, dessus = step(0.5, vBd.w);
        float aa = max(fwidth(o), 2e-5), pts = step(0.32, fract(u / 0.0034));
        ${type === 'col' ? `
        float cote = 0.5 + 0.5 * cos(6.2832 * u / 0.0026), net = 1.0 - smoothstep(0.4, 1.2, fwidth(u) / 0.0026);
        if (dessus > 0.5 && vPosB.z < 0.0 && abs(vPosB.x) < 0.016) {            // bande tricolore au centre du dos
          c = vPosB.x > 0.0053 ? cBleuB : vPosB.x < -0.0053 ? cRougeB : cBlancB;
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
const VUES = { face: [0, 0.55, 2.5], dos: [0, 0.55, -2.5], profil: [2.5, 0.55, 0.15], col: [0.16, 0.98, 0.78] };
let anim = null, recul = 1;
function allerA(nomVue) {
  document.querySelectorAll('.vues button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vue === nomVue)));
  if (nomVue === 'tourne') { ctl.autoRotate = true; anim = null; return; }
  ctl.autoRotate = false;
  const cible0 = ctl.target.clone(), cible1 = new THREE.Vector3(0, nomVue === 'col' ? 0.79 : 0.41, 0);
  const k = nomVue === 'col' ? Math.min(recul, 1.25) : recul;
  const de = cam.position.clone().sub(cible0), a = new THREE.Vector3(...VUES[nomVue]).sub(cible1).multiplyScalar(k), t0 = performance.now(), dur = DOUX ? 1 : 900;
  const sph0 = new THREE.Spherical().setFromVector3(de), sph1 = new THREE.Spherical().setFromVector3(a);
  let dth = sph1.theta - sph0.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
  anim = now => {
    const u = Math.min(1, (now - t0) / dur), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    ctl.target.lerpVectors(cible0, cible1, e);
    cam.position.setFromSpherical(new THREE.Spherical(sph0.radius + (sph1.radius - sph0.radius) * e, sph0.phi + (sph1.phi - sph0.phi) * e, sph0.theta + dth * e)).add(ctl.target);
    if (u >= 1) anim = null;
  };
}
document.querySelectorAll('.vues button').forEach(b => b.addEventListener('click', () => allerA(b.dataset.vue)));
cv.addEventListener('pointerdown', () => { if (ctl.autoRotate) { ctl.autoRotate = false; document.querySelector('[data-vue="tourne"]').setAttribute('aria-pressed', 'false'); } anim = null; });

/* ---------- personnalisation ---------- */
const PREF = 'chandailHabs';
let perso = { nom: 'VEILLEUX', num: '96' }, IMG = { ch: null, anciens: [] };
try { perso = { ...perso, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; } catch (e) {}
$('nom').value = perso.nom; $('numero').value = perso.num;
let attente = 0;
const redessiner = () => {
  dessinerAtlas(atlasCv, reliefCv, perso.nom, perso.num, IMG); atlas.needsUpdate = relief.needsUpdate = true;
};
function majLettrage() {
  perso.nom = $('nom').value.replace(/[^\p{L} .'-]/gu, '').toUpperCase().slice(0, 14);
  perso.num = $('numero').value.replace(/\D/g, '').slice(0, 2);
  try { localStorage.setItem(PREF, JSON.stringify(perso)); } catch (e) {}
  redessiner();
}
['nom', 'numero'].forEach(id => $(id).addEventListener('input', () => { clearTimeout(attente); attente = setTimeout(majLettrage, 120); }));

/* ---------- taille et boucle ---------- */
function taille() {
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  rendu.setSize(w, h, false); cam.aspect = w / h;
  const r = Math.max(1, 1.45 / Math.max(cam.aspect, 0.4)) * (cam.aspect < 1 ? 0.92 : 1);   // écran en hauteur : on recule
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
function forme(pas) {
  const direct = () => { const t0 = performance.now(), m = F.mailler(pas), b = F.bordures(); return { m, b, ms: Math.round(performance.now() - t0) }; };
  return new Promise(ok => {
    try {
      const w = new Worker(document.querySelector('script[src^="chandail-forme.js"]').getAttribute('src'));
      w.onmessage = e => { ok(e.data); w.terminate(); };
      w.onerror = e => { e.preventDefault(); w.terminate(); ok(null); };
      w.postMessage({ pas });
    } catch (e) { ok(null); }
  }).then(r => r || direct());
}
const v3 = a => new THREE.Vector3(a[0], a[1], a[2]);
async function construire() {
  const calcul = forme(TEL ? 0.0075 : 0.006);
  const imgs = await Promise.all([charger(LOGOS.ch), charger(LOGOS.lnh), ...LOGOS.anciens.map(l => charger(l.src))]);
  const [ch, lnh, ...anciens] = imgs;
  try { await Promise.race([document.fonts.load(`400px ${ATHL}`), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
  IMG = { ch, lnh, anciens: anciens.filter(Boolean) };
  dessinerRuban(ch);
  U.nV.value = IMG.anciens.length;
  redessiner();
  $('logos').innerHTML = LOGOS.anciens.map((l, i) => anciens[i] ? `<figure><img src="${l.src}" alt="Logo ${l.an}"><figcaption><b>${l.an}</b>${l.nom}</figcaption></figure>` : '').join('');
  const { m, b, ms } = await calcul;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3));
  geo.setAttribute('ao', new THREE.BufferAttribute(m.ao, 1));
  geo.setIndex(new THREE.BufferAttribute(m.tri, 1));
  const maillage = new THREE.Mesh(geo, tissu);
  maillage.castShadow = true; maillage.receiveShadow = true;
  groupe.add(maillage);
  for (const bande of b.bandes) {
    const m2 = new THREE.Mesh(geoBande(bande), MAT_BANDE[bande.type]);
    m2.castShadow = true; m2.receiveShadow = true; groupe.add(m2);
  }
  window.__chandail = { ms, sommets: m.pos.length / 3, triangles: m.tri.length / 3, logos: IMG.anciens.length + (ch ? 1 : 0) + (lnh ? 1 : 0) };
  $('charge').classList.add('fini');
  document.documentElement.dataset.chandail = 'pret';
}
taille();
requestAnimationFrame(boucle);
construire();
})();
