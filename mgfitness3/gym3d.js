/* MGFitness — la salle en 3D : modèles des appareils, visite au défilement et mode Explorer.
   Tout est dessiné à partir de plan.js (PROVISOIRE : placement extrapolé d'une photo de la salle).
   Three.js r147 (CDN avec SRI), OrbitControls et RoomEnvironment. */
(() => {
  'use strict';
  const P = window.MGF_PLAN, hote = document.getElementById('scene3d'), racine = document.documentElement;
  if (!P || !hote) return;
  const doux = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const souris = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const echec = raison => { racine.classList.add('sans3d'); racine.dataset.gym3d = 'echec'; console.warn('Salle 3D indisponible :', raison); };
  if (!window.THREE || !THREE.OrbitControls) return echec('Three.js non chargé');
  const T = THREE;
  if (T.ColorManagement) T.ColorManagement.legacyMode = false;   // couleurs du logo exactes (sRGB → linéaire)
  let rendu;
  try { rendu = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return echec('WebGL'); }
  try {   // toute erreur de construction : la page garde la photo de la salle (voir la fin du fichier)

  /* ---------- outils ---------- */
  const Q = Math.PI / 2, rad = d => d * Math.PI / 180;
  const borne = (v, a, b) => Math.min(b, Math.max(a, v));
  const lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const sortie3 = k => 1 - Math.pow(1 - k, 3);
  const dosSortie = k => { const c = 1.45; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  const entreeSortie = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const ecartAngle = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; return d; };
  let graine = 11; const alea = () => (graine = graine * 16807 % 2147483647) / 2147483647;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const infoType = m => P.types[m.type] || { nom: m.type, texte: '', tags: [] };

  /* ---------- rendu ---------- */
  const petit = matchMedia('(max-width: 760px)').matches;
  rendu.setPixelRatio(Math.min(devicePixelRatio || 1, petit ? 1.6 : 2));
  rendu.outputEncoding = T.sRGBEncoding;
  rendu.toneMapping = T.ACESFilmicToneMapping;
  rendu.toneMappingExposure = 1.08;
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = T.PCFSoftShadowMap;
  rendu.shadowMap.autoUpdate = false;           // scène fixe : l'ombre est recalculée seulement quand quelque chose bouge
  rendu.setClearColor(0x000000, 0);
  const toileGL = rendu.domElement;
  toileGL.setAttribute('aria-hidden', 'true');
  hote.prepend(toileGL);
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(40, 1, 0.1, 400);
  if (T.RoomEnvironment) { const pm = new T.PMREMGenerator(rendu); scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; pm.dispose(); }
  const aniso = Math.min(8, rendu.capabilities.getMaxAnisotropy());

  /* ---------- textures dessinées ---------- */
  const toile = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const tex = (c, rx, ry) => { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = aniso; if (rx) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); } return t; };
  const arrondi = (x, a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
  const S = P.salle, H = S.hauteur, EP = 0.16;

  // sol en caoutchouc : dalles de 1 m, mouchetures dont quelques-unes violettes
  const texCaoutchouc = (() => { const [c, x] = toile(512, 512); x.fillStyle = '#1d1c22'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { const v = alea(), s = 1 + alea() * 2.2; x.fillStyle = v < 0.025 ? 'rgba(175,95,255,.75)' : v < 0.45 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.35)'; x.fillRect(alea() * 512, alea() * 512, s, s); }
    x.strokeStyle = 'rgba(0,0,0,.8)'; x.lineWidth = 4; x.strokeRect(0, 0, 512, 512);
    return tex(c, S.x1 - S.x0, S.z1 - S.zFond); })();
  // vinyle gris des pièces du fond : lattes de 2 m
  const texVinyle = (() => { const [c, x] = toile(512, 512);
    for (let r = 0; r < 4; r++) for (let k = -1; k < 2; k++) { const y = r * 128, x0 = k * 512 + (r % 2) * 256; x.fillStyle = `hsl(250, 6%, ${46 + alea() * 8}%)`; x.fillRect(x0, y, 512, 128); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 2; x.strokeRect(x0, y, 512, 128); }
    return tex(c, (S.x1 - S.x0) / 2, (S.zFond - S.z0) / 2); })();
  // gazon synthétique : bandes de tonte, lignes blanches, MGF au milieu
  const texGazon = (() => { const [c, x] = toile(1024, 342);
    for (let i = 0; i < 13; i++) { x.fillStyle = i % 2 ? '#1f402e' : '#244a38'; x.fillRect(i * 1024 / 13, 0, 1024 / 13 + 1, 342); }
    for (let i = 0; i < 14000; i++) { x.fillStyle = alea() < 0.5 ? 'rgba(0,0,0,.2)' : 'rgba(130,210,150,.1)'; x.fillRect(alea() * 1024, alea() * 342, 1.5, 3); }
    x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(0, 8, 1024, 7); x.fillRect(0, 327, 1024, 7);
    for (let i = 1; i < 7; i++) x.fillRect(i * 1024 / 6.6 - 2, 30, 4, 282);
    x.font = 'italic 900 150px "Segoe UI", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,.55)'; x.fillText('MGF', 430, 176);
    return tex(c); })();
  // lueur ronde (halo du logo)
  const texLueur = (() => { const [c, x] = toile(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return tex(c); })();
  // grille de plan autour du bâtiment, qui s'efface au loin
  const texGrille = (() => { const n = petit ? 1024 : 2048, m = 80, px = n / m, [c, x] = toile(n, n);
    for (let i = 0; i <= m; i++) { const fort = i % 5 === 0, e = fort ? 2 : 1; x.fillStyle = fort ? 'rgba(170,100,255,.36)' : 'rgba(170,100,255,.15)'; x.fillRect(i * px - e / 2, 0, e, n); x.fillRect(0, i * px - e / 2, n, e); }
    x.globalCompositeOperation = 'destination-in'; const g = x.createRadialGradient(n / 2, n / 2, n * 0.1, n / 2, n / 2, n / 2); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n);
    return tex(c); })();
  // tableau blanc : l'entraînement du jour
  const texTableau = (() => { const [c, x] = toile(512, 340), main = '"Segoe Print", "Bradley Hand", "Marker Felt", "Comic Sans MS", cursive';
    x.fillStyle = '#f7f7fb'; x.fillRect(0, 0, 512, 340);
    x.fillStyle = '#6a1fd1'; x.font = `700 46px ${main}`; x.fillText('WOD', 26, 64);
    x.font = `600 26px ${main}`; x.fillText(['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][new Date().getDay()], 150, 62);
    x.fillStyle = '#26232e'; x.font = `500 25px ${main}`;
    ['5 rondes :', '• 10 swings KB', '• 12 sauts sur boîte', '• 200 m de tapis', '• 30 s de cordes'].forEach((l, i) => x.fillText(l, 30, 112 + i * 40));
    x.fillStyle = '#a23bff'; x.font = `700 26px ${main}`; x.fillText('Lâche pas !', 320, 312);
    return tex(c); })();
  // horloge numérique (heure de Montréal) et minuterie d'intervalles
  const [cHor, xHor] = toile(256, 92), texHorloge = tex(cHor);
  const dessinerHorloge = () => { const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montreal', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
    xHor.fillStyle = '#060508'; xHor.fillRect(0, 0, 256, 92); xHor.font = '700 70px "Courier New", monospace'; xHor.textAlign = 'center'; xHor.textBaseline = 'middle';
    xHor.fillStyle = '#ff4040'; xHor.shadowColor = '#ff2020'; xHor.shadowBlur = 14; xHor.fillText(f, 128, 50); xHor.shadowBlur = 0; texHorloge.needsUpdate = true; };
  const [cMin, xMin] = toile(256, 78), texMinuterie = tex(cMin);
  const dessinerMinuterie = () => { const s = Math.floor(Date.now() / 1000) % 60, travail = s < 45, reste = travail ? 45 - s : 60 - s, rond = 1 + Math.floor(Date.now() / 60000) % 8;
    xMin.fillStyle = '#060508'; xMin.fillRect(0, 0, 256, 78); xMin.textBaseline = 'middle'; xMin.fillStyle = travail ? '#c48bff' : '#3ddc84';
    xMin.font = '700 22px "Courier New", monospace'; xMin.textAlign = 'left'; xMin.fillText('R' + rond, 12, 40);
    xMin.font = '700 54px "Courier New", monospace'; xMin.textAlign = 'right'; xMin.shadowColor = xMin.fillStyle; xMin.shadowBlur = 12; xMin.fillText('00:' + String(reste).padStart(2, '0'), 246, 42); xMin.shadowBlur = 0;
    texMinuterie.needsUpdate = true; };
  dessinerHorloge(); dessinerMinuterie();
  // pictogramme des toilettes
  const texWC = (() => { const [c, x] = toile(128, 128); x.fillStyle = '#6a1fd1'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '800 50px "Segoe UI", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('WC', 64, 68); return tex(c); })();
  let logoPret = false; const logosEnAttente = [];
  const texLogo = new T.TextureLoader().load('mgf-logo.png', () => { logoPret = true; logosEnAttente.forEach(o => { o.visible = true; }); logosEnAttente.length = 0; });
  texLogo.encoding = T.sRGBEncoding; texLogo.anisotropy = aniso;
  const suivreLogo = o => { if (!logoPret) { o.visible = false; logosEnAttente.push(o); } return o; };
  const RATIO_LOGO = 813 / 202;

  /* ---------- matériaux ---------- */
  const std = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6, metalness: 0 }, o));
  const M = {
    cadre: std('#26252d', { metalness: 0.6, roughness: 0.42 }),
    cadre2: std('#57545f', { metalness: 0.5, roughness: 0.45 }),
    noir: std('#141318', { roughness: 0.82 }),
    caout: std('#0e0d12', { roughness: 0.95 }),
    chrome: std('#e4e4ec', { metalness: 1, roughness: 0.2 }),
    violet: std('#7b2ff2', { roughness: 0.38, metalness: 0.1, emissive: '#4a12a8', emissiveIntensity: 0.45 }),
    violetFonce: std('#4c16a8', { roughness: 0.55 }),
    coussin: std('#1c1a21', { roughness: 0.5 }),
    blanc: std('#f0eff5', { roughness: 0.55 }),
    bois: std('#c29669', { roughness: 0.72 }),
    gris: std('#5f5c69', { roughness: 0.7 }),
    mousse: std('#2c2a32', { roughness: 0.92 }),
    ecran: std('#08070c', { emissive: '#9a5cff', emissiveIntensity: 1.25, roughness: 0.25 }),
    rouge: std('#d23b3b', { roughness: 0.7 }), bleu: std('#2c5fd3', { roughness: 0.7 }), jaune: std('#e5b43a', { roughness: 0.7 }), vert: std('#2e9a58', { roughness: 0.7 }),
    plante: std('#2f7d48', { roughness: 0.8 }),
    miroir: std('#d3dbee', { metalness: 1, roughness: 0.05, envMapIntensity: 1.4 }),
    verre: new T.MeshStandardMaterial({ color: '#b8cbf0', transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.3, depthWrite: false }),
    mur: std('#dddae4', { roughness: 0.92 }),
    murSombre: std('#1c1b22', { roughness: 0.85 }),
    plinthe: std('#2b2933', { roughness: 0.6 }),
  };
  const LED_ON = new T.Color('#b977ff'), LED_OFF = new T.Color('#24113f');
  const matLed = new T.MeshBasicMaterial({ color: doux ? LED_OFF.clone() : LED_ON.clone(), toneMapped: false });
  const matLogo = new T.MeshBasicMaterial({ map: texLogo, transparent: true, toneMapped: false, opacity: doux ? 0.12 : 1 });
  const matHalo = new T.MeshBasicMaterial({ map: texLueur, color: '#8b3dff', transparent: true, opacity: doux ? 0 : 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });

  /* ---------- briques de construction ---------- */
  let CIBLE = null;
  const poser = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); CIBLE.add(o); return o; };
  const bx = (w, h, d, m, x, y, z, rx, ry, rz) => poser(new T.Mesh(new T.BoxGeometry(w, h, d), m), x, y, z, rx, ry, rz);
  const cy = (r1, r2, h, m, x, y, z, rx, ry, rz, seg = 16) => poser(new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg), m), x, y, z, rx, ry, rz);
  const sp = (r, m, x, y, z, seg = 16) => poser(new T.Mesh(new T.SphereGeometry(r, seg, Math.max(6, seg >> 1)), m), x, y, z);
  const to = (R, r, m, x, y, z, rx, ry, rz) => poser(new T.Mesh(new T.TorusGeometry(R, r, 8, 22), m), x, y, z, rx, ry, rz);
  const pl = (w, h, m, x, y, z, rx, ry, rz) => poser(new T.Mesh(new T.PlaneGeometry(w, h), m), x, y, z, rx, ry, rz);
  const HAUT = new T.Vector3(0, 1, 0);
  const br = (a, b, r, m, seg = 10) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), o = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), seg), m);
    o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(HAUT, d.normalize()); CIBLE.add(o); return o; };
  // coussin aux coins arrondis (extrusion biseautée)
  const pd = (w, h, d, r, m, x, y, z, rx, ry, rz) => {
    const b = Math.min(r, h / 2 - 0.002) * 0.6, lw = w / 2 - b, ld = d / 2 - b, rr = borne(r - b, 0.002, Math.min(lw, ld) - 0.001), s = new T.Shape();
    s.moveTo(-lw + rr, -ld); s.lineTo(lw - rr, -ld); s.quadraticCurveTo(lw, -ld, lw, -ld + rr); s.lineTo(lw, ld - rr); s.quadraticCurveTo(lw, ld, lw - rr, ld);
    s.lineTo(-lw + rr, ld); s.quadraticCurveTo(-lw, ld, -lw, ld - rr); s.lineTo(-lw, -ld + rr); s.quadraticCurveTo(-lw, -ld, -lw + rr, -ld);
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, h - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
    g.rotateX(-Q); g.translate(0, -(h - 2 * b) / 2, 0);
    return poser(new T.Mesh(g, m), x, y, z, rx, ry, rz);
  };
  const sous = (x, y, z, rx = 0, ry = 0, rz = 0) => poser(new T.Group(), x, y, z, rx, ry, rz);
  const dans = (g, f) => { const avant = CIBLE; CIBLE = g; f(); CIBLE = avant; };

  /* ---------- modèles des appareils (repère local : l'utilisateur regarde vers +z) ---------- */
  const MODELES = {
    rack(m) {
      const demi = !!m.demi, y0 = 0.037, Hr = 2.3;
      bx(2.4, 0.035, 2.4, M.caout, 0, 0.0175, 0.4); bx(1.05, 0.037, 2.4, M.bois, 0, 0.0185, 0.4);   // plateforme
      const zs = demi ? [0.15] : [0.45, -0.65];
      for (const z of zs) for (const x of [-0.55, 0.55]) bx(0.075, Hr, 0.075, M.cadre, x, y0 + Hr / 2, z);
      if (demi) {
        for (const x of [-0.55, 0.55]) bx(0.075, 0.075, 1.15, M.cadre, x, y0 + 0.0375, -0.38);
        bx(1.175, 0.075, 0.075, M.cadre, 0, y0 + Hr - 0.04, 0.15);
        cy(0.016, 0.016, 1.3, M.chrome, 0, Hr - 0.06, 0.24, 0, 0, Q, 10);
      } else {
        for (const z of zs) bx(1.175, 0.075, 0.075, M.cadre, 0, y0 + Hr - 0.04, z);
        for (const x of [-0.55, 0.55]) { bx(0.075, 0.075, 1.175, M.cadre, x, y0 + Hr - 0.04, -0.1); bx(0.075, 0.075, 1.175, M.cadre, x, y0 + 0.0375, -0.1); }
        cy(0.016, 0.016, 1.3, M.chrome, 0, Hr - 0.09, 0.53, 0, 0, Q, 10);
        for (const x of [-0.5, 0.5]) cy(0.022, 0.022, 1.2, M.chrome, x, 0.72, -0.1, Q, 0, 0, 10);   // barres de sécurité
      }
      const zf = zs[0];
      for (const x of [-0.55, 0.55]) { bx(0.082, 0.26, 0.004, M.violet, x, 1.95, zf + 0.04); bx(0.07, 0.07, 0.12, M.noir, x, 1.4, zf + 0.09); }   // plaques violettes, crochets
      const yb = 1.47, zb = zf + 0.11;   // barre olympique sur les crochets, manchons violets comme sur la photo
      cy(0.014, 0.014, 1.31, M.chrome, 0, yb, zb, 0, 0, Q, 10);
      for (const s of [-1, 1]) {
        cy(0.026, 0.026, 0.44, M.violet, s * 0.875, yb, zb, 0, 0, Q, 14);
        cy(0.04, 0.04, 0.03, M.chrome, s * 0.64, yb, zb, 0, 0, Q, 14);
        let x = 0.68;
        for (const c of m.disques || ['noir']) { const e = c === 'noir' ? 0.07 : 0.055; cy(0.225, 0.225, e, M[c], s * (x + e / 2), yb, zb, 0, 0, Q, 28); x += e + 0.004; }
        const zr = demi ? -0.8 : -0.65;   // cornes de rangement, avec des disques
        cy(0.025, 0.025, 0.32, M.chrome, s * 0.72, 0.262, zr, 0, 0, Q, 10);
        cy(0.225, 0.225, 0.07, M.noir, s * 0.7, 0.262, zr, 0, 0, Q, 28);
        cy(0.225, 0.225, 0.055, M[s < 0 ? 'bleu' : 'rouge'], s * 0.77, 0.262, zr, 0, 0, Q, 28);
      }
    },
    halteres(m) {
      const L = m.long || 2.4, lourd = !!m.lourd;
      for (const s of [-1, 1]) {
        br([s * L / 2, 0, 0.26], [s * L / 2, 0.32, 0.26], 0.025, M.cadre); br([s * L / 2, 0, -0.22], [s * L / 2, 0.88, -0.22], 0.025, M.cadre);
        bx(0.06, 0.04, 0.62, M.cadre, s * L / 2, 0.02, 0.02);
      }
      const rangs = lourd ? [[0.25, 0.2, 5, 0.095, 0.108], [0.52, 0.02, 5, 0.085, 0.1], [0.78, -0.16, 6, 0.07, 0.085]]
                          : [[0.25, 0.2, 6, 0.07, 0.08], [0.52, 0.02, 7, 0.058, 0.07], [0.78, -0.16, 8, 0.045, 0.058]];
      for (const [y, z, n, r0, r1] of rangs) {
        const ys = y - r1 - 0.015;
        bx(L, 0.025, 0.28, M.cadre, 0, ys, z, 0.22);
        for (const s of [-1, 1]) bx(0.05, 0.05, 0.3, M.cadre, s * L / 2, ys - 0.02, z);
        const pas = (L - 0.16) / (n * 2);
        for (let i = 0; i < n * 2; i++) {
          const r = r0 + (r1 - r0) * (Math.floor(i / 2) / Math.max(1, n - 1)), lt = 0.13 + r * 0.6, x = -L / 2 + 0.08 + pas * (i + 0.5);
          cy(0.016, 0.016, lt + 0.1, M.chrome, x, y - r1 + r, z, Q, 0, 0, 8);
          for (const c of [-1, 1]) cy(r, r, r * 1.1, M.noir, x, y - r1 + r, z + c * (lt / 2 + r * 0.55), Q, Math.PI / 6, 0, 6);
        }
      }
    },
    banc(m) {
      const a = rad(m.angle || 0);
      bx(0.08, 0.07, 1.2, M.cadre, 0, 0.12, 0);
      bx(0.5, 0.06, 0.08, M.cadre, 0, 0.04, 0.55); bx(0.5, 0.06, 0.08, M.cadre, 0, 0.04, -0.55);
      for (const s of [-1, 1]) cy(0.05, 0.05, 0.04, M.noir, s * 0.21, 0.05, 0.63, 0, 0, Q, 12);
      bx(0.06, 0.3, 0.06, M.cadre, 0, 0.28, 0.36);
      pd(0.3, 0.07, 0.36, 0.03, M.coussin, 0, 0.45, 0.38);
      bx(0.26, 0.012, 0.01, M.violet, 0, 0.45, 0.565);
      const hx = 0.47, hz = 0.18;
      pd(0.3, 0.07, 0.86, 0.03, M.coussin, 0, hx + Math.sin(a) * 0.43, hz - Math.cos(a) * 0.43, a);
      if (a > 0.01) br([0, 0.12, -0.3], [0, hx + Math.sin(a) * 0.32 - 0.05, hz - Math.cos(a) * 0.32], 0.022, M.cadre);
      cy(0.015, 0.015, 0.3, M.chrome, 0, 0.13, -0.66, 0, 0, Q, 8);
    },
    poulie() {
      bx(1.66, 0.04, 0.95, M.cadre, 0, 0.02, -0.05);
      for (const s of [-1, 1]) {
        const x = s * 0.66, xr = x - s * 0.2, yc = s < 0 ? 1.55 : 0.85;
        bx(0.34, 2.12, 0.44, M.cadre, x, 1.1, -0.16);
        bx(0.006, 1.5, 0.3, M.violet, x + s * 0.173, 1.2, -0.16);
        for (let i = 0; i < 12; i++) bx(0.2, 0.045, 0.1, i === 11 ? M.chrome : M.noir, x, 0.1 + i * 0.05, 0.1);
        for (const d of [-0.075, 0.075]) cy(0.008, 0.008, 1.95, M.chrome, x + d, 1.05, 0.1, 0, 0, 0, 6);
        cy(0.02, 0.02, 1.95, M.chrome, xr, 1.05, 0.13, 0, 0, 0, 8);
        bx(0.1, 0.16, 0.12, M.violet, xr, yc, 0.17);
        cy(0.045, 0.045, 0.03, M.noir, xr, yc - 0.11, 0.23, Q, 0, 0, 14);
        br([xr, yc - 0.14, 0.25], [xr - s * 0.05, yc - 0.48, 0.3], 0.005, M.noir, 4);
        to(0.05, 0.011, M.noir, xr - s * 0.05, yc - 0.53, 0.3, 0, Q, 0);
      }
      bx(1.66, 0.1, 0.12, M.cadre, 0, 2.17, -0.16);
      bx(1.0, 0.024, 0.005, M.violet, 0, 2.17, -0.098);
      cy(0.017, 0.017, 1.4, M.chrome, 0, 2.06, 0.18, 0, 0, Q, 10);
      for (const s of [-1, 1]) br([s * 0.55, 2.06, 0.18], [s * 0.66, 2.13, -0.05], 0.02, M.cadre);
    },
    tapis() {
      bx(0.86, 0.18, 1.95, M.cadre, 0, 0.11, -0.05);
      bx(0.56, 0.02, 1.6, M.caout, 0, 0.21, -0.15);
      for (const s of [-1, 1]) bx(0.14, 0.03, 1.62, M.cadre2, s * 0.35, 0.215, -0.15);
      pd(0.86, 0.24, 0.38, 0.05, M.cadre, 0, 0.2, 0.78);
      bx(0.5, 0.03, 0.005, M.violet, 0, 0.24, 0.972);
      for (const s of [-1, 1]) br([s * 0.38, 0.3, 0.8], [s * 0.36, 1.22, 0.7], 0.03, M.cadre);
      dans(sous(0, 1.29, 0.66, 0.5), () => { bx(0.78, 0.34, 0.09, M.cadre, 0, 0, 0); bx(0.44, 0.19, 0.008, M.ecran, 0, 0.02, -0.048); });
      for (const s of [-1, 1]) cy(0.017, 0.017, 0.55, M.chrome, s * 0.38, 1.0, 0.48, Q, 0, 0, 8);
    },
    velo() {
      for (const s of [-1, 1]) { cy(0.33, 0.33, 0.025, M.cadre, s * 0.13, 0.55, 0.42, 0, 0, Q, 28); to(0.33, 0.018, M.violet, s * 0.14, 0.55, 0.42, 0, Q, 0); }
      cy(0.31, 0.31, 0.24, M.gris, 0, 0.55, 0.42, 0, 0, Q, 24);
      bx(0.62, 0.05, 0.08, M.cadre, 0, 0.03, 0.52); bx(0.56, 0.05, 0.08, M.cadre, 0, 0.03, -0.58);
      br([0, 0.05, -0.58], [0, 0.5, 0.2], 0.04, M.cadre); br([0, 0.05, 0.52], [0, 0.4, 0.3], 0.035, M.cadre);
      br([0, 0.35, -0.22], [0, 0.86, -0.32], 0.03, M.cadre2);
      pd(0.26, 0.08, 0.32, 0.04, M.coussin, 0, 0.9, -0.33);
      for (const s of [-1, 1]) { br([s * 0.2, 0.52, 0.22], [s * 0.26, 1.22, -0.02], 0.022, M.cadre); cy(0.022, 0.022, 0.16, M.noir, s * 0.26, 1.25, -0.06, Q, 0, 0, 8); bx(0.1, 0.03, 0.06, M.noir, s * 0.17, 0.42, 0.05); }
      dans(sous(0, 1.06, 0.33, 0.45), () => { bx(0.24, 0.16, 0.05, M.cadre, 0, 0, 0); bx(0.17, 0.1, 0.006, M.ecran, 0, 0, -0.027); });
      br([0, 0.55, 0.42], [0, 1.0, 0.34], 0.02, M.cadre);
    },
    rameur() {
      bx(0.12, 0.05, 2.0, M.cadre2, 0, 0.38, -0.35);
      bx(0.08, 0.36, 0.08, M.cadre, 0, 0.18, -1.28); bx(0.45, 0.04, 0.1, M.cadre, 0, 0.02, -1.28);
      cy(0.26, 0.26, 0.2, M.noir, 0, 0.46, 0.86, 0, 0, Q, 28);
      for (const s of [-1, 1]) cy(0.262, 0.262, 0.012, M.violet, s * 0.1, 0.46, 0.86, 0, 0, Q, 28);
      bx(0.5, 0.04, 0.12, M.cadre, 0, 0.02, 0.95); br([0, 0.06, 0.95], [0, 0.4, 0.7], 0.04, M.cadre);
      pd(0.3, 0.06, 0.3, 0.03, M.coussin, 0, 0.45, -0.5);
      for (const s of [-1, 1]) bx(0.13, 0.02, 0.26, M.noir, s * 0.09, 0.47, 0.42, -0.7);
      br([0, 0.62, 0.86], [0, 1.0, 0.62], 0.015, M.cadre);
      dans(sous(0, 1.02, 0.6, 0.55), () => { bx(0.22, 0.17, 0.035, M.cadre, 0, 0, 0); bx(0.15, 0.1, 0.006, M.ecran, 0, 0, -0.02); });
      cy(0.014, 0.014, 0.5, M.chrome, 0, 0.55, 0.62, 0, 0, Q, 8);
    },
    skierg() {
      bx(0.9, 0.05, 1.2, M.cadre, 0, 0.025, 0); bx(0.6, 0.012, 0.7, M.caout, 0, 0.056, -0.1);
      bx(0.13, 2.0, 0.13, M.cadre, 0, 1.05, 0.42);
      cy(0.2, 0.2, 0.16, M.noir, 0, 1.92, 0.34, Q, 0, 0, 24); cy(0.202, 0.202, 0.01, M.violet, 0, 1.92, 0.255, Q, 0, 0, 24);
      dans(sous(0, 1.64, 0.33, -0.15), () => { bx(0.22, 0.17, 0.04, M.cadre, 0, 0, 0); bx(0.15, 0.1, 0.006, M.ecran, 0, 0, -0.023); });
      for (const s of [-1, 1]) { br([s * 0.08, 1.8, 0.3], [s * 0.14, 1.36, 0.22], 0.005, M.noir, 4); cy(0.018, 0.018, 0.16, M.noir, s * 0.14, 1.28, 0.22, 0, 0, 0, 8); }
    },
    casiers(m) {
      const L = m.long || 2.3, Hc = 1.8, D = 0.4, nc = 5, nr = 4;
      bx(L, 0.08, D, M.noir, 0, 0.04, 0);
      bx(L, Hc - 0.08, 0.02, M.violetFonce, 0, 0.08 + (Hc - 0.08) / 2, -D / 2 + 0.01);
      for (let i = 0; i <= nc; i++) bx(0.025, Hc - 0.08, D, M.blanc, -L / 2 + i * L / nc, 0.08 + (Hc - 0.08) / 2, 0);
      for (let j = 0; j <= nr; j++) bx(L, 0.025, D, M.blanc, 0, 0.08 + j * (Hc - 0.08) / nr, 0);
      const coul = [M.noir, M.gris, M.violet, M.bleu, M.coussin];
      for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) { if (alea() < 0.45) continue; const w = 0.18 + alea() * 0.14, h = 0.14 + alea() * 0.18;
        pd(w, h, 0.26, 0.04, coul[Math.floor(alea() * coul.length)], -L / 2 + (i + 0.5) * L / nc + (alea() - 0.5) * 0.08, 0.095 + j * (Hc - 0.08) / nr + h / 2, 0.02); }
    },
    banquette() {
      pd(1.6, 0.05, 0.38, 0.02, M.bois, 0, 0.45, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(0.05, 0.43, 0.05, M.cadre, sx * 0.72, 0.215, sz * 0.14);
      bx(1.5, 0.02, 0.3, M.cadre, 0, 0.12, 0);
      for (let i = 0; i < 3; i++) { const x = -0.5 + i * 0.5; pd(0.11, 0.09, 0.28, 0.04, i === 1 ? M.violet : M.blanc, x - 0.07, 0.175, 0); pd(0.11, 0.09, 0.28, 0.04, i === 1 ? M.violet : M.blanc, x + 0.07, 0.175, 0.02); }
    },
    comptoir() {
      bx(2.2, 1.0, 0.06, M.noir, 0, 0.5, 0.27);
      pl(1.15, 1.15 / RATIO_LOGO, matLogoComptoir, 0.05, 0.62, 0.302);
      bx(2.32, 0.045, 0.66, M.blanc, 0, 1.06, 0.05);
      for (const s of [-1, 1]) bx(0.06, 1.0, 0.6, M.noir, s * 1.09, 0.5, 0);
      bx(2.1, 0.03, 0.5, M.blanc, 0, 0.75, -0.12);
      bx(2.1, 0.74, 0.03, M.noir, 0, 0.37, -0.02);
      dans(sous(-0.35, 0.765, -0.1, 0, Math.PI, 0), () => { bx(0.07, 0.16, 0.05, M.cadre, 0, 0.08, 0.02); bx(0.52, 0.32, 0.03, M.cadre, 0, 0.3, 0); bx(0.48, 0.28, 0.004, M.ecran, 0, 0.3, 0.017); });
      bx(0.42, 0.015, 0.14, M.cadre2, -0.35, 0.775, -0.3);
      cy(0.2, 0.2, 0.05, M.coussin, 0.45, 0.66, -0.55, 0, 0, 0, 18); cy(0.025, 0.025, 0.6, M.chrome, 0.45, 0.33, -0.55, 0, 0, 0, 8); cy(0.2, 0.22, 0.03, M.cadre, 0.45, 0.015, -0.55, 0, 0, 0, 18);
      cy(0.2, 0.15, 0.42, M.blanc, -1.45, 0.21, 0.32, 0, 0, 0, 18);   // plante
      for (const [x, y, z, r] of [[-1.45, 0.62, 0.32, 0.2], [-1.53, 0.82, 0.27, 0.17], [-1.38, 0.95, 0.38, 0.14], [-1.47, 1.1, 0.3, 0.11]]) sp(r, M.plante, x, y, z, 12);
    },
    gazon(m) {
      const L = m.long, l = m.larg;
      pl(L, l, new T.MeshStandardMaterial({ map: texGazon, roughness: 0.95 }), 0, 0.012, 0, -Q);
      for (const s of [-1, 1]) bx(L + 0.04, 0.014, 0.03, M.noir, 0, 0.007, s * (l / 2 + 0.015));
    },
    traineau() {
      for (const s of [-1, 1]) bx(0.07, 0.05, 0.85, M.chrome, s * 0.26, 0.025, 0);
      bx(0.62, 0.035, 0.72, M.cadre, 0, 0.07, 0);
      cy(0.025, 0.025, 0.32, M.chrome, 0, 0.24, 0.06, 0, 0, 0, 10);
      cy(0.225, 0.225, 0.07, M.noir, 0, 0.125, 0.06, 0, 0, 0, 28); cy(0.225, 0.225, 0.05, M.rouge, 0, 0.19, 0.06, 0, 0, 0, 28);
      for (const s of [-1, 1]) { br([s * 0.24, 0.1, -0.3], [s * 0.3, 1.05, -0.62], 0.022, M.cadre); cy(0.026, 0.026, 0.16, M.noir, s * 0.3, 1.02, -0.61, 0.33, 0, 0, 10); }
    },
    cordes() {
      bx(0.12, 0.18, 0.1, M.cadre, 0, 0.35, 0.02);
      cy(0.045, 0.045, 0.14, M.chrome, 0, 0.35, 0.09, Q, 0, 0, 12);
      for (const s of [-1, 1]) {
        const pts = [];
        for (let i = 0; i <= 24; i++) { const k = i / 24; pts.push(new T.Vector3(s * (0.04 + k * 0.3) + Math.sin(k * 9 + s) * 0.11 * k, 0.03 + 0.31 * Math.max(0, 1 - k * 5), 0.12 + k * 2.55)); }
        CIBLE.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, 0.024, 6, false), M.noir));
        const f = pts[pts.length - 1];
        cy(0.029, 0.029, 0.2, M.violet, f.x, 0.031, f.z + 0.09, Q, 0, 0, 10);
      }
    },
    kettlebells() {
      for (const s of [-1, 1]) bx(0.05, 0.75, 0.42, M.cadre, s * 0.62, 0.375, 0);
      for (const y of [0.3, 0.7]) bx(1.25, 0.03, 0.42, M.cadre, 0, y, 0);
      const kb = (x, y, r, m) => { sp(r, m, x, y + r * 0.95, 0, 14); to(r * 0.62, r * 0.15, M.cadre2, x, y + r * 1.85, 0); cy(r * 0.6, r * 0.6, 0.02, m, x, y + 0.01, 0, 0, 0, 0, 12); };
      ['jaune', 'violet', 'vert', 'bleu', 'rouge'].forEach((c, i) => kb(-0.48 + i * 0.24, 0.715, 0.075 + i * 0.004, M[c]));
      [0.1, 0.105, 0.11, 0.12].forEach((r, i) => kb(-0.42 + i * 0.28, 0.315, r, i % 2 ? M.noir : M.violetFonce));
    },
    boites() {
      pd(0.9, 0.6, 0.75, 0.05, M.mousse, 0, 0.3, 0); bx(0.906, 0.05, 0.756, M.violet, 0, 0.45, 0);
      pd(0.76, 0.46, 0.6, 0.05, M.violetFonce, 0.95, 0.23, 0.1, 0, 0.3, 0);
      pd(0.6, 0.3, 0.5, 0.05, M.mousse, 0.05, 0.75, -0.02, 0, -0.2, 0);
    },
    bosu() {
      for (const [x, z] of [[0, 0], [0.62, 0.15]]) {
        const me = poser(new T.Mesh(new T.SphereGeometry(0.31, 24, 10, 0, 2 * Math.PI, 0, Math.PI / 2), M.violet), x, 0.035, z); me.scale.y = 0.6;
        cy(0.31, 0.31, 0.035, M.noir, x, 0.0175, z, 0, 0, 0, 24);
      }
    },
    medecine() {
      cy(0.26, 0.28, 0.04, M.cadre, 0, 0.02, 0, 0, 0, 0, 20); cy(0.028, 0.028, 1.3, M.cadre, 0, 0.67, 0, 0, 0, 0, 10);
      for (const [x, y, r, c] of [[0.21, 0.32, 0.12, 'noir'], [-0.2, 0.55, 0.11, 'violetFonce'], [0.19, 0.8, 0.1, 'gris'], [-0.18, 1.04, 0.095, 'noir'], [0.16, 1.24, 0.09, 'violet']]) {
        br([0, y - r - 0.02, 0], [x * 0.8, y - r * 0.8, 0], 0.012, M.cadre); sp(r, M[c], x, y, 0, 18);
      }
      sp(0.17, M.noir, 0.15, 0.17, 0.45, 18); sp(0.17, M.violetFonce, -0.26, 0.17, 0.48, 18);
    },
    matelas() {
      for (let i = 0; i < 7; i++) bx(0.62, 0.016, 1.45, i % 3 === 2 ? M.noir : M.violetFonce, (alea() - 0.5) * 0.04, 0.008 + i * 0.017, (alea() - 0.5) * 0.05, 0, (alea() - 0.5) * 0.06, 0);
      for (let i = 0; i < 3; i++) cy(0.075, 0.075, 0.45, i === 1 ? M.violet : M.noir, 0.55, 0.075, -0.4 + i * 0.18, 0, 0, Q, 14);
    },
    disques() {
      bx(0.62, 0.05, 0.62, M.cadre, 0, 0.025, 0); bx(0.08, 1.05, 0.08, M.cadre, 0, 0.55, 0);
      for (const s of [-1, 1]) { cy(0.025, 0.025, 0.36, M.chrome, s * 0.2, 0.28, 0, 0, 0, Q, 10); cy(0.025, 0.025, 0.3, M.chrome, s * 0.18, 0.8, 0, 0, 0, Q, 10); }
      const pile = (s, liste, y, r) => { let x = 0.08; for (const [c, e] of liste) { cy(r, r, e, M[c], s * (x + e / 2), y, 0, 0, 0, Q, 28); x += e + 0.006; } };
      pile(1, [['rouge', 0.065], ['rouge', 0.065], ['bleu', 0.055]], 0.28, 0.225);
      pile(-1, [['jaune', 0.045], ['jaune', 0.045], ['vert', 0.035], ['vert', 0.035]], 0.28, 0.225);
      pile(1, [['noir', 0.03], ['noir', 0.03], ['chrome', 0.02]], 0.8, 0.13);
      pile(-1, [['noir', 0.025], ['gris', 0.02], ['gris', 0.02]], 0.8, 0.1);
    },
    table() {
      pd(1.9, 0.09, 0.66, 0.04, M.violetFonce, 0, 0.7, 0); bx(1.8, 0.05, 0.56, M.cadre, 0, 0.63, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) cy(0.025, 0.025, 0.62, M.chrome, sx * 0.8, 0.31, sz * 0.24, 0, 0, 0, 10);
      pd(0.32, 0.06, 0.24, 0.03, M.blanc, -0.72, 0.775, 0);
    },
    bureau() {
      bx(1.4, 0.04, 0.7, M.blanc, 0, 0.74, 0);
      for (const s of [-1, 1]) bx(0.04, 0.72, 0.64, M.cadre, s * 0.67, 0.36, 0);
      bx(0.34, 0.016, 0.24, M.cadre2, -0.1, 0.768, 0.06);
      dans(sous(-0.1, 0.776, -0.06, -0.25), () => { bx(0.34, 0.22, 0.01, M.cadre2, 0, 0.11, 0); bx(0.3, 0.18, 0.002, M.ecran, 0, 0.11, 0.006); });
      cy(0.04, 0.035, 0.1, M.violet, 0.4, 0.81, 0.1, 0, 0, 0, 12);
      cy(0.08, 0.07, 0.14, M.blanc, -0.55, 0.83, -0.2, 0, 0, 0, 12); sp(0.1, M.plante, -0.55, 0.97, -0.2, 10);
      pd(0.48, 0.08, 0.46, 0.04, M.coussin, 0, 0.47, 0.56); pd(0.46, 0.5, 0.07, 0.04, M.coussin, 0, 0.8, 0.8, -0.1);
      cy(0.03, 0.03, 0.4, M.chrome, 0, 0.25, 0.56, 0, 0, 0, 8);
      for (let i = 0; i < 5; i++) { const a = i * 2 * Math.PI / 5; br([0, 0.06, 0.56], [Math.cos(a) * 0.3, 0.05, 0.56 + Math.sin(a) * 0.3], 0.02, M.cadre, 6); }
    },
    etageres() {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(0.035, 1.9, 0.035, M.cadre, sx * 0.88, 0.95, sz * 0.2);
      for (const y of [0.1, 0.6, 1.1, 1.6]) bx(1.8, 0.025, 0.44, M.cadre2, 0, y, 0);
      for (let i = 0; i < 5; i++) cy(0.075, 0.075, 0.42, i % 2 ? M.violet : M.noir, -0.7 + i * 0.17, 0.69, 0, Q, 0, 0, 14);
      for (let i = 0; i < 4; i++) to(0.12, 0.012, [M.violet, M.vert, M.jaune, M.rouge][i], -0.5 + i * 0.3, 1.125, 0, Q, 0, 0);
      for (let i = 0; i < 3; i++) pd(0.4, 0.28, 0.36, 0.03, i === 1 ? M.violetFonce : M.gris, -0.55 + i * 0.55, 1.755, 0);
      for (let i = 0; i < 4; i++) cy(0.07, 0.07, 0.62, i % 2 ? M.violetFonce : M.noir, -0.6 + i * 0.18, 0.43, 0.05, 0, 0, 0, 14);
    },
    toilette() {
      cy(0.17, 0.13, 0.4, M.blanc, 0, 0.2, 0.08, 0, 0, 0, 20); pd(0.38, 0.04, 0.46, 0.08, M.blanc, 0, 0.42, 0.06); pd(0.42, 0.36, 0.17, 0.03, M.blanc, 0, 0.62, -0.18);
    },
    lavabo() {
      pd(0.52, 0.14, 0.42, 0.04, M.blanc, 0, 0.84, 0.02); cy(0.08, 0.1, 0.76, M.blanc, 0, 0.38, -0.05, 0, 0, 0, 16);
      cy(0.012, 0.012, 0.14, M.chrome, 0, 0.98, -0.12, 0, 0, 0, 8); bx(0.03, 0.02, 0.1, M.chrome, 0, 1.04, -0.08);
      bx(0.5, 0.7, 0.015, M.miroir, 0, 1.55, -0.2);
    },
  };
  const matLogoComptoir = new T.MeshBasicMaterial({ map: texLogo, transparent: true, toneMapped: false });

  /* ---------- fusion des pièces d'un appareil, par matériau (beaucoup moins d'appels de dessin) ---------- */
  const fusion = gs => {
    let n = 0; gs.forEach(g => { n += g.attributes.position.count; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
    gs.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; g.dispose(); });
    const r = new T.BufferGeometry(); r.setAttribute('position', new T.BufferAttribute(pos, 3)); r.setAttribute('normal', new T.BufferAttribute(nor, 3));
    r.computeBoundingBox(); r.computeBoundingSphere(); return r;
  };
  const cuire = groupe => {
    groupe.updateMatrixWorld(true);
    const inv = groupe.matrixWorld.clone().invert(), parMat = new Map(), gardes = [], mm = new T.Matrix4();
    groupe.traverse(o => {
      if (!o.isMesh) return;
      mm.multiplyMatrices(inv, o.matrixWorld);
      if (o.material.map) { const g = o.geometry.clone(); g.applyMatrix4(mm); const me = new T.Mesh(g, o.material); if (o.material.map === texLogo) suivreLogo(me); gardes.push(me); return; }   // les pièces texturées restent à part
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(mm);
      if (!parMat.has(o.material)) parMat.set(o.material, []);
      parMat.get(o.material).push(g);
    });
    const objet = new T.Group(), mats = [];
    for (const [m, gs] of parMat) {
      const geo = fusion(gs), mc = m.clone(); mc.userData.e0 = mc.emissive.clone(); mc.userData.i0 = mc.emissiveIntensity; mc.userData.ecran = m === M.ecran; mats.push(mc);
      const me = new T.Mesh(geo, mc); me.castShadow = geo.boundingBox.max.y - geo.boundingBox.min.y > 0.06; me.receiveShadow = true; objet.add(me);
    }
    gardes.forEach(me => { me.receiveShadow = true; objet.add(me); });
    groupe.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    return { objet, mats };
  };

  /* ---------- la pièce : dalle, sols, grille de plan, logo au sol ---------- */
  CIBLE = scene;
  const cx0 = (S.x0 + S.x1) / 2, cz0 = (S.z0 + S.z1) / 2;
  bx(S.x1 - S.x0 + EP * 2, 0.3, S.z1 - S.z0 + EP * 2, std('#121017', { roughness: 0.9 }), cx0, -0.151, cz0);
  const sol = (x0, z0, x1, z1, map, rough) => { const me = pl(x1 - x0, z1 - z0, new T.MeshStandardMaterial({ map, roughness: rough }), (x0 + x1) / 2, 0, (z0 + z1) / 2, -Q); me.receiveShadow = true; return me; };
  sol(S.x0, S.zFond, S.x1, S.z1, texCaoutchouc, 0.9);
  sol(S.x0, S.z0, S.x1, S.zFond, texVinyle, 0.55);
  const grille = pl(80, 80, new T.MeshBasicMaterial({ map: texGrille, transparent: true, depthWrite: false }), cx0, -0.305, cz0, -Q); grille.renderOrder = -1;
  if (P.sol && P.sol.logo) { const lg = P.sol.logo; suivreLogo(pl(lg.larg, lg.larg / RATIO_LOGO, new T.MeshBasicMaterial({ map: texLogo, transparent: true, opacity: 0.17, depthWrite: false }), lg.x, 0.006, lg.z, -Q)); }

  /* ---------- murs (coupés quand ils cachent la vue) ---------- */
  const murs = new Map(), obstacles = [];
  const matsAccent = [M.mur, M.mur, M.mur, M.mur, M.murSombre, M.mur];
  P.murs.forEach((w, i) => {
    const [ax, az] = w.de, [bx2, bz] = w.a, dx = bx2 - ax, dz = bz - az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, ang = -Math.atan2(dz, dx);
    const conv = c => Math.abs(ux) > Math.abs(uz) ? (c - ax) / ux : (c - az) / uz;
    const corps = new T.Group(), decos = new T.Group(); scene.add(corps, decos);
    const piece = (u0, u1, y0, y1, ep, m) => { const me = new T.Mesh(new T.BoxGeometry(u1 - u0, y1 - y0, ep), m), cu = (u0 + u1) / 2; me.position.set(ax + ux * cu, (y0 + y1) / 2, az + uz * cu); me.rotation.y = ang; me.receiveShadow = true; corps.add(me); obstacles.push(me); return me; };
    if (w.type === 'vitrine') {
      const [pa, pb] = w.porte.map(conv).sort((a, b) => a - b), e0 = -EP / 2, e1 = L + EP / 2;
      piece(e0, pa, 0, 0.45, EP, M.plinthe); piece(pb, e1, 0, 0.45, EP, M.plinthe); piece(e0, e1, 2.62, H, EP, M.plinthe);
      piece(e0, pa, 0.45, 2.62, 0.02, M.verre); piece(pb, e1, 0.45, 2.62, 0.02, M.verre);
      const mn = [pa, pb]; for (let u = 0; u <= L + 0.01; u += 1.6) if (u < pa - 0.2 || u > pb + 0.2) mn.push(u);
      mn.forEach(u => piece(u - 0.035, u + 0.035, 0.45, 2.62, 0.1, M.cadre));
      piece(pa + 0.05, pb - 0.05, 0.05, 2.57, 0.02, M.verre); piece(pa, pa + 0.05, 0, 2.62, 0.08, M.cadre); piece(pb - 0.05, pb, 0, 2.62, 0.08, M.cadre); piece(pa, pb, 0, 0.05, 0.08, M.cadre);
      piece(pb - 0.22, pb - 0.18, 0.9, 1.5, 0.07, M.chrome);
    } else {
      const ouv = (w.ouvertures || []).map(o => o.map(conv).sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]);
      let u0 = -EP / 2; const mat = w.type === 'accent' ? matsAccent : M.mur;
      for (const [a, b] of ouv) { piece(u0, a, 0, H, EP, mat); u0 = b; }
      piece(u0, L + EP / 2, 0, H, EP, mat);
    }
    const led = new T.Mesh(new T.BoxGeometry(L + EP, 0.03, 0.05), matLed); led.position.set(ax + ux * L / 2, H, az + uz * L / 2); led.rotation.y = ang; scene.add(led);
    murs.set(w.id, { w, corps, decos, led, L, p: { x: ax, z: az }, u: { x: ux, z: uz }, n: { x: -uz, z: ux }, h: H, t0: 0.05 + i * 0.07 });
  });

  /* ---------- décor des murs (miroirs, tableau, horloge, logo, portes) ---------- */
  const FACE = { 'x+': Q, 'x-': -Q, 'z+': 0, 'z-': Math.PI };
  const DECOS = {
    miroir(d) { bx(d.larg + 0.06, d.haut + 0.06, 0.02, M.cadre, 0, 0, -0.012); bx(d.larg, d.haut, 0.012, M.miroir, 0, 0, 0); },
    minuterie(d) { bx(d.larg + 0.08, d.haut + 0.08, 0.06, M.noir, 0, 0, -0.025); pl(d.larg, d.haut, new T.MeshBasicMaterial({ map: texMinuterie, toneMapped: false }), 0, 0, 0.008); },
    tableau(d) { bx(d.larg + 0.05, d.haut + 0.05, 0.025, M.cadre2, 0, 0, -0.012); pl(d.larg, d.haut, new T.MeshStandardMaterial({ map: texTableau, roughness: 0.35 }), 0, 0, 0.003); bx(d.larg * 0.6, 0.03, 0.07, M.cadre2, 0, -d.haut / 2 - 0.03, 0.03); },
    horloge(d) { bx(d.larg + 0.05, d.haut + 0.05, 0.05, M.noir, 0, 0, -0.02); pl(d.larg, d.haut, new T.MeshBasicMaterial({ map: texHorloge, toneMapped: false }), 0, 0, 0.007); },
    logo(d) { const h = d.larg / RATIO_LOGO; pl(d.larg * 1.9, h * 4.2, matHalo, 0, 0, -0.03); suivreLogo(pl(d.larg, h, matLogo, 0, 0, 0.004)); },
    porteGrange(d) {
      const a = Math.atan2(d.haut - 0.25, d.larg - 0.2), l = Math.hypot(d.haut - 0.25, d.larg - 0.2);
      bx(d.larg, d.haut, 0.045, M.violet, 0, 0, 0);
      for (const s of [-1, 1]) { bx(d.larg, 0.1, 0.02, M.violetFonce, 0, s * (d.haut / 2 - 0.05), 0.03); bx(0.1, d.haut, 0.02, M.violetFonce, s * (d.larg / 2 - 0.05), 0, 0.03); bx(l, 0.09, 0.02, M.violetFonce, 0, 0, 0.032, 0, 0, s * a); }
      bx(0.035, 0.42, 0.05, M.chrome, -d.larg / 2 + 0.14, 0, 0.05);
      const yr = 2.27 - d.y, [r0, r1] = d.rail.map(v => v - d.x);
      bx(r1 - r0, 0.05, 0.035, M.noir, (r0 + r1) / 2, yr, 0.0);
      for (const s of [-1, 1]) { cy(0.05, 0.05, 0.03, M.cadre, s * (d.larg / 2 - 0.25), yr, 0.035, Q, 0, 0, 14); bx(0.04, 0.2, 0.012, M.cadre, s * (d.larg / 2 - 0.25), yr - 0.1, 0.03); }
    },
  };
  P.decors.forEach(d => {
    const mur = murs.get(d.mur); if (!mur) return;
    if (d.type === 'porteWC') {   // la porte suit la hauteur du mur ; le pictogramme est un décor
      CIBLE = mur.corps; const p = bx(d.larg - 0.04, d.haut, 0.04, M.blanc, d.x, d.haut / 2, d.z); obstacles.push(p);
      bx(0.03, 0.03, 0.12, M.chrome, d.x + d.larg / 2 - 0.12, 1.02, d.z);
      const g = new T.Group(); g.position.set(d.x, 1.62, d.z + 0.03); mur.decos.add(g); CIBLE = g; pl(0.24, 0.24, new T.MeshBasicMaterial({ map: texWC, transparent: true }), 0, 0, 0);
      CIBLE = scene; return;
    }
    const g = new T.Group(); g.position.set(d.x, d.y || 0, d.z); g.rotation.y = FACE[d.face] || 0; mur.decos.add(g);
    CIBLE = g; if (DECOS[d.type]) DECOS[d.type](d); CIBLE = scene;
  });

  /* ---------- appareils ---------- */
  const machines = [], cibles = [];
  const ordreZone = new Map(P.zones.map((z, i) => [z.id, i]));
  P.machines.forEach(d => {
    const f = MODELES[d.type]; if (!f) return;
    const brut = new T.Group(); CIBLE = brut; f(d); CIBLE = scene;
    const { objet, mats } = cuire(brut);
    objet.position.set(d.x, 0, d.z); objet.rotation.y = rad(d.rot || 0); scene.add(objet); objet.updateMatrixWorld(true);
    const boite = new T.Box3().setFromObject(objet);
    const m = { d, k: machines.length, type: d.type === 'rack' && d.demi ? 'demi' : d.type, zone: d.zone, objet, mats, boite, centre: boite.getCenter(new T.Vector3()), taille: boite.getSize(new T.Vector3()), h: 0, t0: 0 };
    objet.traverse(o => { if (o.isMesh) { o.userData.machine = m; cibles.push(o); } });
    machines.push(m);
  });
  machines.slice().sort((a, b) => (ordreZone.get(a.zone) - ordreZone.get(b.zone)) || (a.d.x - b.d.x)).forEach((m, i, t) => { m.t0 = 0.5 + i * 1.3 / t.length; });
  const visables = cibles.concat(obstacles);
  const ecrans = []; machines.forEach(m => m.mats.forEach(mt => { if (mt.userData.ecran) ecrans.push(mt); }));
  CIBLE = null;

  /* ---------- lumières ---------- */
  const hemi = new T.HemisphereLight('#e6deff', '#1a1524', 0.75); scene.add(hemi);
  const soleil = new T.DirectionalLight('#fffaf2', 1.45); soleil.position.set(8, 18, 10); soleil.target.position.set(cx0, 0, cz0); scene.add(soleil, soleil.target);
  soleil.castShadow = true; Object.assign(soleil.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 2, far: 60 }); soleil.shadow.camera.updateProjectionMatrix();
  soleil.shadow.mapSize.set(petit ? 1024 : 2048, petit ? 1024 : 2048); soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.02;
  const neon = new T.PointLight('#9d4dff', 2.6, 10, 1.6); neon.position.set(0.3, 2.3, S.zFond + 0.7); scene.add(neon);
  rendu.shadowMap.needsUpdate = true;

  /* ---------- zones au sol ---------- */
  const zones = new Map();
  P.zones.forEach(z => {
    const [x0, z0, x1, z1] = z.rect, w = x1 - x0, d = z1 - z0, cw = Math.min(1024, Math.round(w * 48)), ch = Math.min(1024, Math.round(d * 48)), [c, x] = toile(cw, ch), mg = 8;
    x.fillStyle = 'rgba(162,59,255,.16)'; arrondi(x, mg, mg, cw - 2 * mg, ch - 2 * mg, 18); x.fill();
    x.lineWidth = 5; x.strokeStyle = 'rgba(205,160,255,.95)'; x.shadowColor = '#a23bff'; x.shadowBlur = 12; arrondi(x, mg, mg, cw - 2 * mg, ch - 2 * mg, 18); x.stroke();
    const mat = new T.MeshBasicMaterial({ map: tex(c), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    CIBLE = scene; const me = pl(w, d, mat, (x0 + x1) / 2, 0.03, (z0 + z1) / 2, -Q); me.renderOrder = 2; CIBLE = null;
    zones.set(z.id, { z, mat, a: 0, centre: new T.Vector3((x0 + x1) / 2, 0.4, (z0 + z1) / 2), boite: new T.Box3(new T.Vector3(x0 - 0.3, 0, z0 - 0.3), new T.Vector3(x1 + 0.3, 2.3, z1 + 0.3)) });
  });
  const anneau = new T.Mesh(new T.RingGeometry(0.86, 1, 64), new T.MeshBasicMaterial({ color: '#b977ff', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
  anneau.rotation.x = -Q; anneau.renderOrder = 3; anneau.visible = false; scene.add(anneau);

  /* ---------- étiquettes HTML posées sur la 3D ---------- */
  const calque = document.createElement('div'); calque.className = 'etiquettes'; calque.setAttribute('aria-hidden', 'true'); hote.appendChild(calque);
  const etiq = (texte, cls, pos) => { const el = document.createElement('div'); el.className = 'etiq' + (cls ? ' ' + cls : ''); const s = document.createElement('span'); s.textContent = texte; el.appendChild(s); calque.appendChild(el); return { el, s, p: pos || new T.Vector3(), on: false, vis: false }; };
  const groupesTypes = id => { const g = new Map(); machines.filter(m => m.zone === id).forEach(m => { if (!g.has(m.type)) g.set(m.type, []); g.get(m.type).push(m); });
    return [...g.values()].map(l => { const t = infoType(l[0]); return { liste: l, n: l.length, nom: l.length > 1 && t.pluriel ? t.pluriel : t.nom }; }); };
  const etiqVisite = new Map();
  zones.forEach((z, id) => etiqVisite.set(id, groupesTypes(id).map(g => {
    const p = new T.Vector3(), loin = m => Math.hypot(m.centre.x - p.x, m.centre.z - p.z);
    g.liste.forEach(m => p.add(m.centre)); p.divideScalar(g.liste.length);
    let ref = g.liste;
    if (Math.max(...g.liste.map(loin)) > 1.6) { const m0 = g.liste.reduce((a, m) => loin(m) < loin(a) ? m : a); ref = [m0]; p.copy(m0.centre); }
    p.setY(Math.max(...ref.map(m => m.boite.max.y)) + 0.25);
    const e = etiq(g.n > 1 ? `${g.nom} ×${g.n}` : g.nom, 'visite', p); e.el.dataset.machine = ref[0].k; return e; })));
  const etiqSurvol = etiq('', 'survol'), etiqChoix = etiq('', 'choix');
  const etiqZones = new Map(); zones.forEach((z, id) => { const e = etiq(z.z.nom, 'zone cliquable', z.centre.clone().setY(0.1)); e.el.dataset.zone = id; etiqZones.set(id, e); });
  const etiqCotes = [etiq(`≈ ${Math.round(S.x1 - S.x0)} m`, 'cote', new T.Vector3(cx0, 0, S.z1 + 0.9)), etiq(`≈ ${Math.round(S.z1 - S.z0)} m`, 'cote', new T.Vector3(S.x0 - 1.1, 0, cz0))];
  const toutes = [etiqChoix, etiqSurvol, ...etiqZones.values(), ...etiqCotes, ...[...etiqVisite.values()].flat()];   // par ordre d'importance
  etiqZones.forEach(e => { e.centre = true; }); etiqCotes.forEach(e => { e.centre = true; });
  const v3 = new T.Vector3();
  const majEtiquettes = () => {
    const places = [];
    for (const e of toutes) {
      let vis = e.on;
      if (vis) {
        v3.copy(e.p).project(cam); vis = v3.z < 1 && Math.abs(v3.x) < 1.02 && Math.abs(v3.y) < 1.02;
        if (vis) {
          const x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * Ht, t = e.s.textContent;
          if (e.t !== t) { e.t = t; e.l = e.s.offsetWidth; e.hh = e.s.offsetHeight; }
          const r = e.centre ? [x - e.l / 2, y - e.hh / 2, x + e.l / 2, y + e.hh / 2] : [x - e.l / 2, y - 9 - e.hh, x + e.l / 2, y - 9];
          if (e !== etiqChoix && places.some(q => r[0] < q[2] + 6 && r[2] > q[0] - 6 && r[1] < q[3] + 3 && r[3] > q[1] - 3)) vis = false;
          else { places.push(r); e.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; }
        }
      }
      if (vis !== e.vis) { e.vis = vis; e.el.classList.toggle('vis', vis); }
    }
  };


  /* ---------- caméra : cible, angles, distance et centre optique (décalé à côté des textes) ---------- */
  let W = 1, Ht = 1, paysage = true, REG = null;
  const rig = { t: new T.Vector3(cx0, 0.4, cz0), az: rad(35), el: rad(40), d: 40, cx: 0, cy: 0 }, vise = { t: new T.Vector3(), az: 0, el: 0, d: 0, cx: 0, cy: 0 };
  const dirDe = (az, el, v) => v.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  const tmp = new T.Vector3();
  const appliquer = () => { cam.position.copy(rig.t).addScaledVector(dirDe(rig.az, rig.el, tmp), rig.d); cam.lookAt(rig.t); cam.setViewOffset(W, Ht, -rig.cx * W / 2, rig.cy * Ht / 2, W, Ht); };
  const approcher = (dt, v) => { const k = 1 - Math.exp(-dt * v);
    rig.t.lerp(vise.t, k); rig.az += ecartAngle(rig.az, vise.az) * k; rig.el += (vise.el - rig.el) * k; rig.d += (vise.d - rig.d) * k; rig.cx += (vise.cx - rig.cx) * k; rig.cy += (vise.cy - rig.cy) * k; };
  const coinsDe = b => { const r = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) r.push(new T.Vector3(x, y, z)); return r; };
  const camTest = new T.PerspectiveCamera(), vt = new T.Vector3(), dt3 = new T.Vector3();
  // distance pour que la boîte tienne dans la région libre de l'écran (coordonnées normalisées -1..1)
  const distAjustee = (pts, t, az, el, reg) => {
    camTest.fov = cam.fov; camTest.aspect = cam.aspect; camTest.near = 0.1; camTest.far = 500;
    const cxv = (reg[0] + reg[1]) / 2, cyv = (reg[2] + reg[3]) / 2, mx = (reg[1] - reg[0]) * 0.04, my = (reg[3] - reg[2]) * 0.04;
    camTest.setViewOffset(W, Ht, -cxv * W / 2, cyv * Ht / 2, W, Ht);
    dirDe(az, el, dt3); let lo = 1, hi = 220;
    for (let it = 0; it < 24; it++) {
      const d = (lo + hi) / 2; camTest.position.copy(t).addScaledVector(dt3, d); camTest.lookAt(t); camTest.updateMatrixWorld(); camTest.matrixWorldInverse.copy(camTest.matrixWorld).invert();
      let ok = true;
      for (const p of pts) { vt.copy(p).applyMatrix4(camTest.matrixWorldInverse); if (vt.z > -0.3) { ok = false; break; } vt.applyMatrix4(camTest.projectionMatrix);
        if (vt.x < reg[0] + mx || vt.x > reg[1] - mx || vt.y < reg[2] + my || vt.y > reg[3] - my) { ok = false; break; } }
      if (ok) hi = d; else lo = d;
    }
    return hi;
  };
  const BAT = new T.Box3(new T.Vector3(S.x0 - 0.2, 0, S.z0 - 0.2), new T.Vector3(S.x1 + 0.2, H, S.z1 + 0.2)), CENTRE = new T.Vector3(cx0, 0.4, cz0);
  // régions libres de l'écran, mesurées sur la page (textes du héros, cartes de la visite, barre du haut)
  const mesurer = () => {
    const nav = document.querySelector('.nav'), haut = 1 - 2 * ((nav ? nav.offsetHeight : 70) + 12) / Ht;
    const hc = document.querySelector('.heros-contenu'), cartes = [...document.querySelectorAll('.fiche-visite')];
    if (paysage) {
      const xh = hc ? -1 + 2 * (hc.getBoundingClientRect().left + Math.min(hc.offsetWidth, 600) + 24) / W : -0.1;
      const xv = cartes.length ? -1 + 2 * (Math.max(...cartes.map(c => c.getBoundingClientRect().right)) + 28) / W : -0.1;
      return { heros: [Math.min(xh, 0.2), 0.98, -0.92, haut], visite: [Math.min(xv, 0.2), 0.98, -0.92, haut], fin: [-0.92, 0.92, -0.55, haut], explo: [-0.96, 0.96, -0.78, haut - 0.04] };
    }
    const yh = hc ? 1 - 2 * (hc.offsetTop - 10) / Ht : 0.05;
    const hcarte = cartes.length ? Math.max(...cartes.map(c => c.offsetHeight)) : Ht * 0.4, yv = 1 - 2 * (Ht - hcarte - 30) / Ht;
    return { heros: [-0.97, 0.97, borne(yh, -0.6, 0.3), haut], visite: [-0.97, 0.97, borne(yv, -0.6, 0.35), haut], fin: [-0.97, 0.97, -0.35, haut], explo: [-0.97, 0.97, -0.62, haut - 0.06] };
  };
  const regionExplo = () => { const r = REG.explo.slice(), f = ui && ui.classList.contains('avec-fiche') && ficheEl.offsetWidth;
    if (f) { if (paysage) r[1] = Math.max(-0.2, 1 - 2 * (f + 40) / W); else r[2] = Math.min(0.2, -1 + 2 * (ficheEl.offsetHeight + 110) / Ht); }
    return r; };

  /* ---------- stations de la visite (une par carte de la page) ---------- */
  const ancres = [document.getElementById('heros'), ...document.querySelectorAll('.etape[data-zone]'), document.querySelector('.etape-fin')].filter(Boolean);
  const stations = ancres.map(el => {
    if (el.id === 'heros') return { id: 'heros', orbite: true, t: CENTRE.clone(), az: rad(34), el: rad(36), boite: BAT, reg: 'heros' };
    if (el.classList.contains('etape-fin')) return { id: 'fin', t: CENTRE.clone(), az: rad(-38), el: rad(58), boite: BAT, reg: 'fin' };
    const z = zones.get(el.dataset.zone); if (!z) return null;
    return { id: z.z.id, zone: z.z.id, t: z.centre.clone(), az: rad(z.z.vue.az), el: rad(z.z.vue.el), boite: z.boite, reg: 'visite' };
  }).filter(Boolean);
  const ancresOk = ancres.filter(el => el.id === 'heros' || el.classList.contains('etape-fin') || zones.has(el.dataset.zone));
  const ajusterStations = () => {
    REG = mesurer();
    for (const s of stations) {
      const pts = coinsDe(s.boite), reg = REG[s.reg];
      if (s.id === 'heros') { s.el = rad(paysage ? 36 : 47); s.az = rad(paysage ? 34 : 18); }
      if (s.orbite) { const azs = paysage ? [...Array(12)].map((_, i) => i * Math.PI / 6) : [-0.45, -0.22, 0, 0.22, 0.45].map(a => s.az + a); s.d = Math.max(...azs.map(a => distAjustee(pts, s.t, a, s.el, reg))) * (paysage ? 0.86 : 0.94); }
      else s.d = distAjustee(pts, s.t, s.az, s.el, reg) * (s.id === 'fin' ? 0.88 : 1);
      s.cx = (reg[0] + reg[1]) / 2; s.cy = (reg[2] + reg[3]) / 2;
    }
  };
  let temps = 0;
  const vueStation = (s, o) => {
    o.t.copy(s.t); o.az = s.az; o.el = s.el; o.d = s.d; o.cx = s.cx; o.cy = s.cy;
    if (doux && s.orbite) o.az = paysage ? s.az + temps * 0.07 : s.az + Math.sin(temps * 0.35) * 0.42;
    if (doux && s.id === 'fin') o.az = s.az + Math.sin(temps * 0.25) * 0.25;
    return o;
  };
  const progression = () => {
    const vh = innerHeight; let prec = 0;
    for (let i = 0; i < ancresOk.length; i++) { const r = ancresOk[i].getBoundingClientRect(), c = r.top + r.height / 2 - vh / 2;
      if (c > 0) return i === 0 ? 0 : i - 1 + (-prec) / (c - prec); prec = c; }
    return ancresOk.length - 1;
  };

  /* ---------- intro : les murs montent, les appareils tombent en place, puis les néons s'allument ---------- */
  let tIntro = doux ? -1 : 99, introFini = !doux;
  const introMur = m => introFini ? 1 : sortie3(lisse(m.t0, m.t0 + 0.8, tIntro));
  const majIntro = () => {
    if (introFini) return;
    const t = tIntro;
    for (const m of machines) { const k = borne((t - m.t0) / 0.6, 0, 1), s = 0.6 + 0.4 * dosSortie(k); m.objet.visible = k > 0; m.objet.position.y = (1 - sortie3(k)) * 2.2; m.objet.scale.set(s, s, s); }
    hemi.intensity = 0.12 + 0.63 * lisse(1.5, 2.6, t); soleil.intensity = 0.15 + 1.3 * lisse(1.7, 2.8, t); neon.intensity = 2.6 * lisse(0.3, 1.0, t);
    const allume = t > 2.4 || (t > 1.75 && Math.sin(t * 61) * Math.sin(t * 23) > 0.15);
    matLed.color.copy(allume ? LED_ON : LED_OFF); matLogo.opacity = allume ? 1 : 0.12; matHalo.opacity = allume ? 0.5 : 0;
    ecrans.forEach(mt => { mt.emissiveIntensity = allume ? mt.userData.i0 : 0.05; });
    rendu.shadowMap.needsUpdate = true;
    if (t > 3.1) {
      introFini = true;
      machines.forEach(m => { m.objet.visible = true; m.objet.position.y = 0; m.objet.scale.set(1, 1, 1); });
      hemi.intensity = 0.75; soleil.intensity = 1.45; neon.intensity = 2.6; matLed.color.copy(LED_ON); matLogo.opacity = 1; matHalo.opacity = 0.5;
      ecrans.forEach(mt => { mt.emissiveIntensity = mt.userData.i0; });
      rendu.shadowMap.needsUpdate = true;
    }
  };
  if (doux) machines.forEach(m => { m.objet.visible = false; });

  /* ---------- murs coupés : ceux qui se trouvent entre la caméra et ce qu'on regarde ---------- */
  let planActif = false;
  const majMurs = (dt, c) => {
    const k = 1 - Math.exp(-dt * 7);
    for (const m of murs.values()) {
      let coupe = planActif;
      if (!coupe) { const sc = (cam.position.x - m.p.x) * m.n.x + (cam.position.z - m.p.z) * m.n.z, st = (c.x - m.p.x) * m.n.x + (c.z - m.p.z) * m.n.z;
        if (sc * st < 0) { const u = (c.x - m.p.x) * m.u.x + (c.z - m.p.z) * m.u.z; coupe = u > -8 && u < m.L + 8; } }
      m.h += ((coupe ? 0.32 : H) - m.h) * k;
      const h = Math.max(0.001, m.h * introMur(m));
      m.corps.scale.y = h / H; m.led.position.y = h + 0.015; m.decos.visible = h > 2.55;
    }
  };

  /* ---------- zone mise en évidence au sol ---------- */
  let zoneVisite = null;
  const majZones = (dt, active, poids) => {
    const k = 1 - Math.exp(-dt * 6), pulse = 0.82 + 0.18 * Math.sin(temps * 3);
    zones.forEach((z, id) => { const c = id === active ? poids * pulse : planActif ? 0.42 : 0; z.a += (c - z.a) * k; z.mat.opacity = z.a; });
  };
  const montrerEtiqVisite = id => { if (id === zoneVisite) return; zoneVisite = id; etiqVisite.forEach((l, z) => l.forEach(e => { e.on = z === id; })); };

  /* ---------- mode défilement (héros et visite) ---------- */
  const A = { t: new T.Vector3() }, B = { t: new T.Vector3() }, pointeur = { x: 0, y: 0 };
  if (souris) addEventListener('pointermove', e => { pointeur.x = e.clientX / innerWidth * 2 - 1; pointeur.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  let premier = true, zoneActive = null, poidsActif = 0, stationVue = null;
  const majDefil = dt => {
    const s = progression(), n = stations.length, i = borne(Math.floor(s), 0, Math.max(0, n - 2)), f = n > 1 ? borne(s - i, 0, 1) : 0;
    if (n < 2) vueStation(stations[0], vise);
    else {
      vueStation(stations[i], A); vueStation(stations[i + 1], B);
      const e = lisse(0.16, 0.84, f), arc = Math.sin(Math.PI * e);
      vise.t.lerpVectors(A.t, B.t, e); vise.az = A.az + ecartAngle(A.az, B.az) * e; vise.el = A.el + (B.el - A.el) * e + arc * 0.12;
      vise.d = A.d + (B.d - A.d) * e + arc * (A.d + B.d) * 0.1; vise.cx = A.cx + (B.cx - A.cx) * e; vise.cy = A.cy + (B.cy - A.cy) * e;
    }
    const pres = 1 - lisse(0, 0.6, s);   // près du héros : la salle suit un peu la souris
    vise.az -= pointeur.x * 0.12 * pres; vise.el += pointeur.y * 0.05 * pres;
    if (!introFini) { const ki = sortie3(lisse(0, 2.9, tIntro)); vise.d *= 1 + 0.45 * (1 - ki); vise.el += 0.16 * (1 - ki); }
    if (premier) { premier = false; Object.assign(rig, { az: vise.az, el: vise.el, d: vise.d, cx: vise.cx, cy: vise.cy }); rig.t.copy(vise.t); }
    approcher(dt, 3.6); appliquer();
    const k = f < 0.5 ? i : Math.min(n - 1, i + 1);
    zoneActive = stations[k] && stations[k].zone || null; poidsActif = n < 2 ? 0 : f < 0.5 ? 1 - lisse(0.12, 0.42, f) : lisse(0.58, 0.88, f);
    montrerEtiqVisite(poidsActif > 0.55 ? zoneActive : null);
    const st = stations[k] ? stations[k].id : ''; if (st !== stationVue) { stationVue = st; hote.dataset.station = st; }
  };

  /* ---------- mode Explorer : orbite libre, appareils cliquables, vue en plan ---------- */
  const ctl = new T.OrbitControls(cam, toileGL);
  Object.assign(ctl, { enabled: false, enableDamping: true, dampingFactor: 0.09, rotateSpeed: 0.55, zoomSpeed: 0.9, panSpeed: 0.9, minDistance: 2.2, maxDistance: 140, maxPolarAngle: rad(84), screenSpacePanning: false });
  const ui = document.getElementById('explo'), ficheEl = ui ? ui.querySelector('.explo-fiche') : null, annonce = ui ? ui.querySelector('.explo-annonce') : null;
  const puces = ui ? ui.querySelector('.explo-zones') : null;
  let mode = 'defil', vol = null, choisie = null, survolee = null, zoneChoisie = null, auto = null, retourFocus = null;
  if (history.state && history.state.mgfExplo) history.replaceState(null, '');
  if (puces) puces.innerHTML = `<button type="button" class="puce-zone" data-zone="" aria-pressed="true">Toute la salle</button>` + P.zones.map(z => `<button type="button" class="puce-zone" data-zone="${esc(z.id)}" aria-pressed="false">${esc(z.nom)}</button>`).join('');
  const dire = t => { if (annonce) annonce.textContent = t; };
  const lireRig = () => { rig.t.copy(ctl.target); tmp.copy(cam.position).sub(ctl.target); rig.d = tmp.length(); rig.el = Math.asin(borne(tmp.y / rig.d, -1, 1)); rig.az = Math.atan2(tmp.x, tmp.z); };
  const voler = (dest, duree = 1.1) => { vol = { de: { t: rig.t.clone(), az: rig.az, el: rig.el, d: rig.d }, a: dest, t0: performance.now(), duree: (doux ? duree : 0.01) * 1000 }; ctl.enabled = false; };
  const avancerVol = now => {
    const k = borne((now - vol.t0) / vol.duree, 0, 1), e = entreeSortie(k), arc = Math.sin(Math.PI * e);
    rig.t.lerpVectors(vol.de.t, vol.a.t, e); rig.az = vol.de.az + ecartAngle(vol.de.az, vol.a.az) * e;
    rig.el = Math.min(rad(89.4), vol.de.el + (vol.a.el - vol.de.el) * e + (planActif ? 0 : arc * 0.08)); rig.d = vol.de.d + (vol.a.d - vol.de.d) * e + arc * Math.max(vol.de.d, vol.a.d) * 0.1;
    if (k >= 1) { vol = null; appliquer(); ctl.target.copy(rig.t); ctl.enabled = true; ctl.update(); }
  };
  const EL_PLAN = rad(89.3), azPlan = () => paysage ? rad(90) : 0;
  const dest = (boite, t, az, el, min = 3) => ({ t: t.clone(), az, el, d: Math.max(min, distAjustee(coinsDe(boite), t, az, el, regionExplo())) });
  const destEnsemble = () => { const v = planActif ? dest(BAT, CENTRE.clone().setY(0), azPlan(), EL_PLAN) : dest(BAT, CENTRE, rad(32), rad(46)); if (!planActif) v.d *= 0.86; return v; };
  const destZone = id => { const z = zones.get(id); return planActif ? dest(z.boite, z.centre.clone().setY(0), azPlan(), EL_PLAN) : dest(z.boite, z.centre, rad(z.z.vue.az), rad(z.z.vue.el)); };
  const destMachine = m => { const b = m.boite.clone().expandByScalar(0.7); return planActif ? dest(b, m.centre.clone().setY(0), azPlan(), EL_PLAN, 4) : dest(b, m.centre, rig.az, borne(rig.el, rad(24), rad(52)), 3.2); };
  const majPuces = () => { if (!puces) return; puces.querySelectorAll('.puce-zone').forEach(b => { const on = (b.dataset.zone || null) === zoneChoisie; b.setAttribute('aria-pressed', String(on)); if (on) puces.scrollTo({ left: b.offsetLeft - (puces.clientWidth - b.offsetWidth) / 2, behavior: doux ? 'smooth' : 'auto' }); }); };
  const fiche = html => { if (!ficheEl) return; if (!html) { ficheEl.hidden = true; ficheEl.innerHTML = ''; ui.classList.remove('avec-fiche'); return; } ficheEl.innerHTML = html; ficheEl.hidden = false; ui.classList.add('avec-fiche'); ficheEl.scrollTop = 0; };
  const ficheZone = id => { const z = zones.get(id).z;
    fiche(`<button type="button" class="fiche-fermer" aria-label="Fermer la fiche">✕</button><span class="fiche-sur">Zone</span><h3>${esc(z.nom)}</h3><p>${esc(z.texte)}</p>
      <ul class="fiche-liste">${groupesTypes(id).map(g => `<li><button type="button" data-machine="${g.liste[0].k}"><b>${g.n}</b><span>${esc(g.nom)}</span><i aria-hidden="true">›</i></button></li>`).join('')}</ul>`); };
  const ficheMachine = m => { const t = infoType(m), z = zones.get(m.zone).z;
    fiche(`<button type="button" class="fiche-fermer" aria-label="Fermer la fiche">✕</button><span class="fiche-sur">${esc(z.nom)}</span><h3>${esc(t.nom)}</h3>${t.texte ? `<p>${esc(t.texte)}</p>` : ''}${t.tags && t.tags.length ? `<ul class="puces">${t.tags.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <button type="button" class="fiche-retour" data-zone="${esc(z.id)}">‹ Toute la zone ${esc(z.nom)}</button>`); };
  const vueEnsemble = () => { choisie = null; zoneChoisie = null; montrerEtiqVisite(null); majPuces(); fiche(null); voler(destEnsemble(), 1.1); dire('Toute la salle'); };
  const choisirZone = id => { if (!zones.has(id)) return; zoneChoisie = id; choisie = null; montrerEtiqVisite(id); majPuces(); ficheZone(id); voler(destZone(id)); dire('Zone ' + zones.get(id).z.nom); };
  const choisirMachine = m => { if (!m) return; choisie = m; zoneChoisie = m.zone; montrerEtiqVisite(m.zone); majPuces(); ficheMachine(m); voler(destMachine(m), 0.9); dire(infoType(m).nom); };
  const majAuto = () => { const b = ui && ui.querySelector('.explo-auto'); if (b) { b.setAttribute('aria-pressed', String(!!auto)); b.querySelector('span').textContent = auto ? 'Arrêter' : 'Visite guidée'; } };
  const arreterAuto = () => { if (auto) { clearInterval(auto); auto = null; majAuto(); } };
  const lancerAuto = () => { const ids = P.zones.filter(z => z.visite).map(z => z.id); let i = Math.max(0, ids.indexOf(zoneChoisie) + 1); const pas = () => { choisirZone(ids[i % ids.length]); i++; }; pas(); auto = setInterval(pas, 5600); majAuto(); };
  const majBoutonsVue = () => { if (ui) ui.querySelectorAll('[data-vue]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.vue === 'plan') === planActif))); etiqZones.forEach(e => { e.on = planActif && mode === 'explo'; }); etiqCotes.forEach(e => { e.on = planActif && mode === 'explo'; }); };
  const basculerPlan = plan => {
    if (plan === planActif) return; planActif = plan; majBoutonsVue();
    ctl.enableRotate = !plan; ctl.touches.ONE = plan ? T.TOUCH.PAN : T.TOUCH.ROTATE; ctl.mouseButtons.LEFT = plan ? T.MOUSE.PAN : T.MOUSE.ROTATE; ctl.maxPolarAngle = plan ? rad(1.5) : rad(84);
    voler(choisie ? destMachine(choisie) : zoneChoisie ? destZone(zoneChoisie) : destEnsemble(), 1.0);
    ui.classList.toggle('en-plan', plan); dire(plan ? 'Vue en plan' : 'Vue 3D');
  };
  const ouvrir = (zoneId, source) => {
    if (!ui) return;
    if (mode === 'explo') { if (zoneId) choisirZone(zoneId); return; }
    mode = 'explo'; retourFocus = source || document.activeElement; actif = true; zoneVisite = undefined;
    racine.classList.add('explo-ouvert'); ui.hidden = false; requestAnimationFrame(() => ui.classList.add('vis'));
    if (!history.state || !history.state.mgfExplo) history.pushState({ mgfExplo: 1 }, '');
    montrerEtiqVisite(null); ctl.target.copy(rig.t); setTimeout(() => { REG = mesurer(); }, 0);
    majBoutonsVue();
    if (zoneId && zones.has(zoneId)) choisirZone(zoneId); else vueEnsemble();
    const f = ui.querySelector('.explo-fermer'); if (f) f.focus({ preventScroll: true });
  };
  const fermerVraiment = () => {
    if (mode !== 'explo') return;
    arreterAuto(); mode = 'defil'; vol = null; ctl.enabled = false; choisie = survolee = null; zoneChoisie = null;
    if (planActif) { planActif = false; ctl.enableRotate = true; ctl.touches.ONE = T.TOUCH.ROTATE; ctl.mouseButtons.LEFT = T.MOUSE.ROTATE; ctl.maxPolarAngle = rad(84); ui.classList.remove('en-plan'); }
    majBoutonsVue(); fiche(null); etiqSurvol.on = etiqChoix.on = false; toileGL.style.cursor = '';
    ui.classList.remove('vis'); racine.classList.remove('explo-ouvert'); setTimeout(() => { if (mode !== 'explo') ui.hidden = true; }, 380);
    if (retourFocus && retourFocus.focus) retourFocus.focus({ preventScroll: true });
    majActif();
  };
  const fermer = () => { if (history.state && history.state.mgfExplo) history.back(); else fermerVraiment(); };
  addEventListener('popstate', () => { if (mode === 'explo') fermerVraiment(); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-explorer]'); if (!b) return; e.preventDefault(); ouvrir(b.dataset.explorer || null, b); });
  calque.addEventListener('click', e => { if (mode !== 'explo') return; const z = e.target.closest('.etiq.zone'), v = e.target.closest('.etiq.visite'); arreterAuto();
    if (z) choisirZone(z.dataset.zone); else if (v) choisirMachine(machines[+v.dataset.machine]); });
  if (ui) {
    ui.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('explo-fermer')) return fermer();
      if (b.dataset.vue) { arreterAuto(); return basculerPlan(b.dataset.vue === 'plan'); }
      if (b.classList.contains('explo-auto')) return auto ? arreterAuto() : lancerAuto();
      arreterAuto();
      if (b.classList.contains('fiche-fermer')) return vueEnsemble();
      if (b.dataset.machine !== undefined) return choisirMachine(machines[+b.dataset.machine]);
      if (b.dataset.zone !== undefined) return b.dataset.zone ? choisirZone(b.dataset.zone) : vueEnsemble();
    });
    ui.addEventListener('keydown', e => {   // le focus reste dans la fenêtre
      if (e.key !== 'Tab') return;
      const f = [...ui.querySelectorAll('button:not([disabled]), a[href]')].filter(el => el.offsetParent); if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
  }
  addEventListener('keydown', e => { if (mode === 'explo' && e.key === 'Escape') { e.preventDefault(); fermer(); } });
  // viser un appareil sous le doigt ou la souris (les murs debout cachent ce qui est derrière)
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  const viser = (x, y) => { const r = toileGL.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam);
    const h = ray.intersectObjects(visables, false)[0]; return h && h.object.userData.machine || null; };
  let appui = null, survolPos = null;
  toileGL.addEventListener('pointerdown', e => { if (mode !== 'explo') return; arreterAuto(); if (vol) { vol = null; lireRig(); ctl.target.copy(rig.t); ctl.enabled = true; } appui = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
  toileGL.addEventListener('pointerup', e => {
    if (mode !== 'explo' || !appui) return;
    const dx = e.clientX - appui.x, dy = e.clientY - appui.y, court = dx * dx + dy * dy < 81 && performance.now() - appui.t < 550; appui = null;
    if (!court) return;
    const m = viser(e.clientX, e.clientY);
    if (m) choisirMachine(m); else if (choisie) { choisie = null; if (zoneChoisie) ficheZone(zoneChoisie); }
  });
  toileGL.addEventListener('pointermove', e => { if (mode === 'explo' && e.pointerType === 'mouse') survolPos = [e.clientX, e.clientY]; });
  toileGL.addEventListener('pointerleave', () => { survolPos = null; survolee = null; });
  const VIOLET = new T.Color('#9a4dff');
  const majSurbrillance = dt => {
    const k = 1 - Math.exp(-dt * 10);
    for (const m of machines) {
      const c = m === choisie ? 0.48 + 0.16 * Math.sin(temps * 4.5) : m === survolee ? 0.3 : 0;
      if (c === 0 && m.h === 0) continue;
      m.h += (c - m.h) * k; if (c === 0 && m.h < 0.004) m.h = 0;
      for (const mt of m.mats) { mt.emissive.copy(mt.userData.e0).lerp(VIOLET, m.h); mt.emissiveIntensity = mt.userData.i0 + (0.9 - mt.userData.i0) * m.h; }
    }
    const a = choisie ? 0.85 * (0.75 + 0.25 * Math.sin(temps * 4)) : 0, am = anneau.material;
    am.opacity += (a - am.opacity) * Math.min(1, dt * 8); anneau.visible = am.opacity > 0.01;
    if (choisie) { const r = Math.max(choisie.taille.x, choisie.taille.z) * 0.6 + 0.18; anneau.scale.set(r, r, 1); anneau.position.set(choisie.centre.x, 0.035, choisie.centre.z); }
  };
  const majExplo = (dt, now) => {
    if (survolPos && !vol && !appui) { const m = viser(survolPos[0], survolPos[1]); survolee = m; toileGL.style.cursor = m ? 'pointer' : planActif ? 'grab' : ''; survolPos = null; }
    if (vol) avancerVol(now);
    else {
      ctl.update();
      const t = ctl.target, cx = borne(t.x, S.x0 - 2, S.x1 + 2), cz = borne(t.z, S.z0 - 2, S.z1 + 2), cyy = borne(t.y, 0, 2.5);   // la cible reste près de la salle
      if (cx !== t.x || cz !== t.z || cyy !== t.y) { const d = tmp.set(cx - t.x, cyy - t.y, cz - t.z); t.add(d); cam.position.add(d); }
      lireRig();
    }
    const r = regionExplo(), k = 1 - Math.exp(-dt * 5); rig.cx += ((r[0] + r[1]) / 2 - rig.cx) * k; rig.cy += ((r[2] + r[3]) / 2 - rig.cy) * k;
    appliquer();
    etiqSurvol.on = !!survolee && survolee !== choisie; if (survolee) { etiqSurvol.s.textContent = infoType(survolee).nom; etiqSurvol.p.set(survolee.centre.x, survolee.boite.max.y + 0.25, survolee.centre.z); }
    etiqChoix.on = !!choisie; if (choisie) { etiqChoix.s.textContent = infoType(choisie).nom; etiqChoix.p.set(choisie.centre.x, choisie.boite.max.y + 0.3, choisie.centre.z); }
  };

  /* ---------- taille, visibilité, boucle ---------- */
  const large = matchMedia('(min-width: 760px) and (min-aspect-ratio: 21/20)');   // même règle que mg3.css : textes à gauche, salle à droite
  let tailleRendu = '';
  const redim = () => {
    W = hote.clientWidth || innerWidth; Ht = hote.clientHeight || innerHeight; paysage = large.matches;
    if (tailleRendu !== W + 'x' + Ht) { tailleRendu = W + 'x' + Ht; rendu.setSize(W, Ht, false); }
    cam.aspect = W / Ht; cam.fov = paysage ? 38 : 50; cam.updateProjectionMatrix(); ajusterStations();
  };
  let attente = 0; addEventListener('resize', () => { clearTimeout(attente); attente = setTimeout(redim, 120); });
  redim();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { REG && ajusterStations(); });
  let actif = false; const visibles = new Set();
  const majActif = () => { actif = visibles.size > 0 || mode === 'explo'; hote.classList.toggle('en-pause', !actif); };
  const io = new IntersectionObserver(es => { es.forEach(e => { if (e.isIntersecting) visibles.add(e.target); else visibles.delete(e.target); }); majActif(); });
  ['heros', 'visite'].forEach(id => { const el = document.getElementById(id); if (el) io.observe(el); });
  setInterval(() => { if (!actif) return; dessinerMinuterie(); if (new Date().getSeconds() < 2) dessinerHorloge(); }, 1000);

  let dernier = performance.now(), pret = false, panne = false;
  const boucle = now => {
    if (panne) return;
    requestAnimationFrame(boucle);
    const dt = Math.min(0.05, (now - dernier) / 1000); dernier = now;
    if (!actif || document.hidden) return;
    try { image(dt, now); } catch (e) { panne = true; toileGL.remove(); calque.remove(); echec(e && e.message); }
  };
  const image = (dt, now) => {
    temps += dt;
    if (doux && !introFini) { tIntro = tIntro < 0 ? 0 : tIntro + dt; majIntro(); }
    if (mode === 'explo') majExplo(dt, now); else majDefil(dt);
    majMurs(dt, mode === 'explo' ? ctl.target : rig.t);
    majZones(dt, mode === 'explo' ? zoneChoisie : zoneActive, mode === 'explo' ? 1 : poidsActif);
    majSurbrillance(dt);
    majEtiquettes();
    rendu.render(scene, cam);
    if (!pret) { pret = true; racine.dataset.gym3d = 'pret'; hote.classList.add('pret'); }
  };
  requestAnimationFrame(boucle);
  window.MGF3D = { ouvrir, fermer: () => fermer() };
  } catch (e) {
    rendu.domElement.remove(); rendu.dispose();
    const c = hote.querySelector('.etiquettes'); if (c) c.remove();
    echec(e && e.message);
  }
})();
