/* MGFitness — le gym en 3D sur deux étages : modèles des appareils, visite au défilement et mode Explorer.
   Tout est dessiné à partir de plan.js : murs, portes, escaliers et pièces d'après les plans de l'architecte ;
   emplacement des appareils encore provisoire. Le rez-de-chaussée est un groupe qu'on soulève (vue éclatée)
   ou qu'on efface en le soulevant (visite du sous-sol). Three.js r147 (CDN avec SRI), OrbitControls et RoomEnvironment. */
(() => {
  'use strict';
  const P = window.MGF_PLAN, hote = document.getElementById('scene3d'), racine = document.documentElement;
  if (!P || !hote) return;
  const doux = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const souris = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const echec = raison => { racine.classList.add('sans3d'); racine.dataset.gym3d = 'echec'; console.warn('Gym 3D indisponible :', raison); };
  if (!window.THREE || !THREE.OrbitControls) return echec('Three.js non chargé');
  const T = THREE;
  if (T.ColorManagement) T.ColorManagement.legacyMode = false;   // couleurs du logo exactes (sRGB → linéaire)
  let rendu;
  try { rendu = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return echec('WebGL'); }
  try {   // toute erreur de construction : la page garde la photo du gym (voir la fin du fichier)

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
  const fmt = v => v.toLocaleString('fr-CA', { maximumFractionDigits: 1 });

  /* ---------- le bâtiment ---------- */
  const BAT = P.batiment, NIV = new Map(P.niveaux.map(n => [n.id, n])), ZP = new Map(P.zones.map(z => [z.id, z]));
  const Y_SS = NIV.get('ss').y, H_SS = NIV.get('ss').hauteur, DALLE = -Y_SS - H_SS;   // dalle entre les étages (0,35 m)
  const LE = 5.2;   // soulèvement du rez-de-chaussée en vue éclatée
  const CX = (BAT.x0 + BAT.x1) / 2, CZ = (BAT.z0 + BAT.z1) / 2;
  const niveauDe = zone => (ZP.get(zone) || {}).niveau || 'rdc';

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
  const cam = new T.PerspectiveCamera(40, 1, 0.3, 500);
  if (T.RoomEnvironment) { const pm = new T.PMREMGenerator(rendu); scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; pm.dispose(); }
  const aniso = Math.min(8, rendu.capabilities.getMaxAnisotropy());

  /* ---------- textures dessinées (sols : une image couvre une surface donnée en mètres) ---------- */
  const toile = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const tex = (c, rx, ry) => { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = aniso; if (rx) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); } return t; };
  const arrondi = (x, a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
  const grain = (x, w, h, n, clair, fonce) => { for (let i = 0; i < n; i++) { x.fillStyle = alea() < 0.5 ? clair : fonce; x.fillRect(alea() * w, alea() * h, 2, 2); } };

  // caoutchouc : dalles de 1 m, mouchetures dont quelques-unes violettes
  const texCaoutchouc = (() => { const [c, x] = toile(512, 512); x.fillStyle = '#1d1c22'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { const v = alea(), s = 1 + alea() * 2.2; x.fillStyle = v < 0.025 ? 'rgba(175,95,255,.75)' : v < 0.45 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.35)'; x.fillRect(alea() * 512, alea() * 512, s, s); }
    x.strokeStyle = 'rgba(0,0,0,.8)'; x.lineWidth = 4; x.strokeRect(0, 0, 512, 512);
    return tex(c, 1, 1); })();
  // vinyle gris des bureaux : lattes de 2 m
  const texVinyle = (() => { const [c, x] = toile(512, 512);
    for (let r = 0; r < 4; r++) for (let k = -1; k < 2; k++) { const y = r * 128, x0 = k * 512 + (r % 2) * 256; x.fillStyle = `hsl(250, 6%, ${46 + alea() * 8}%)`; x.fillRect(x0, y, 512, 128); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 2; x.strokeRect(x0, y, 512, 128); }
    return tex(c, 0.5, 0.5); })();
  // plancher de bois de l'accueil : lattes de 1,2 m sur 15 cm (l'image fait 2,4 m sur 1,2 m)
  const texBois = (() => { const [c, x] = toile(512, 256);
    for (let r = 0; r < 8; r++) for (let k = -1; k < 3; k++) { const y = r * 32, x0 = k * 256 + (r * 97) % 256; x.fillStyle = `hsl(${26 + alea() * 7}, ${30 + alea() * 12}%, ${36 + alea() * 9}%)`; x.fillRect(x0, y, 256, 32);
      for (let i = 0; i < 5; i++) { x.fillStyle = 'rgba(50,25,8,.14)'; x.fillRect(x0, y + 3 + alea() * 26, 256, 1); }
      x.strokeStyle = 'rgba(25,12,4,.6)'; x.lineWidth = 1.5; x.strokeRect(x0, y, 256, 32); }
    return tex(c, 1 / 2.4, 1 / 1.2); })();
  // tapis d'entrée côtelé
  const texEntree = (() => { const [c, x] = toile(256, 256); x.fillStyle = '#141217'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 8) { x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(i, 0, 3, 256); }
    return tex(c, 1, 1); })();
  // carreaux de 30 cm des vestiaires et des toilettes
  const texCarreaux = (() => { const [c, x] = toile(256, 256), n = 4, p = 256 / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = `hsl(250, 7%, ${44 + alea() * 7}%)`; x.fillRect(i * p, j * p, p, p); }
    grain(x, 256, 256, 1500, 'rgba(255,255,255,.05)', 'rgba(0,0,0,.06)');
    x.fillStyle = 'rgba(225,222,235,.55)'; for (let i = 0; i <= n; i++) { x.fillRect(i * p - 1.5, 0, 3, 256); x.fillRect(0, i * p - 1.5, 256, 3); }
    return tex(c, 1 / 1.2, 1 / 1.2); })();
  // béton du palier de l'escalier et du trottoir
  const texBeton = (() => { const [c, x] = toile(256, 256); x.fillStyle = '#58555f'; x.fillRect(0, 0, 256, 256); grain(x, 256, 256, 5000, 'rgba(255,255,255,.05)', 'rgba(0,0,0,.08)'); return tex(c, 0.5, 0.5); })();
  const texTrottoir = (() => { const [c, x] = toile(256, 256); x.fillStyle = '#48454f'; x.fillRect(0, 0, 256, 256); grain(x, 256, 256, 3000, 'rgba(255,255,255,.05)', 'rgba(0,0,0,.1)');
    x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256); return tex(c, 1 / 1.5, 1 / 1.5); })();
  // hachures de l'autre local, comme sur les plans
  const texHachures = (() => { const [c, x] = toile(256, 256); x.fillStyle = '#121016'; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(205,180,255,.16)'; x.lineWidth = 5; for (let i = -256; i < 512; i += 32) { x.beginPath(); x.moveTo(i, 256); x.lineTo(i + 256, 0); x.stroke(); }
    return tex(c, 0.5, 0.5); })();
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
  // grille de plan autour du bâtiment (80 m), qui s'efface au loin
  const GR = 80;
  const texGrille = (() => { const n = petit ? 1024 : 2048, px = n / GR, [c, x] = toile(n, n);
    for (let i = 0; i <= GR; i++) { const fort = i % 5 === 0, e = fort ? 2 : 1; x.fillStyle = fort ? 'rgba(170,100,255,.36)' : 'rgba(170,100,255,.15)'; x.fillRect(i * px - e / 2, 0, e, n); x.fillRect(0, i * px - e / 2, n, e); }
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
    porcelaine: std('#f4f4f8', { roughness: 0.18 }),
    bois: std('#c29669', { roughness: 0.72 }),
    gris: std('#5f5c69', { roughness: 0.7 }),
    mousse: std('#2c2a32', { roughness: 0.92 }),
    ecran: std('#08070c', { emissive: '#9a5cff', emissiveIntensity: 1.25, roughness: 0.25 }),
    rouge: std('#d23b3b', { roughness: 0.7 }), bleu: std('#2c5fd3', { roughness: 0.7 }), jaune: std('#e5b43a', { roughness: 0.7 }), vert: std('#2e9a58', { roughness: 0.7 }),
    plante: std('#2f7d48', { roughness: 0.8 }),
    miroir: std('#d3dbee', { metalness: 1, roughness: 0.05, envMapIntensity: 1.4 }),
    verre: new T.MeshStandardMaterial({ color: '#b8cbf0', transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.3, depthWrite: false }),
    marche: std('#6f6b78', { roughness: 0.8 }),
  };
  const matMur = std('#ffffff', { vertexColors: true, roughness: 0.88 });   // murs : une couleur par face (peinture, dehors, dessus)
  const LED_ON = new T.Color('#b977ff'), LED_OFF = new T.Color('#24113f');
  const matLed = new T.MeshBasicMaterial({ color: doux ? LED_OFF.clone() : LED_ON.clone(), toneMapped: false });
  const matLogo = new T.MeshBasicMaterial({ map: texLogo, transparent: true, toneMapped: false, opacity: doux ? 0.12 : 1 });
  const matHalo = new T.MeshBasicMaterial({ map: texLueur, color: '#8b3dff', transparent: true, opacity: doux ? 0 : 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
  const matLogoComptoir = new T.MeshBasicMaterial({ map: texLogo, transparent: true, toneMapped: false });
  const matWC = new T.MeshBasicMaterial({ map: texWC, transparent: true });
  const propre = m => { m.userData.propre = true; return m; };   // matériau qui n'appartient qu'à un seul objet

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

  /* ---------- modèles des appareils et du mobilier (repère local : l'utilisateur regarde vers +z) ---------- */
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
      const yb = 1.47, zb = zf + 0.11;   // barre olympique sur les crochets, manchons violets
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
    // casiers fermés : colonnes × rangées de portes violettes, cadenas et numéro
    casiers(m) {
      const L = m.long || 2.3, nc = m.colonnes || 5, nr = m.rangees || 2, Hc = 1.85, D = 0.45, socle = 0.1, w = L / nc, h = (Hc - socle - 0.05) / nr;
      bx(L - 0.04, socle, D - 0.06, M.noir, 0, socle / 2, -0.03);
      bx(L, Hc - socle, D - 0.03, M.cadre, 0, socle + (Hc - socle) / 2, -0.015);
      bx(L + 0.02, 0.035, D + 0.01, M.cadre2, 0, Hc + 0.0175, 0);
      for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) {
        const x = -L / 2 + (i + 0.5) * w, y = socle + 0.025 + (j + 0.5) * h;
        bx(w - 0.016, h - 0.016, 0.02, M.violetFonce, x, y, D / 2 - 0.01);
        bx(w * 0.5, 0.06, 0.004, M.noir, x, y + h / 2 - 0.12, D / 2 + 0.001);   // fente d'aération
        bx(0.05, 0.03, 0.004, M.blanc, x, y + h / 2 - 0.05, D / 2 + 0.001);   // numéro
        bx(0.03, 0.08, 0.03, M.chrome, x + w / 2 - 0.06, y - 0.05, D / 2 + 0.012);   // poignée et cadenas
      }
    },
    banquette(m) {
      const L = m.long || 1.6, np = Math.max(2, Math.round(L / 1.1) + 1);
      pd(L, 0.05, 0.38, 0.02, M.bois, 0, 0.45, 0);
      for (let i = 0; i < np; i++) { const x = -L / 2 + 0.1 + i * (L - 0.2) / (np - 1); for (const sz of [-1, 1]) bx(0.05, 0.43, 0.05, M.cadre, x, 0.215, sz * 0.14); }
      bx(L - 0.1, 0.02, 0.3, M.cadre, 0, 0.12, 0);   // tablette à souliers
      for (let x = -L / 2 + 0.3; x < L / 2 - 0.2; x += 0.45) if (alea() < 0.45) { const c = alea() < 0.35 ? M.violet : M.blanc; pd(0.11, 0.09, 0.28, 0.04, c, x - 0.07, 0.175, 0); pd(0.11, 0.09, 0.28, 0.04, c, x + 0.07, 0.175, 0.02); }
    },
    // comptoir de vente : façade noire au logo côté clients (+z), caisse côté employé
    comptoirVente(m) {
      const L = m.long || 4.6, Hc = 1.05, D = 0.66;
      bx(L, Hc - 0.05, 0.05, M.noir, 0, (Hc - 0.05) / 2, D / 2 - 0.025);
      pl(1.5, 1.5 / RATIO_LOGO, matLogoComptoir, -L * 0.2, 0.6, D / 2 + 0.002);
      bx(L - 0.1, 0.025, 0.012, M.violet, 0, 0.1, D / 2 + 0.004);   // filet lumineux au pied
      bx(L + 0.1, 0.05, D + 0.08, M.blanc, 0, Hc - 0.025, 0.02);
      for (const s of [-1, 1]) bx(0.05, Hc - 0.05, D, M.noir, s * (L / 2 - 0.025), (Hc - 0.05) / 2, 0);
      bx(L - 0.1, 0.03, D - 0.12, M.blanc, 0, 0.76, -0.05);
      bx(L - 0.1, 0.72, 0.03, M.noir, 0, 0.36, 0.0);
      dans(sous(-L * 0.24, 0.775, -0.1, 0, Math.PI, 0), () => { bx(0.07, 0.16, 0.05, M.cadre, 0, 0.08, 0.02); bx(0.44, 0.28, 0.03, M.cadre, 0, 0.3, 0); bx(0.4, 0.24, 0.004, M.ecran, 0, 0.3, 0.017); });
      bx(0.09, 0.035, 0.16, M.cadre, -L * 0.24 + 0.45, Hc + 0.017, 0.1);   // terminal de paiement
      for (let i = 0; i < 5; i++) { const x = L * 0.12 + i * 0.13; cy(0.04, 0.04, 0.2, i % 2 ? M.violet : M.noir, x, Hc + 0.1, 0.14, 0, 0, 0, 12); cy(0.042, 0.042, 0.04, M.blanc, x, Hc + 0.22, 0.14, 0, 0, 0, 12); }   // shakers
      cy(0.19, 0.19, 0.05, M.coussin, L * 0.2, 0.68, -0.62, 0, 0, 0, 18); cy(0.025, 0.025, 0.62, M.chrome, L * 0.2, 0.34, -0.62, 0, 0, 0, 8); cy(0.2, 0.22, 0.03, M.cadre, L * 0.2, 0.015, -0.62, 0, 0, 0, 18);
    },
    // présentoir de produits : tablettes éclairées, pots de suppléments
    presentoir(m) {
      const L = m.long || 1.9, D = 0.38, Hp = 1.9, coul = [M.violet, M.noir, M.blanc, M.violetFonce, M.gris];
      bx(L, Hp, 0.03, M.noir, 0, Hp / 2, -D / 2 + 0.015);
      for (const s of [-1, 1]) bx(0.03, Hp, D, M.noir, s * (L / 2 - 0.015), Hp / 2, 0);
      bx(L, 0.1, D, M.noir, 0, 0.05, 0); bx(L, 0.05, D, M.noir, 0, Hp - 0.025, 0);
      for (const y of [0.42, 0.82, 1.22]) {
        bx(L - 0.06, 0.025, D - 0.03, M.blanc, 0, y, 0.01); bx(L - 0.06, 0.012, 0.01, M.violet, 0, y + 0.004, D / 2 - 0.01);
        for (let x = -L / 2 + 0.14; x < L / 2 - 0.1; x += 0.19) { const r = 0.06 + alea() * 0.025, h = 0.16 + alea() * 0.1; cy(r, r, h, coul[Math.floor(alea() * coul.length)], x, y + 0.0125 + h / 2, 0.02, 0, 0, 0, 14); }
      }
      bx(L - 0.2, 0.3, 0.012, M.ecran, 0, 1.6, -D / 2 + 0.04);   // affiche lumineuse
    },
    plante() {
      cy(0.2, 0.15, 0.42, M.blanc, 0, 0.21, 0, 0, 0, 0, 18);
      for (const [x, y, z, r] of [[0, 0.62, 0, 0.2], [-0.08, 0.82, -0.05, 0.17], [0.07, 0.95, 0.06, 0.14], [-0.02, 1.1, -0.02, 0.11]]) sp(r, M.plante, x, y, z, 12);
    },
    chaise() {
      pd(0.46, 0.07, 0.44, 0.04, M.coussin, 0, 0.46, 0);
      pd(0.44, 0.42, 0.06, 0.03, M.coussin, 0, 0.76, -0.21, -0.08);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) cy(0.014, 0.014, 0.44, M.chrome, sx * 0.19, 0.22, sz * 0.17, 0, 0, 0, 8);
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
    toilette(m) {
      cy(0.17, 0.13, 0.4, M.porcelaine, 0, 0.2, 0.08, 0, 0, 0, 20); pd(0.38, 0.04, 0.46, 0.08, M.porcelaine, 0, 0.42, 0.06); pd(0.42, 0.36, 0.17, 0.03, M.porcelaine, 0, 0.62, -0.18);
      if (m.pmr) {   // toilette universelle : barre d'appui au mur et barre rabattable
        br([0.47, 0.75, -0.22], [0.47, 0.75, 0.5], 0.017, M.chrome); for (const z of [-0.22, 0.5]) br([0.47, 0.75, z], [0.52, 0.75, z], 0.015, M.chrome);
        br([-0.4, 0.75, -0.26], [-0.4, 0.75, 0.5], 0.017, M.chrome); br([-0.4, 0.62, -0.27], [-0.4, 0.88, -0.27], 0.03, M.chrome);
      }
    },
    lavabo() {
      pd(0.52, 0.14, 0.42, 0.04, M.porcelaine, 0, 0.84, 0.02); cy(0.08, 0.1, 0.76, M.porcelaine, 0, 0.38, -0.05, 0, 0, 0, 16);
      cy(0.012, 0.012, 0.14, M.chrome, 0, 0.98, -0.12, 0, 0, 0, 8); bx(0.03, 0.02, 0.1, M.chrome, 0, 1.04, -0.08);
      bx(0.5, 0.7, 0.015, M.miroir, 0, 1.55, -0.2);
    },
    // douche : bac, colonne de douche contre le mur (−z), tringle et rideau à moitié tiré à l'avant
    douche() {
      bx(0.9, 0.06, 0.9, M.porcelaine, 0, 0.03, 0); cy(0.04, 0.04, 0.006, M.chrome, 0, 0.062, 0, 0, 0, 0, 12);
      cy(0.013, 0.013, 1.25, M.chrome, 0.22, 1.38, -0.42, 0, 0, 0, 8); bx(0.16, 0.08, 0.06, M.chrome, 0.22, 1.05, -0.41);
      br([0.22, 2.0, -0.43], [0.22, 2.02, -0.3], 0.012, M.chrome); cy(0.09, 0.09, 0.02, M.chrome, 0.22, 2.0, -0.28, 0, 0, 0, 16);
      cy(0.012, 0.012, 0.92, M.chrome, 0, 2.06, 0.44, 0, 0, Q, 8);
      for (let i = 0; i < 6; i++) bx(0.085, 1.72, 0.01, M.violetFonce, -0.41 + i * 0.07, 1.19, 0.44 + (i % 2 ? 0.02 : -0.02), 0, i % 2 ? 0.55 : -0.55, 0);
    },
  };

  /* ---------- fusion des pièces par matériau (beaucoup moins d'appels de dessin) ---------- */
  const fusionner = gs => {
    let n = 0; gs.forEach(g => { n += g.attributes.position.count; });
    const avecC = gs.every(g => g.attributes.color), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = avecC ? new Float32Array(n * 3) : null; let o = 0;
    gs.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (col) col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); });
    const r = new T.BufferGeometry(); r.setAttribute('position', new T.BufferAttribute(pos, 3)); r.setAttribute('normal', new T.BufferAttribute(nor, 3)); if (col) r.setAttribute('color', new T.BufferAttribute(col, 3));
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
      const geo = fusionner(gs), mc = propre(m.clone()); mc.userData.e0 = mc.emissive.clone(); mc.userData.i0 = mc.emissiveIntensity; mc.userData.ecran = m === M.ecran; mats.push(mc);
      const me = new T.Mesh(geo, mc); me.castShadow = geo.boundingBox.max.y - geo.boundingBox.min.y > 0.06; me.receiveShadow = true; objet.add(me);
    }
    gardes.forEach(me => { me.receiveShadow = true; objet.add(me); });
    groupe.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    return { objet, mats };
  };

  /* ---------- les deux étages : dalles, sols, escaliers, et dehors (trottoir, local voisin) ---------- */
  const NIVG = { rdc: new T.Group(), ss: new T.Group() }, escG = new T.Group(), escV = new T.Group(), dehors = new T.Group();
  escG.add(escV); scene.add(NIVG.rdc, NIVG.ss, escG, dehors);
  const obstacles = [];
  // rectangle (x0, z0)-(x1, z1) dans le plan, avec ses trous ; coordonnées de texture en mètres
  const formeRect = (x0, z0, x1, z1, trous) => {
    const s = new T.Shape(); s.moveTo(x0, -z0); s.lineTo(x1, -z0); s.lineTo(x1, -z1); s.lineTo(x0, -z1); s.closePath();
    for (const [a, b, c, d] of trous || []) if (a >= x0 && c <= x1 && b >= z0 && d <= z1) { const h = new T.Path(); h.moveTo(a, -b); h.lineTo(a, -d); h.lineTo(c, -d); h.lineTo(c, -b); h.closePath(); s.holes.push(h); }
    return s;
  };
  const geoSol = (x0, z0, x1, z1, trous) => { const g = new T.ShapeGeometry(formeRect(x0, z0, x1, z1, trous)); g.rotateX(-Q); return g; };
  P.niveaux.forEach(n => {
    const [x0, z0, x1, z1] = n.emprise;
    if (n.id === 'rdc') {   // dalle percée des trémies d'escalier
      const geo = new T.ExtrudeGeometry(formeRect(x0 - 0.15, z0 - 0.15, x1 + 0.17, z1 + 0.15, n.trous), { depth: DALLE, bevelEnabled: false }); geo.rotateX(-Q); geo.translate(0, -DALLE, 0);
      const me = new T.Mesh(geo, propre(std('#141218', { roughness: 0.9 }))); me.receiveShadow = true; NIVG.rdc.add(me); obstacles.push(me);
    } else {
      const me = new T.Mesh(new T.BoxGeometry(x1 - x0 + 0.3, 0.3, z1 - z0 + 0.3), propre(std('#121017', { roughness: 0.9 }))); me.position.set((x0 + x1) / 2, -0.15, (z0 + z1) / 2); me.receiveShadow = true; NIVG.ss.add(me);
    }
  });
  const SOLS = { caoutchouc: [texCaoutchouc, 0.9], bois: [texBois, 0.55], entree: [texEntree, 0.95], vinyle: [texVinyle, 0.55], carreaux: [texCarreaux, 0.3], beton: [texBeton, 0.7] };
  const ySol = { rdc: 0.002, ss: 0.002 };
  P.sols.forEach(s => {
    const [map, r] = SOLS[s.type] || SOLS.caoutchouc, [x0, z0, x1, z1] = s.rect;
    const me = new T.Mesh(geoSol(x0, z0, x1, z1, NIV.get(s.niveau).trous), propre(new T.MeshStandardMaterial({ map, roughness: r })));
    me.position.y = ySol[s.niveau]; ySol[s.niveau] += 0.004; me.receiveShadow = true; NIVG[s.niveau].add(me);
  });
  (P.logosSol || []).forEach(lg => { const me = new T.Mesh(new T.PlaneGeometry(lg.larg, lg.larg / RATIO_LOGO), propre(new T.MeshBasicMaterial({ map: texLogo, transparent: true, opacity: 0.17, depthWrite: false })));
    me.rotation.x = -Q; me.position.set(lg.x, 0.036, lg.z); NIVG[lg.niveau].add(suivreLogo(me)); });
  // escaliers : marches pleines (du sous-sol au rez-de-chaussée), nez de marche violets, mains courantes
  (P.escaliers || []).forEach(e => {
    const [x0, z0] = e.bas, [x1, z1] = e.haut, L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, nm = 16, r = -Y_SS / nm, t = L / nm, a = -Math.atan2(uz, ux);
    const [ex0, ez0, ex1, ez1] = NIV.get('rdc').emprise, G = x1 >= ex0 && x1 <= ex1 && z1 >= ez0 && z1 <= ez1 ? escG : escV;   // arrive au rez-de-chaussée, ou chez le voisin
    const s = new T.Shape(); s.moveTo(0, 0);
    for (let i = 0; i < nm; i++) { s.lineTo(i * t, (i + 1) * r); s.lineTo((i + 1) * t, (i + 1) * r); }
    s.lineTo(L, 0); s.closePath();
    const geo = new T.ExtrudeGeometry(s, { depth: e.larg, bevelEnabled: false }); geo.translate(0, 0, -e.larg / 2); geo.rotateY(a); geo.translate(x0, 0, z0);
    const me = new T.Mesh(geo, M.marche); me.castShadow = me.receiveShadow = true; G.add(me); obstacles.push(me);
    const nez = []; for (let i = 0; i < nm; i++) { const b = new T.BoxGeometry(0.05, 0.014, e.larg - 0.02).toNonIndexed(); b.translate(i * t + 0.025, (i + 1) * r + 0.007, 0); b.rotateY(a); b.translate(x0, 0, z0); nez.push(b); }
    G.add(new T.Mesh(fusionner(nez), M.violet));
    CIBLE = G; for (const sd of [-1, 1]) { const ox = -uz * sd * (e.larg / 2 - 0.06), oz = ux * sd * (e.larg / 2 - 0.06); br([x0 + ox, 0.9, z0 + oz], [x1 + ox, -Y_SS + 0.9, z1 + oz], 0.022, M.chrome); } CIBLE = null;
  });
  // dehors, au niveau de la rue : trottoir, local voisin hachuré, grille du plan ; visibles seulement quand le rez-de-chaussée est en place
  const matsDehors = [];
  const dehorsMat = m => { m.transparent = true; matsDehors.push(m); return m; };
  if (P.voisin) { const [x0, z0, x1, z1] = P.voisin.rect;
    const bloc = new T.Mesh(new T.BoxGeometry(x1 - x0, DALLE, z1 - z0), dehorsMat(std('#100e14', { roughness: 0.95 }))); bloc.position.set((x0 + x1) / 2, -DALLE / 2, (z0 + z1) / 2); dehors.add(bloc); obstacles.push(bloc);
    const dessus = new T.Mesh(geoSol(x0, z0, x1, z1), dehorsMat(new T.MeshBasicMaterial({ map: texHachures }))); dessus.position.y = 0.003; dehors.add(dessus); }
  const trottoir = new T.Mesh(geoSol(-6, -3.2, BAT.x1 + 6, -0.15), dehorsMat(new T.MeshStandardMaterial({ map: texTrottoir, roughness: 0.85 }))); trottoir.position.y = -0.02; trottoir.receiveShadow = true; dehors.add(trottoir);
  const bordure = new T.Mesh(new T.BoxGeometry(BAT.x1 + 12, DALLE, 3.05), dehorsMat(std('#19171e', { roughness: 0.9 }))); bordure.position.set(BAT.x1 / 2, -0.02 - DALLE / 2, -1.675); dehors.add(bordure);
  const grilleHaut = (() => { const g = new T.ShapeGeometry(formeRect(CX - GR / 2, CZ - GR / 2, CX + GR / 2, CZ + GR / 2, [[BAT.x0 - 0.15, BAT.z0 - 0.15, BAT.x1 + 0.15, BAT.z1 + 0.15]])); g.rotateX(-Q);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - CX) / GR + 0.5, (uv.getY(i) + CZ) / GR + 0.5);
    const me = new T.Mesh(g, new T.MeshBasicMaterial({ map: texGrille, transparent: true, depthWrite: false })); me.position.y = -DALLE - 0.02; me.renderOrder = -1; dehors.add(me); return me; })();
  const grilleBas = new T.Mesh(new T.PlaneGeometry(GR, GR), new T.MeshBasicMaterial({ map: texGrille, transparent: true, depthWrite: false })); grilleBas.rotation.x = -Q; grilleBas.position.set(CX, Y_SS - 0.32, CZ); grilleBas.renderOrder = -1; scene.add(grilleBas);

  /* ---------- murs : pièces fusionnées par hauteur, coupées une à une quand elles cachent la vue ---------- */
  const COUL = { cap: '#2b2933', ext: '#35323c', mur: '#dcd9e3', sombre: '#1d1c23', violet: '#4b1aa3', cadre: '#24232b', porte: '#ebe9f1', chrome: '#c9c8d2' };
  Object.keys(COUL).forEach(k => { COUL[k] = new T.Color(COUL[k]); });
  const EPAIS = { ext: 0.3, vitrine: 0.3, mitoyen: 0.34, int: 0.12, verre: 0.1 };
  const OUVERT = rad(75);
  const murs = new Map();
  P.murs.forEach((w, i) => {
    const n = NIV.get(w.niveau), g = NIVG[w.niveau], Hm = n.hauteur, ep = EPAIS[w.type] || 0.12, [ex0, ez0, ex1, ez1] = n.emprise;
    const [ax, az] = w.de, [bx2, bz] = w.a, dx = bx2 - ax, dz = bz - az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux, ang = -Math.atan2(dz, dx);
    const conv = c => Math.abs(ux) > Math.abs(uz) ? (c - ax) / ux : (c - az) / uz;
    // couleur de chaque côté du mur : dehors (hors de l'étage) ou peinture ; la teinte va au côté tourné vers le centre de l'étage
    const mx = ax + dx / 2, mz = az + dz / 2, cxn = (ex0 + ex1) / 2, czn = (ez0 + ez1) / 2;
    const cote = s => { const px = mx + s * nx * 1.2, pz = mz + s * nz * 1.2; if (!(px > ex0 && px < ex1 && pz > ez0 && pz < ez1)) return COUL.ext;
      return w.teinte && ((cxn - mx) * nx + (czn - mz) * nz) * s > 0 ? COUL[w.teinte] : COUL.mur; };
    const cPlus = cote(1), cMoins = cote(-1);
    const plein = k => k === 4 ? cPlus : k === 5 ? cMoins : COUL.cap;   // faces de la boîte : +x, −x, +y, −y, +z (côté +n), −z
    const uni = c => () => c;
    const seaux = new Map();
    const ajouter = (geo, y0, y1, mat) => { const k = y0.toFixed(3) + '|' + y1.toFixed(3) + '|' + mat.uuid; if (!seaux.has(k)) seaux.set(k, { y0, y1, mat, gs: [] }); seaux.get(k).gs.push(geo); };
    const colorer = (geo, f) => { const nv = geo.attributes.position.count, c = new Float32Array(nv * 3); for (let v = 0; v < nv; v++) f(Math.floor(v / 6)).toArray(c, v * 3); geo.setAttribute('color', new T.BufferAttribute(c, 3)); return geo; };
    // une pièce : de u0 à u1 le long du mur, de y0 à y1, épaisseur e
    const piece = (u0, u1, y0, y1, e, faces, mat = matMur) => {
      if (u1 - u0 < 0.005 || y1 - y0 < 0.005) return;
      const geo = new T.BoxGeometry(u1 - u0, y1 - y0, e).toNonIndexed(), cu = (u0 + u1) / 2;
      if (mat === matMur) colorer(geo, faces);
      geo.translate(0, (y1 - y0) / 2, 0); geo.rotateY(ang); geo.translate(ax + ux * cu, 0, az + uz * cu);
      ajouter(geo, y0, y1, mat);
    };
    // battant de porte : charnière à uh, ouverture vers du (±1), largeur w, ouvert vers le côté cote (±1) d'un angle donné
    const battant = (uh, du, w2, cote2, angle) => {
      const dirx = Math.cos(angle) * du * ux + Math.sin(angle) * cote2 * nx, dirz = Math.cos(angle) * du * uz + Math.sin(angle) * cote2 * nz, a2 = -Math.atan2(dirz, dirx);
      const hx = ax + ux * (uh + du * 0.04), hz = az + uz * (uh + du * 0.04), lw = w2 - 0.08;
      const geo = colorer(new T.BoxGeometry(lw, 2.04, 0.045).toNonIndexed(), uni(COUL.porte)); geo.translate(lw / 2, 1.02, 0); geo.rotateY(a2); geo.translate(hx, 0, hz); ajouter(geo, 0, 2.04, matMur);
      const poi = colorer(new T.BoxGeometry(0.13, 0.03, 0.12).toNonIndexed(), uni(COUL.chrome)); poi.translate(lw - 0.12, 0.015, 0); poi.rotateY(a2); poi.translate(hx, 0, hz); ajouter(poi, 1.0, 1.03, matMur);
    };
    const e0 = -ep / 2, e1 = L + ep / 2, cadre = uni(COUL.cadre);
    if (w.type === 'vitrine') {   // façade vitrée : allège, vitrage, meneaux, bandeau, porte d'entrée à deux battants
      const [pa, pb] = w.porte.map(conv).sort((a, b) => a - b), Hv = 2.62, pm = (pa + pb) / 2;
      piece(e0, pa, 0, 0.45, ep, uni(COUL.cap)); piece(pb, e1, 0, 0.45, ep, uni(COUL.cap)); piece(e0, e1, Hv, Hm, ep, plein);
      piece(e0, pa, 0.45, Hv, 0.02, null, M.verre); piece(pb, e1, 0.45, Hv, 0.02, null, M.verre);
      const mn = [pa, pb]; for (let u = 1.6; u < L - 0.2; u += 1.6) if (u < pa - 0.3 || u > pb + 0.3) mn.push(u);
      mn.forEach(u => piece(u - 0.035, u + 0.035, 0.45, Hv, 0.1, cadre));
      piece(pa, pa + 0.05, 0, Hv, 0.08, cadre); piece(pb - 0.05, pb, 0, Hv, 0.08, cadre); piece(pm - 0.025, pm + 0.025, 0, Hv, 0.06, cadre);
      piece(pa, pb, 0, 0.06, 0.08, cadre); piece(pa, pb, Hv - 0.06, Hv, 0.08, cadre);
      piece(pa + 0.05, pm - 0.025, 0.06, Hv - 0.06, 0.02, null, M.verre); piece(pm + 0.025, pb - 0.05, 0.06, Hv - 0.06, 0.02, null, M.verre);
      for (const s of [-1, 1]) piece(pm + s * 0.12 - 0.015, pm + s * 0.12 + 0.015, 0.8, 1.6, 0.16, uni(COUL.chrome));
    } else if (w.type === 'verre') {   // cloison vitrée du vestibule, avec sa porte
      const Hv = 2.5, pv = w.porteVerre ? w.porteVerre.map(conv).sort((a, b) => a - b) : null;
      piece(e0, e1, 0, 0.06, ep, cadre); piece(e0, e1, Hv, Hv + 0.06, ep, cadre); piece(e0, e1, Hv + 0.06, Hm, ep, plein);
      piece(e0, e1, 0.06, Hv, 0.02, null, M.verre);
      const mn = [e0 + 0.03, e1 - 0.03]; for (let u = 1.2; u < L - 0.3; u += 1.2) if (!pv || u < pv[0] - 0.2 || u > pv[1] + 0.2) mn.push(u);
      if (pv) mn.push(pv[0] + 0.03, pv[1] - 0.03);
      mn.forEach(u => piece(u - 0.03, u + 0.03, 0.06, Hv, 0.07, cadre));
      if (pv) piece(pv[1] - 0.17, pv[1] - 0.14, 0.85, 1.45, 0.14, uni(COUL.chrome));
    } else {   // mur plein : portes (cadre, linteau, battant) et passages pleine hauteur
      const ouv = [...(w.portes || []).map(p => ({ p, u: [conv(p.de), conv(p.a)].sort((a, b) => a - b) })), ...(w.passages || []).map(p => ({ u: p.map(conv).sort((a, b) => a - b) }))].sort((a, b) => a.u[0] - b.u[0]);
      let u0 = e0;
      for (const o of ouv) {
        const [a, b] = o.u; piece(u0, a, 0, Hm, ep, plein); u0 = b;
        if (!o.p) continue;
        piece(a, b, 2.1, Hm, ep, plein);
        piece(a, a + 0.04, 0, 2.1, ep + 0.02, cadre); piece(b - 0.04, b, 0, 2.1, ep + 0.02, cadre); piece(a, b, 2.06, 2.1, ep + 0.02, cadre);
        const uh = conv(o.p.charniere === 'a' ? o.p.a : o.p.de), uo = conv(o.p.charniere === 'a' ? o.p.de : o.p.a);
        battant(uh, Math.sign(uo - uh), Math.abs(uo - uh), o.p.cote || 1, o.p.fermee ? 0 : OUVERT);
      }
      piece(u0, e1, 0, Hm, ep, plein);
    }
    const contenant = new T.Group(), pieces = []; g.add(contenant);
    for (const s of seaux.values()) {
      const me = new T.Mesh(fusionner(s.gs), s.mat); me.position.y = s.y0;
      if (s.mat === M.verre) me.renderOrder = 1; else { me.receiveShadow = true; obstacles.push(me); }
      contenant.add(me); pieces.push({ me, y0: s.y0, y1: s.y1 });
    }
    let led = null;
    if (w.type !== 'int' && w.type !== 'verre') { led = new T.Mesh(new T.BoxGeometry(L + ep, 0.03, 0.06), matLed); led.position.set(ax + ux * L / 2, Hm, az + uz * L / 2); led.rotation.y = ang; g.add(led); }
    const decos = new T.Group(); g.add(decos);
    murs.set(w.id, { w, niveau: w.niveau, pieces, decos, led, L, p: { x: ax, z: az }, u: { x: ux, z: uz }, n: { x: nx, z: nz }, Ht: Hm, h: Hm, hv: -1,
      tol: w.type === 'int' || w.type === 'verre' ? 1.5 : 8, t0: 0.05 + i / Math.max(1, P.murs.length - 1) * 1.2 });
  });

  /* ---------- décor des murs (miroirs, tableau, horloge, minuterie, logos, pictogrammes) ---------- */
  const FACE = { 'x+': Q, 'x-': -Q, 'z+': 0, 'z-': Math.PI };
  const DECOS = {
    miroir(d) { bx(d.larg + 0.06, d.haut + 0.06, 0.02, M.cadre, 0, 0, -0.008); bx(d.larg, d.haut, 0.012, M.miroir, 0, 0, 0.004); },
    minuterie(d) { bx(d.larg + 0.08, d.haut + 0.08, 0.06, M.noir, 0, 0, 0.01); pl(d.larg, d.haut, new T.MeshBasicMaterial({ map: texMinuterie, toneMapped: false }), 0, 0, 0.042); },
    tableau(d) { bx(d.larg + 0.05, d.haut + 0.05, 0.025, M.cadre2, 0, 0, 0.0); pl(d.larg, d.haut, new T.MeshStandardMaterial({ map: texTableau, roughness: 0.35 }), 0, 0, 0.014); bx(d.larg * 0.6, 0.03, 0.07, M.cadre2, 0, -d.haut / 2 - 0.03, 0.035); },
    horloge(d) { bx(d.larg + 0.05, d.haut + 0.05, 0.05, M.noir, 0, 0, 0.012); pl(d.larg, d.haut, new T.MeshBasicMaterial({ map: texHorloge, toneMapped: false }), 0, 0, 0.039); },
    logo(d) { const h = d.larg / RATIO_LOGO; if (d.halo !== false) pl(d.larg * 1.9, h * 4.2, matHalo, 0, 0, 0.002).renderOrder = 2; const l = suivreLogo(pl(d.larg, h, matLogo, 0, 0, 0.006)); l.renderOrder = 3; },
    pictoWC() { pl(0.24, 0.24, matWC, 0, 0, 0.003); },
  };
  const hautDeco = d => ({ miroir: d.haut + 0.06, minuterie: d.haut + 0.08, tableau: d.haut + 0.05, horloge: d.haut + 0.05, logo: d.larg / RATIO_LOGO, pictoWC: 0.24 }[d.type] || 0);
  P.decors.forEach(d => {
    const mur = murs.get(d.mur); if (!mur || !DECOS[d.type]) return;
    const g = new T.Group(); g.position.set(d.x, d.y || 0, d.z); g.rotation.y = FACE[d.face] || 0; g.userData.haut = (d.y || 0) + hautDeco(d) / 2; mur.decos.add(g);
    CIBLE = g; DECOS[d.type](d); CIBLE = null;
  });

  /* ---------- poteaux d'acier des plans, gainés de mousse comme dans un gym ; ils montent avec les murs et s'abaissent en vue Plan ---------- */
  const matPoteau = std('#2a2830', { metalness: 0.35, roughness: 0.5 });
  (P.poteaux || []).forEach((pt, i) => P.niveaux.forEach(n => {
    if (pt.niveaux && !pt.niveaux.includes(n.id)) return;
    const pieces = [];
    const morceau = (l, y0, y1, mat) => {
      const geo = new T.BoxGeometry(l, y1 - y0, l); geo.translate(0, (y1 - y0) / 2, 0);
      const me = new T.Mesh(geo, mat); me.position.set(pt.x, y0, pt.z); me.castShadow = me.receiveShadow = true; NIVG[n.id].add(me); obstacles.push(me); pieces.push({ me, y0, y1 });
    };
    morceau(0.2, 0, n.hauteur, matPoteau);   // poteau carré de 20 cm
    morceau(0.36, 0, 1.8, M.mousse);         // protecteur de mousse
    morceau(0.366, 1.5, 1.58, M.violet);     // bande violette
    murs.set(`poteau-${n.id}-${i}`, { niveau: n.id, pieces, decos: new T.Group(), led: null, fixe: true, L: 0.36, p: { x: pt.x - 0.18, z: pt.z }, u: { x: 1, z: 0 }, n: { x: 0, z: 1 },
      Ht: n.hauteur, h: n.hauteur, hv: -1, tol: 0, t0: 0.6 + i * 0.25 });
  }));

  /* ---------- appareils et mobilier ---------- */
  const machines = [], cibles = [];
  const ordreZone = new Map(P.zones.map((z, i) => [z.id, i]));
  P.machines.forEach(d => {
    const f = MODELES[d.type]; if (!f) return;
    const niveau = niveauDe(d.zone), brut = new T.Group(); CIBLE = brut; f(d); CIBLE = null;
    const { objet, mats } = cuire(brut);
    objet.position.set(d.x, 0, d.z); objet.rotation.y = rad(d.rot || 0); NIVG[niveau].add(objet); objet.updateMatrixWorld(true);
    const boite = new T.Box3().setFromObject(objet);   // repère de l'étage (les groupes d'étage sont encore à zéro)
    const m = { d, k: machines.length, type: d.type === 'rack' && d.demi ? 'demi' : d.type, zone: d.zone, niveau, decor: !!d.decor, objet, mats, boite, centre: boite.getCenter(new T.Vector3()), taille: boite.getSize(new T.Vector3()), h: 0, t0: 0 };
    if (!m.decor) objet.traverse(o => { if (o.isMesh) { o.userData.machine = m; cibles.push(o); } });
    machines.push(m);
  });
  machines.slice().sort((a, b) => (ordreZone.get(a.zone) - ordreZone.get(b.zone)) || (a.d.x - b.d.x)).forEach((m, i, t) => { m.t0 = 0.5 + i * 1.3 / t.length; });
  const visables = cibles.concat(obstacles);
  const ecrans = []; machines.forEach(m => m.mats.forEach(mt => { if (mt.userData.ecran) ecrans.push(mt); }));

  /* ---------- zones au sol ---------- */
  const zones = new Map();
  P.zones.forEach(z => {
    const [x0, z0, x1, z1] = z.rect, w = x1 - x0, d = z1 - z0, cw = Math.min(1024, Math.round(w * 48)), ch = Math.min(1024, Math.round(d * 48)), [c, x] = toile(cw, ch), mg = 8;
    x.fillStyle = 'rgba(162,59,255,.16)'; arrondi(x, mg, mg, cw - 2 * mg, ch - 2 * mg, 18); x.fill();
    x.lineWidth = 5; x.strokeStyle = 'rgba(205,180,255,.95)'; x.shadowColor = '#a23bff'; x.shadowBlur = 12; arrondi(x, mg, mg, cw - 2 * mg, ch - 2 * mg, 18); x.stroke();
    const mat = new T.MeshBasicMaterial({ map: tex(c), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    const me = new T.Mesh(new T.PlaneGeometry(w, d), mat); me.rotation.x = -Q; me.position.set((x0 + x1) / 2, 0.045, (z0 + z1) / 2); me.renderOrder = 2; me.userData.sansFondu = true; NIVG[z.niveau].add(me);
    zones.set(z.id, { z, niveau: z.niveau, mat, a: 0, centreL: new T.Vector3((x0 + x1) / 2, 0.4, (z0 + z1) / 2), boiteL: new T.Box3(new T.Vector3(x0 - 0.3, 0, z0 - 0.3), new T.Vector3(x1 + 0.3, 2.3, z1 + 0.3)) });
  });
  // contour de l'appareil choisi : un rectangle arrondi d'épaisseur constante, ajusté à sa taille
  const geoContour = (w, d) => {
    const ep = 0.075, a = w / 2 + 0.3, b = d / 2 + 0.3, r = Math.min(0.5, a, b);
    const rr = (s, a, b, r) => { s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b);
      s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; };
    const s = rr(new T.Shape(), a, b, r); s.holes.push(rr(new T.Path(), a - ep, b - ep, Math.max(0.02, r - ep))); return new T.ShapeGeometry(s, 10);
  };
  const anneau = new T.Mesh(geoContour(1, 1), new T.MeshBasicMaterial({ color: '#b977ff', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
  anneau.rotation.x = -Q; anneau.renderOrder = 3; anneau.visible = false; scene.add(anneau);
  let anneauDe = null;

  /* ---------- lumières ---------- */
  const hemi = new T.HemisphereLight('#e6deff', '#1a1524', 0.75); scene.add(hemi);
  const soleil = new T.DirectionalLight('#fffaf2', 1.45); soleil.position.set(CX + 9, 22, CZ + 12); soleil.target.position.set(CX, -1.5, CZ); scene.add(soleil, soleil.target);
  soleil.castShadow = true; Object.assign(soleil.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 2, far: 70 }); soleil.shadow.camera.updateProjectionMatrix();
  soleil.shadow.mapSize.set(petit ? 1024 : 2048, petit ? 1024 : 2048); soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.02;
  const neonR = new T.PointLight('#9d4dff', 2.6, 10, 1.6), neonS = new T.PointLight('#9d4dff', 2.6, 10, 1.6); scene.add(neonR, neonS);   // un néon par étage, près de son logo
  neonR.position.set(0.7, 2.4, 11.9); neonS.position.set(0.7, Y_SS + 1.9, 10.3);
  let kNeon = 1;

  /* ---------- état des étages : soulèvement et fondu du rez-de-chaussée ---------- */
  const etat = { lift: LE, f: 1 }, cibleEtat = { lift: LE, f: 1 };
  const decal = (niv, lift) => niv === 'ss' ? Y_SS : lift;
  NIVG.ss.position.y = Y_SS; escG.position.y = Y_SS;
  // le rez-de-chaussée a ses propres matériaux, qu'on efface en baissant leur opacité. Ils sont « transparents » dès le départ :
  // three compile un matériau opaque avec l'alpha forcé à 1, et le basculer ensuite ne recompile pas le nuanceur.
  const fondu = [];
  (() => {
    const clones = new Map();
    NIVG.rdc.traverse(o => {
      if (!o.isMesh || o.userData.sansFondu) return;
      const m = o.material;
      if (m.transparent && o.renderOrder === 0) o.renderOrder = 1;   // ce qui était déjà transparent (vitres, logos) reste dessiné après le reste
      if (m.userData.propre) { if (!m.userData.fondu) { m.userData.fondu = true; fondu.push({ m, op: m.opacity }); m.transparent = true; } return; }
      if (!clones.has(m)) { const c = propre(m.clone()); c.userData.fondu = true; c.transparent = true; clones.set(m, c); fondu.push({ o: m, m: c }); }
      o.material = clones.get(m);
    });
  })();
  const appliquerFondu = f => {
    for (const e of fondu) {
      if (e.o) { e.m.color.copy(e.o.color); e.m.opacity = e.o.opacity * f; }
      else e.m.opacity = e.op * f;
    }
  };
  const ombresRdc = []; NIVG.rdc.traverse(o => { if (o.isMesh && o.castShadow) ombresRdc.push(o); });
  let fApplique = -1, ombresRdcOn = true, couvert = false, fDehors = 0;
  const appliquerEtat = () => {
    NIVG.rdc.position.y = etat.lift; NIVG.rdc.visible = etat.f > 0.01;
    if (etat.f !== fApplique || !introFini) { fApplique = etat.f; appliquerFondu(etat.f); }
    fDehors = etat.f * (1 - lisse(0.02, 0.9, etat.lift)); dehors.visible = fDehors > 0.01; escV.visible = fDehors < 0.5;
    matsDehors.forEach(m => { m.opacity = fDehors; }); grilleHaut.material.opacity = fDehors; grilleBas.material.opacity = 1 - fDehors;
    const c = etat.lift < 0.02 && etat.f > 0.999; if (c !== couvert) { couvert = c; NIVG.ss.visible = !c; rendu.shadowMap.needsUpdate = true; }
    const on = etat.lift < 0.05 && etat.f > 0.5; if (on !== ombresRdcOn) { ombresRdcOn = on; ombresRdc.forEach(me => { me.castShadow = on; }); rendu.shadowMap.needsUpdate = true; }
    neonR.position.y = etat.lift + 2.4; neonR.intensity = 2.6 * kNeon * etat.f; neonS.intensity = couvert ? 0 : 2.6 * kNeon;
  };
  const suivreEtat = (dt, v) => {
    const k = v >= 99 ? 1 : 1 - Math.exp(-dt * v);
    for (const p of ['lift', 'f']) { etat[p] += (cibleEtat[p] - etat[p]) * k; if (Math.abs(cibleEtat[p] - etat[p]) < 0.002) etat[p] = cibleEtat[p]; }
  };

  /* ---------- étiquettes HTML posées sur la 3D ---------- */
  const calque = document.createElement('div'); calque.className = 'etiquettes'; calque.setAttribute('aria-hidden', 'true'); hote.appendChild(calque);
  const etiq = (texte, cls, pos, niveau) => { const el = document.createElement('div'); el.className = 'etiq' + (cls ? ' ' + cls : ''); const s = document.createElement('span'); s.textContent = texte; el.appendChild(s); calque.appendChild(el); return { el, s, p: pos || new T.Vector3(), niveau, on: false, vis: false }; };
  const groupesTypes = id => { const g = new Map(); machines.filter(m => m.zone === id && !m.decor).forEach(m => { if (!g.has(m.type)) g.set(m.type, []); g.get(m.type).push(m); });
    return [...g.values()].map(l => { const t = infoType(l[0]); return { liste: l, n: l.length, nom: l.length > 1 && t.pluriel ? t.pluriel : t.nom }; }); };
  const etiqVisite = new Map();
  zones.forEach((z, id) => etiqVisite.set(id, groupesTypes(id).map(g => {
    const p = new T.Vector3(), loin = m => Math.hypot(m.centre.x - p.x, m.centre.z - p.z);
    g.liste.forEach(m => p.add(m.centre)); p.divideScalar(g.liste.length);
    let ref = g.liste;
    if (Math.max(...g.liste.map(loin)) > 1.6) { const m0 = g.liste.reduce((a, m) => loin(m) < loin(a) ? m : a); ref = [m0]; p.copy(m0.centre); }
    p.setY(Math.max(...ref.map(m => m.boite.max.y)) + 0.25);
    const e = etiq(g.n > 1 ? `${g.nom} ×${g.n}` : g.nom, 'visite', p, z.niveau); e.el.dataset.machine = ref[0].k; return e; })));
  const etiqSurvol = etiq('', 'survol'), etiqChoix = etiq('', 'choix');
  const etiqZones = new Map(); zones.forEach((z, id) => { const e = etiq(z.z.nom, 'zone cliquable', z.centreL.clone().setY(0.1), z.niveau); e.el.dataset.zone = id; e.centre = true; etiqZones.set(id, e); });
  // étiquette d'étage : à gauche du coin de l'étage le plus à gauche à l'écran, sinon à droite du plus à droite ; cachée si elle n'a pas la place
  const etiqNiveaux = P.niveaux.map(n => { const [x0, z0, x1, z1] = n.emprise, y = n.hauteur * 0.45, e = etiq(n.nom, 'niveau', new T.Vector3((x0 + x1) / 2, y, (z0 + z1) / 2), n.id);
    e.coins = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new T.Vector3(x, y, z)); e.droite = false; e.el.dataset.niveau = n.id; e.centre = true; return e; });
  const etiqCotes = [], etiqReperes = (P.reperes || []).map(r => { const e = etiq(r.texte, 'cote repere', new T.Vector3(r.x, 0.05, r.z), r.niveau); e.centre = true; return e; });
  P.niveaux.forEach(n => { const [x0, z0, x1, z1] = n.emprise;
    etiqCotes.push(etiq(`≈ ${fmt(x1 - x0)} m`, 'cote', new T.Vector3((x0 + x1) / 2, 0, z1 + 0.9), n.id), etiq(`≈ ${fmt(z1 - z0)} m`, 'cote', new T.Vector3(x0 - 1.1, 0, (z0 + z1) / 2), n.id)); });
  etiqCotes.forEach(e => { e.centre = true; });
  const toutes = [etiqChoix, etiqSurvol, ...etiqNiveaux, ...etiqZones.values(), ...etiqCotes, ...etiqReperes, ...[...etiqVisite.values()].flat()];   // par ordre d'importance
  const visNiv = n => !n ? 1 : n === 'rdc' ? etat.f : couvert ? 0 : 1;
  const v3 = new T.Vector3(), v4 = new T.Vector3(), v5 = new T.Vector3();
  let regEtiq = null;   // région libre de l'écran (coordonnées normalisées) où les étiquettes d'étage doivent tenir
  // silhouette du rez-de-chaussée à l'écran (enveloppe convexe de sa boîte) : ce qui est au sous-sol derrière elle est caché
  const COINS_RDC = (() => { const [x0, z0, x1, z1] = NIV.get('rdc').emprise, h = NIV.get('rdc').hauteur, r = [];
    for (const x of [x0, x1]) for (const y of [-DALLE, h]) for (const z of [z0, z1]) r.push(new T.Vector3(x, y, z)); return r; })();
  const coque = [];
  const majCoque = () => {
    coque.length = 0;
    if (!NIVG.rdc.visible || etat.f < 0.5 || couvert) return;
    const pts = [];
    for (const c of COINS_RDC) { v4.copy(c); v4.y += etat.lift; v4.project(cam); if (v4.z >= 1) return; pts.push([(v4.x + 1) / 2 * W, (1 - v4.y) / 2 * Ht]); }
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), bas = [], haut = [];
    for (const p of pts) { while (bas.length > 1 && cr(bas[bas.length - 2], bas[bas.length - 1], p) <= 0) bas.pop(); bas.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (haut.length > 1 && cr(haut[haut.length - 2], haut[haut.length - 1], p) <= 0) haut.pop(); haut.push(p); }
    coque.push(...bas.slice(0, -1), ...haut.slice(0, -1));
  };
  const dansCoque = (x, y) => { const n = coque.length; if (n < 3) return false; let pos = false, neg = false;
    for (let i = 0; i < n; i++) { const a = coque[i], b = coque[(i + 1) % n], c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (c > 0) pos = true; else if (c < 0) neg = true; if (pos && neg) return false; }
    return true; };
  const majEtiquettes = () => {
    const places = []; majCoque();
    for (const e of toutes) {
      let vis = e.on && visNiv(e.niveau) > 0.5;
      if (vis) {
        let droite = false;
        if (e.coins) {
          const t = e.s.textContent; if (e.t !== t) { e.t = t; e.l = e.s.offsetWidth; e.hh = e.s.offsetHeight; }
          let g = Infinity, d = -Infinity;
          for (const c of e.coins) { v4.copy(c); v4.y += decal(e.niveau, etat.lift); v4.project(cam); if (v4.z >= 1) continue; if (v4.x < g) { g = v4.x; v3.copy(v4); } if (v4.x > d) { d = v4.x; v5.copy(v4); } }
          const rg = regEtiq || [-1, 1, -1, 1], bg = (rg[0] + 1) / 2 * W + 4, bd = (rg[1] + 1) / 2 * W - 4, okG = (g + 1) / 2 * W - e.l - 14 >= bg, okD = (d + 1) / 2 * W + e.l + 14 <= bd;
          if (g === Infinity || (!okG && !okD)) v3.set(0, 0, 2);
          else if (!okG) { droite = true; v3.copy(v5); }
        } else { v3.copy(e.p); if (e.niveau) v3.y += decal(e.niveau, etat.lift); v3.project(cam); }
        vis = v3.z < 1 && Math.abs(v3.x) < 1.02 && Math.abs(v3.y) < 1.02;
        if (vis) {
          const x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * Ht, t = e.s.textContent;
          if (e.t !== t) { e.t = t; e.l = e.s.offsetWidth; e.hh = e.s.offsetHeight; }
          if (e.coins && droite !== e.droite) { e.droite = droite; e.el.classList.toggle('droite', droite); }
          if (e.niveau === 'ss' && !e.coins && e !== etiqChoix && dansCoque(x, y)) vis = false;
          const r = e.coins ? (droite ? [x + 14, y - e.hh / 2, x + 14 + e.l, y + e.hh / 2] : [x - 14 - e.l, y - e.hh / 2, x - 14, y + e.hh / 2])
            : e.centre ? [x - e.l / 2, y - e.hh / 2, x + e.l / 2, y + e.hh / 2] : [x - e.l / 2, y - 9 - e.hh, x + e.l / 2, y - 9];
          if (!vis || e !== etiqChoix && places.some(q => r[0] < q[2] + 6 && r[2] > q[0] - 6 && r[1] < q[3] + 3 && r[3] > q[1] - 3)) vis = false;
          else { places.push(r); e.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; }
        }
      }
      if (vis !== e.vis) { e.vis = vis; e.el.classList.toggle('vis', vis); }
    }
  };

  /* ---------- caméra : cible, angles, distance et centre optique (décalé à côté des textes) ---------- */
  let W = 1, Ht = 1, paysage = true, REG = null;
  const boiteNiv = (niv, lift) => { const n = NIV.get(niv), [x0, z0, x1, z1] = n.emprise, y = decal(niv, lift);
    return new T.Box3(new T.Vector3(x0 - 0.2, y - (niv === 'rdc' ? DALLE : 0), z0 - 0.2), new T.Vector3(x1 + 0.2, y + n.hauteur, z1 + 0.2)); };
  const BAT_EXPLO = boiteNiv('ss', LE).union(boiteNiv('rdc', LE)), CENTRE_EXPLO = BAT_EXPLO.getCenter(new T.Vector3());
  const rig = { t: CENTRE_EXPLO.clone(), az: rad(35), el: rad(40), d: 60, cx: 0, cy: 0 }, vise = { t: new T.Vector3(), az: 0, el: 0, d: 0, cx: 0, cy: 0, lift: LE, f: 1 };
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
    dirDe(az, el, dt3); let lo = 1, hi = 260;
    for (let it = 0; it < 24; it++) {
      const d = (lo + hi) / 2; camTest.position.copy(t).addScaledVector(dt3, d); camTest.lookAt(t); camTest.updateMatrixWorld(); camTest.matrixWorldInverse.copy(camTest.matrixWorld).invert();
      let ok = true;
      for (const p of pts) { vt.copy(p).applyMatrix4(camTest.matrixWorldInverse); if (vt.z > -0.3) { ok = false; break; } vt.applyMatrix4(camTest.projectionMatrix);
        if (vt.x < reg[0] + mx || vt.x > reg[1] - mx || vt.y < reg[2] + my || vt.y > reg[3] - my) { ok = false; break; } }
      if (ok) hi = d; else lo = d;
    }
    return hi;
  };
  // régions libres de l'écran, mesurées sur la page (textes du héros, cartes de la visite, barre du haut)
  const mesurer = () => {
    const nav = document.querySelector('.nav'), haut = 1 - 2 * ((nav ? nav.offsetHeight : 70) + 12) / Ht;
    const hc = document.querySelector('.heros-contenu'), cartes = [...document.querySelectorAll('.fiche-visite')];
    const ef = document.querySelector('.etape-fin'), fc = ef && ef.querySelector('.fin-contenu');   // la carte de la fin, une fois son étape centrée
    const yf = fc ? 1 - 2 * (Ht / 2 - ef.offsetHeight / 2 + fc.offsetTop - 16) / Ht : null, xf = fc ? -1 + 2 * (fc.getBoundingClientRect().left - 28) / W : 0.2;
    if (paysage) {
      const xh = hc ? -1 + 2 * (hc.getBoundingClientRect().left + Math.min(hc.offsetWidth, 600) + 24) / W : -0.1;
      const xv = cartes.length ? -1 + 2 * (Math.max(...cartes.map(c => c.getBoundingClientRect().right)) + 28) / W : -0.1;
      return { heros: [Math.min(xh, 0.2), 0.98, -0.92, haut], visite: [Math.min(xv, 0.2), 0.98, -0.92, haut], fin: [Math.min(-1 + 2 * 210 / W, xf - 0.8), Math.max(-0.2, xf), -0.92, haut], finEtiq: [-0.98, Math.max(-0.2, xf), -0.92, haut], explo: [-0.96, 0.96, -0.78, haut - 0.04] };
    }
    const yh = hc ? 1 - 2 * (hc.offsetTop - 10) / Ht : 0.05;
    const hcarte = cartes.length ? Math.max(...cartes.map(c => c.offsetHeight)) : Ht * 0.4, yv = 1 - 2 * (Ht - hcarte - 30) / Ht;
    return { heros: [-0.97, 0.97, borne(yh, -0.6, 0.3), haut], visite: [-0.97, 0.97, borne(yv, -0.6, 0.35), haut], fin: [-0.97, 0.97, yf === null ? -0.35 : borne(yf, -0.35, 0.2), haut], explo: [-0.97, 0.97, -0.62, haut - 0.06] };
  };
  const regionExplo = () => { const r = REG.explo.slice(), f = ui && ui.classList.contains('avec-fiche') && ficheEl.offsetWidth;
    if (f) { if (paysage) r[1] = Math.max(-0.2, 1 - 2 * (f + 40) / W); else r[2] = Math.min(0.2, -1 + 2 * (ficheEl.offsetHeight + 110) / Ht); }
    return r; };
  const centreZone = (z, lift) => z.centreL.clone().setY(z.centreL.y + decal(z.niveau, lift));
  const boiteZone = (z, lift) => z.boiteL.clone().translate(new T.Vector3(0, decal(z.niveau, lift), 0));

  /* ---------- stations de la visite (une par carte de la page) ---------- */
  const ancres = [document.getElementById('heros'), ...document.querySelectorAll('.etape[data-zone]'), document.querySelector('.etape-fin')].filter(Boolean);
  const stations = ancres.map(el => {
    if (el.id === 'heros') return { id: 'heros', orbite: true, t: CENTRE_EXPLO.clone(), az: rad(34), el: rad(36), boite: BAT_EXPLO, reg: 'heros', lift: LE, f: 1 };
    if (el.classList.contains('etape-fin')) return { id: 'fin', t: CENTRE_EXPLO.clone(), az: rad(-38), el: rad(42), boite: BAT_EXPLO, reg: 'fin', lift: LE, f: 1 };
    const z = zones.get(el.dataset.zone); if (!z) return null;
    const lift = z.niveau === 'rdc' ? 0 : LE;
    return { id: z.z.id, zone: z.z.id, t: centreZone(z, lift), az: rad(z.z.vue.az), el: rad(z.z.vue.el), boite: boiteZone(z, lift), reg: 'visite', lift, f: z.niveau === 'ss' ? 0 : 1 };
  }).filter(Boolean);
  const ancresOk = ancres.filter(el => el.id === 'heros' || el.classList.contains('etape-fin') || zones.has(el.dataset.zone));
  const ajusterStations = () => {
    REG = mesurer();
    for (const s of stations) {
      const pts = coinsDe(s.boite), reg = REG[s.reg];
      if (s.id === 'heros') { s.el = rad(paysage ? 34 : 44); s.az = rad(paysage ? 34 : 18); }
      if (s.orbite) { const azs = paysage ? [...Array(12)].map((_, i) => i * Math.PI / 6) : [-0.45, -0.22, 0, 0.22, 0.45].map(a => s.az + a); s.d = Math.max(...azs.map(a => distAjustee(pts, s.t, a, s.el, reg))) * (paysage ? 0.9 : 0.96); }
      else s.d = distAjustee(pts, s.t, s.az, s.el, reg) * (s.id === 'fin' ? 0.97 : 1);
      s.cx = (reg[0] + reg[1]) / 2; s.cy = (reg[2] + reg[3]) / 2;
    }
  };
  let temps = 0;
  const vueStation = (s, o) => {
    o.t.copy(s.t); o.az = s.az; o.el = s.el; o.d = s.d; o.cx = s.cx; o.cy = s.cy; o.lift = s.lift; o.f = s.f;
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
    hemi.intensity = 0.12 + 0.63 * lisse(1.5, 2.6, t); soleil.intensity = 0.15 + 1.3 * lisse(1.7, 2.8, t); kNeon = lisse(0.3, 1.0, t);
    const allume = t > 2.4 || (t > 1.75 && Math.sin(t * 61) * Math.sin(t * 23) > 0.15);
    matLed.color.copy(allume ? LED_ON : LED_OFF); matLogo.opacity = allume ? 1 : 0.12; matHalo.opacity = allume ? 0.5 : 0;
    ecrans.forEach(mt => { mt.emissiveIntensity = allume ? mt.userData.i0 : 0.05; });
    rendu.shadowMap.needsUpdate = true;
    if (t > 3.1) {
      introFini = true;
      machines.forEach(m => { m.objet.visible = true; m.objet.position.y = 0; m.objet.scale.set(1, 1, 1); });
      hemi.intensity = 0.75; soleil.intensity = 1.45; kNeon = 1; matLed.color.copy(LED_ON); matLogo.opacity = 1; matHalo.opacity = 0.5;
      ecrans.forEach(mt => { mt.emissiveIntensity = mt.userData.i0; });
      fApplique = -1; rendu.shadowMap.needsUpdate = true;
    }
  };
  if (doux) machines.forEach(m => { m.objet.visible = false; });

  /* ---------- murs coupés : ceux qui se trouvent entre la caméra et ce qu'on regarde ---------- */
  let planActif = false;
  const majMurs = (dt, c) => {
    const k = 1 - Math.exp(-dt * 7);
    for (const m of murs.values()) {
      if (!NIVG[m.niveau].visible) continue;
      let coupe = planActif;   // un poteau (fixe) n'est jamais coupé : il est trop mince pour cacher la vue
      if (!coupe && !m.fixe) { const sc = (cam.position.x - m.p.x) * m.n.x + (cam.position.z - m.p.z) * m.n.z, st = (c.x - m.p.x) * m.n.x + (c.z - m.p.z) * m.n.z;
        if (sc * st < 0) { const k2 = sc / (sc - st), ix = cam.position.x + (c.x - cam.position.x) * k2, iz = cam.position.z + (c.z - cam.position.z) * k2;   // où la ligne de vue croise le mur
          const ui = (ix - m.p.x) * m.u.x + (iz - m.p.z) * m.u.z, ut = (c.x - m.p.x) * m.u.x + (c.z - m.p.z) * m.u.z;
          coupe = (ui > -m.tol && ui < m.L + m.tol) || (ut > -m.tol && ut < m.L + m.tol); } }
      m.h += ((coupe ? 0.32 : m.Ht) - m.h) * k;
      const h = Math.max(0.001, m.h * introMur(m));
      if (Math.abs(h - m.hv) < 0.0005) continue;
      m.hv = h;
      for (const p of m.pieces) { const haut = Math.min(p.y1, h); if (haut <= p.y0 + 0.002) p.me.visible = false; else { p.me.visible = true; p.me.scale.y = (haut - p.y0) / (p.y1 - p.y0); } }
      if (m.led) m.led.position.y = h + 0.015;
      if (m.fixe) rendu.shadowMap.needsUpdate = true;   // un poteau projette une ombre : elle suit sa hauteur
      for (const d of m.decos.children) d.visible = h >= d.userData.haut - 0.02;
    }
  };

  /* ---------- zone mise en évidence au sol ---------- */
  let zoneVisite = null;
  const majZones = (dt, active, poids, niveauPlan) => {
    const k = 1 - Math.exp(-dt * 6), pulse = 0.82 + 0.18 * Math.sin(temps * 3);
    zones.forEach((z, id) => { const c = id === active ? poids * pulse : planActif && z.niveau === niveauPlan ? 0.42 : 0; z.a += (c - z.a) * k; z.mat.opacity = z.a * visNiv(z.niveau); });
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
      vise.lift = A.lift + (B.lift - A.lift) * e; vise.f = A.f + (B.f - A.f) * e;
    }
    const pres = 1 - lisse(0, 0.6, s);   // près du héros : le gym suit un peu la souris
    vise.az -= pointeur.x * 0.12 * pres; vise.el += pointeur.y * 0.05 * pres;
    if (!introFini) { const ki = sortie3(lisse(0, 2.9, tIntro)); vise.d *= 1 + 0.45 * (1 - ki); vise.el += 0.16 * (1 - ki); }
    cibleEtat.lift = vise.lift; cibleEtat.f = vise.f;
    if (premier) { premier = false; Object.assign(rig, { az: vise.az, el: vise.el, d: vise.d, cx: vise.cx, cy: vise.cy }); rig.t.copy(vise.t); etat.lift = cibleEtat.lift; etat.f = cibleEtat.f; }
    approcher(dt, 3.6); suivreEtat(dt, 3.6); appliquer();
    const k = f < 0.5 ? i : Math.min(n - 1, i + 1);
    zoneActive = stations[k] && stations[k].zone || null; poidsActif = n < 2 ? 0 : f < 0.5 ? 1 - lisse(0.12, 0.42, f) : lisse(0.58, 0.88, f);
    montrerEtiqVisite(poidsActif > 0.55 ? zoneActive : null);
    const st = stations[k] ? stations[k].id : ''; if (st !== stationVue) { stationVue = st; hote.dataset.station = st; }
    etiqNiveaux.forEach(e => { e.on = stationVue === 'fin' && etat.lift > LE * 0.85 && etat.f > 0.7; });   // à la fin seulement : au héros, le texte occupe la gauche
    regEtiq = REG && stations[k] ? REG[stations[k].reg + 'Etiq'] || REG[stations[k].reg] : null;
  };

  /* ---------- mode Explorer : orbite libre, étages, appareils cliquables, vue en plan ---------- */
  const ctl = new T.OrbitControls(cam, toileGL);
  Object.assign(ctl, { enabled: false, enableDamping: true, dampingFactor: 0.09, rotateSpeed: 0.55, zoomSpeed: 0.9, panSpeed: 0.9, minDistance: 2.2, maxDistance: 160, maxPolarAngle: rad(84), screenSpacePanning: false });
  const ui = document.getElementById('explo'), ficheEl = ui ? ui.querySelector('.explo-fiche') : null, annonce = ui ? ui.querySelector('.explo-annonce') : null;
  const puces = ui ? ui.querySelector('.explo-zones') : null;
  let mode = 'defil', vol = null, choisie = null, survolee = null, zoneChoisie = null, niveauExplo = null, auto = null, retourFocus = null;
  if (history.state && history.state.mgfExplo) history.replaceState(null, '');
  if (puces) puces.innerHTML = `<button type="button" class="puce-zone puce-tout" data-zone="" aria-pressed="true">Tout le gym</button>` + P.niveaux.map(n =>
    `<button type="button" class="puce-zone puce-niveau" data-niveau="${esc(n.id)}" aria-pressed="false">${esc(n.nom)}</button>` +
    P.zones.filter(z => z.niveau === n.id).map(z => `<button type="button" class="puce-zone" data-zone="${esc(z.id)}" aria-pressed="false">${esc(z.nom)}</button>`).join('')).join('');
  const dire = t => { if (annonce) annonce.textContent = t; };
  const nomNiveau = id => (NIV.get(id) || {}).nom || '';
  const liftPour = niv => niv === 'rdc' ? 0 : LE, fPour = niv => niv === 'ss' ? 0 : 1;
  const lireRig = () => { rig.t.copy(ctl.target); tmp.copy(cam.position).sub(ctl.target); rig.d = tmp.length(); rig.el = Math.asin(borne(tmp.y / rig.d, -1, 1)); rig.az = Math.atan2(tmp.x, tmp.z); };
  const voler = (dest, duree = 1.1) => { vol = { de: { t: rig.t.clone(), az: rig.az, el: rig.el, d: rig.d }, a: dest, t0: performance.now(), duree: (doux ? duree : 0.01) * 1000 }; ctl.enabled = false; };
  const avancerVol = now => {
    const k = borne((now - vol.t0) / vol.duree, 0, 1), e = entreeSortie(k), arc = Math.sin(Math.PI * e);
    rig.t.lerpVectors(vol.de.t, vol.a.t, e); rig.az = vol.de.az + ecartAngle(vol.de.az, vol.a.az) * e;
    rig.el = Math.min(rad(89.4), vol.de.el + (vol.a.el - vol.de.el) * e + (planActif ? 0 : arc * 0.08)); rig.d = vol.de.d + (vol.a.d - vol.de.d) * e + arc * Math.max(vol.de.d, vol.a.d) * 0.1;
    if (k >= 1) { vol = null; appliquer(); ctl.target.copy(rig.t); ctl.enabled = true; ctl.update(); }
  };
  const EL_PLAN = rad(89.3), azPlan = () => paysage ? 0 : rad(90);
  const dest = (boite, t, az, el, min = 3) => ({ t: t.clone(), az, el, d: Math.max(min, distAjustee(coinsDe(boite), t, az, el, regionExplo())) });
  const destEnsemble = () => { const v = dest(BAT_EXPLO, CENTRE_EXPLO, rad(32), rad(40)); v.d *= 0.9; return v; };
  const destNiveau = niv => { const lift = liftPour(niv), b = boiteNiv(niv, lift), c = b.getCenter(new T.Vector3()).setY(decal(niv, lift) + (planActif ? 0 : 0.4));
    if (planActif) return dest(b, c, azPlan(), EL_PLAN); const v = dest(b, c, rad(32), rad(niv === 'ss' ? 50 : 46)); v.d *= 0.92; return v; };
  const destZone = id => { const z = zones.get(id), lift = liftPour(z.niveau), b = boiteZone(z, lift), c = centreZone(z, lift);
    return planActif ? dest(b, c.setY(decal(z.niveau, lift)), azPlan(), EL_PLAN) : dest(b, c, rad(z.z.vue.az), rad(z.z.vue.el)); };
  const destMachine = m => { const lift = liftPour(m.niveau), o = new T.Vector3(0, decal(m.niveau, lift), 0), b = m.boite.clone().translate(o).expandByScalar(0.7), c = m.centre.clone().add(o);
    return planActif ? dest(b, c.setY(o.y), azPlan(), EL_PLAN, 4) : dest(b, c, rig.az, borne(rig.el, rad(24), rad(52)), 3.2); };
  const majPuces = () => { if (!puces) return; puces.querySelectorAll('.puce-zone').forEach(b => {
    const on = b.dataset.niveau ? niveauExplo === b.dataset.niveau && !zoneChoisie : (b.dataset.zone || null) === zoneChoisie && (zoneChoisie || !niveauExplo);
    b.setAttribute('aria-pressed', String(on)); if (on) puces.scrollTo({ left: b.offsetLeft - (puces.clientWidth - b.offsetWidth) / 2, behavior: doux ? 'smooth' : 'auto' }); }); };
  const majEtiqExplo = () => {
    const ex = mode === 'explo';
    etiqZones.forEach((e, id) => { const n = zones.get(id).niveau; e.on = ex && (planActif ? n === niveauExplo : !zoneChoisie && (!niveauExplo || n === niveauExplo)); });
    etiqCotes.forEach(e => { e.on = ex && planActif && e.niveau === niveauExplo; });
    etiqReperes.forEach(e => { e.on = ex && planActif && e.niveau === niveauExplo; });
  };
  const fiche = html => { if (!ficheEl) return; if (!html) { ficheEl.hidden = true; ficheEl.innerHTML = ''; ui.classList.remove('avec-fiche'); return; } ficheEl.innerHTML = html; ficheEl.hidden = false; ui.classList.add('avec-fiche'); ficheEl.scrollTop = 0; };
  const FERMER = '<button type="button" class="fiche-fermer" aria-label="Fermer la fiche">✕</button>';
  const ficheNiveau = id => { const n = NIV.get(id), zs = P.zones.filter(z => z.niveau === id);
    fiche(`${FERMER}<span class="fiche-sur">Étage</span><h3>${esc(n.nom)}</h3>${n.texte ? `<p>${esc(n.texte)}</p>` : ''}
      <ul class="fiche-liste">${zs.map((z, i) => `<li><button type="button" data-zone="${esc(z.id)}"><b>${String(i + 1).padStart(2, '0')}</b><span>${esc(z.nom)}</span><i aria-hidden="true">›</i></button></li>`).join('')}</ul>`); };
  const ficheZone = id => { const z = zones.get(id).z;
    fiche(`${FERMER}<span class="fiche-sur">${esc(nomNiveau(z.niveau))} · Zone</span><h3>${esc(z.nom)}</h3><p>${esc(z.texte)}</p>
      <ul class="fiche-liste">${groupesTypes(id).map(g => `<li><button type="button" data-machine="${g.liste[0].k}"><b>${g.n}</b><span>${esc(g.nom)}</span><i aria-hidden="true">›</i></button></li>`).join('')}</ul>
      <button type="button" class="fiche-retour" data-niveau="${esc(z.niveau)}">‹ Tout le ${esc(nomNiveau(z.niveau).toLowerCase())}</button>`); };
  const ficheMachine = m => { const t = infoType(m), z = zones.get(m.zone).z;
    fiche(`${FERMER}<span class="fiche-sur">${esc(z.nom)}</span><h3>${esc(t.nom)}</h3>${t.texte ? `<p>${esc(t.texte)}</p>` : ''}${t.tags && t.tags.length ? `<ul class="puces">${t.tags.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <button type="button" class="fiche-retour" data-zone="${esc(z.id)}">‹ Toute la zone ${esc(z.nom)}</button>`); };
  const apres = () => { montrerEtiqVisite(choisie ? choisie.zone : zoneChoisie); majPuces(); majEtiqExplo(); };
  const vueEnsemble = () => {
    if (planActif) return choisirNiveau(niveauExplo || 'rdc');
    choisie = null; zoneChoisie = null; niveauExplo = null; apres(); fiche(null); voler(destEnsemble(), 1.1); dire('Tout le gym');
  };
  // ✕ de la fiche : en 3D, retour à tout le gym ; en plan, l'étage reste affiché, sans fiche (le plan prend la place libérée)
  const fermerFiche = () => { if (!planActif) return vueEnsemble(); choisie = null; zoneChoisie = null; apres(); fiche(null); voler(destNiveau(niveauExplo || 'rdc'), 1.0); };
  const choisirNiveau = id => { if (!NIV.has(id)) return; niveauExplo = id; choisie = null; zoneChoisie = null; apres(); ficheNiveau(id); voler(destNiveau(id), 1.1); dire(nomNiveau(id)); };
  const choisirZone = id => { if (!zones.has(id)) return; zoneChoisie = id; choisie = null; niveauExplo = zones.get(id).niveau; apres(); ficheZone(id); voler(destZone(id)); dire('Zone ' + zones.get(id).z.nom); };
  const choisirMachine = m => { if (!m) return; choisie = m; zoneChoisie = m.zone; niveauExplo = m.niveau; apres(); ficheMachine(m); voler(destMachine(m), 0.9); dire(infoType(m).nom); };
  const majAuto = () => { const b = ui && ui.querySelector('.explo-auto'); if (b) { b.setAttribute('aria-pressed', String(!!auto)); b.querySelector('span').textContent = auto ? 'Arrêter' : 'Visite guidée'; } };
  const arreterAuto = () => { if (auto) { clearInterval(auto); auto = null; majAuto(); } };
  const lancerAuto = () => { const ids = P.zones.filter(z => z.visite).map(z => z.id); let i = Math.max(0, ids.indexOf(zoneChoisie) + 1); const pas = () => { choisirZone(ids[i % ids.length]); i++; }; pas(); auto = setInterval(pas, 5600); majAuto(); };
  const majBoutonsVue = () => { if (ui) ui.querySelectorAll('[data-vue]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.vue === 'plan') === planActif))); majEtiqExplo(); };
  const aplatirEsc = plan => { escG.scale.y = plan ? 0.06 : 1; rendu.shadowMap.needsUpdate = true; };   // en plan, les escaliers se lisent à plat, comme sur un plan d'architecte
  const basculerPlan = plan => {
    if (plan === planActif) return; planActif = plan; aplatirEsc(plan);
    if (plan && !niveauExplo) niveauExplo = 'rdc';
    majBoutonsVue(); majPuces();
    ctl.enableRotate = !plan; ctl.touches.ONE = plan ? T.TOUCH.PAN : T.TOUCH.ROTATE; ctl.mouseButtons.LEFT = plan ? T.MOUSE.PAN : T.MOUSE.ROTATE; ctl.maxPolarAngle = plan ? rad(1.5) : rad(84);
    voler(choisie ? destMachine(choisie) : zoneChoisie ? destZone(zoneChoisie) : niveauExplo ? destNiveau(niveauExplo) : destEnsemble(), 1.0);
    if (plan && !choisie && !zoneChoisie) ficheNiveau(niveauExplo);
    ui.classList.toggle('en-plan', plan); dire(plan ? 'Vue en plan, ' + nomNiveau(niveauExplo) : 'Vue 3D');
  };
  const ouvrir = (zoneId, source) => {
    if (!ui) return;
    if (mode === 'explo') { if (zoneId) choisirZone(zoneId); return; }
    mode = 'explo'; retourFocus = source || document.activeElement; actif = true; zoneVisite = undefined;
    racine.classList.add('explo-ouvert'); ui.hidden = false; requestAnimationFrame(() => ui.classList.add('vis'));
    if (!history.state || !history.state.mgfExplo) history.pushState({ mgfExplo: 1 }, '');
    montrerEtiqVisite(null); etiqNiveaux.forEach(e => { e.on = false; }); ctl.target.copy(rig.t); setTimeout(() => { REG = mesurer(); }, 0);
    majBoutonsVue();
    if (zoneId && zones.has(zoneId)) choisirZone(zoneId); else vueEnsemble();
    const f = ui.querySelector('.explo-fermer'); if (f) f.focus({ preventScroll: true });
  };
  const fermerVraiment = () => {
    if (mode !== 'explo') return;
    arreterAuto(); mode = 'defil'; vol = null; ctl.enabled = false; choisie = survolee = null; zoneChoisie = null; niveauExplo = null;
    if (planActif) { planActif = false; aplatirEsc(false); ctl.enableRotate = true; ctl.touches.ONE = T.TOUCH.ROTATE; ctl.mouseButtons.LEFT = T.MOUSE.ROTATE; ctl.maxPolarAngle = rad(84); ui.classList.remove('en-plan'); }
    majBoutonsVue(); fiche(null); etiqSurvol.on = etiqChoix.on = false; toileGL.style.cursor = '';
    ui.classList.remove('vis'); racine.classList.remove('explo-ouvert'); setTimeout(() => { if (mode !== 'explo') ui.hidden = true; }, 380);
    if (retourFocus && retourFocus.focus) retourFocus.focus({ preventScroll: true });
    majActif();
  };
  const fermer = () => { if (history.state && history.state.mgfExplo) history.back(); else fermerVraiment(); };
  addEventListener('popstate', () => { if (mode === 'explo') fermerVraiment(); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-explorer]'); if (!b) return; e.preventDefault(); ouvrir(b.dataset.explorer || null, b); });
  calque.addEventListener('click', e => { if (mode !== 'explo') return; const nv = e.target.closest('.etiq.niveau'), z = e.target.closest('.etiq.zone'), v = e.target.closest('.etiq.visite'); arreterAuto();
    if (nv) choisirNiveau(nv.dataset.niveau); else if (z) choisirZone(z.dataset.zone); else if (v) choisirMachine(machines[+v.dataset.machine]); });
  if (ui) {
    ui.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('explo-fermer')) return fermer();
      if (b.dataset.vue) { arreterAuto(); return basculerPlan(b.dataset.vue === 'plan'); }
      if (b.classList.contains('explo-auto')) return auto ? arreterAuto() : lancerAuto();
      arreterAuto();
      if (b.classList.contains('fiche-fermer')) return fermerFiche();
      if (b.dataset.machine !== undefined) return choisirMachine(machines[+b.dataset.machine]);
      if (b.dataset.niveau) return choisirNiveau(b.dataset.niveau);
      if (b.dataset.zone !== undefined) return b.dataset.zone ? choisirZone(b.dataset.zone) : vueEnsemble();
    });
    ui.addEventListener('keydown', e => {   // le focus reste dans la fenêtre
      if (e.key !== 'Tab') return;
      const f = [...ui.querySelectorAll('button:not([disabled]), a[href]')].filter(el => el.offsetParent); if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
  }
  addEventListener('keydown', e => { if (mode === 'explo' && e.key === 'Escape') { e.preventDefault(); fermer(); } });
  // viser un appareil sous le doigt ou la souris (les murs debout et la dalle cachent ce qui est derrière)
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  const estVu = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const viser = (x, y) => { const r = toileGL.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam);
    for (const h of ray.intersectObjects(visables, false)) { if (!estVu(h.object)) continue; return h.object.userData.machine || null; } return null; };
  let appui = null, survolPos = null;
  toileGL.addEventListener('pointerdown', e => { if (mode !== 'explo') return; arreterAuto(); if (vol) { vol = null; lireRig(); ctl.target.copy(rig.t); ctl.enabled = true; } appui = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
  toileGL.addEventListener('pointerup', e => {
    if (mode !== 'explo' || !appui) return;
    const dx = e.clientX - appui.x, dy = e.clientY - appui.y, court = dx * dx + dy * dy < 81 && performance.now() - appui.t < 550; appui = null;
    if (!court) return;
    const m = viser(e.clientX, e.clientY);
    if (m) choisirMachine(m); else if (choisie) { choisie = null; if (zoneChoisie) ficheZone(zoneChoisie); apres(); }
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
    const a = choisie && visNiv(choisie.niveau) > 0.5 ? 0.85 * (0.75 + 0.25 * Math.sin(temps * 4)) : 0, am = anneau.material;
    am.opacity += (a - am.opacity) * Math.min(1, dt * 8); anneau.visible = am.opacity > 0.01;
    if (choisie) { if (anneauDe !== choisie) { anneauDe = choisie; anneau.geometry.dispose(); anneau.geometry = geoContour(choisie.taille.x, choisie.taille.z); }
      anneau.position.set(choisie.centre.x, decal(choisie.niveau, etat.lift) + 0.05, choisie.centre.z); }
  };
  const posMachine = (m, haut) => v3.set(m.centre.x, m.boite.max.y + haut + decal(m.niveau, etat.lift), m.centre.z);
  const majExplo = (dt, now) => {
    cibleEtat.lift = liftPour(niveauExplo); cibleEtat.f = fPour(niveauExplo); suivreEtat(dt, planActif ? 99 : 4);
    if (survolPos && !vol && !appui) { const m = viser(survolPos[0], survolPos[1]); survolee = m; toileGL.style.cursor = m ? 'pointer' : planActif ? 'grab' : ''; survolPos = null; }
    if (vol) avancerVol(now);
    else {
      ctl.update();
      const t = ctl.target, cx = borne(t.x, BAT.x0 - 2, BAT.x1 + 2), cz = borne(t.z, BAT.z0 - 3, BAT.z1 + 2), cyy = borne(t.y, Y_SS - 0.2, LE + 3);   // la cible reste près du gym
      if (cx !== t.x || cz !== t.z || cyy !== t.y) { const d = tmp.set(cx - t.x, cyy - t.y, cz - t.z); t.add(d); cam.position.add(d); }
      lireRig();
    }
    const r = regionExplo(), k = 1 - Math.exp(-dt * 5); rig.cx += ((r[0] + r[1]) / 2 - rig.cx) * k; rig.cy += ((r[2] + r[3]) / 2 - rig.cy) * k;
    appliquer();
    etiqSurvol.on = !!survolee && survolee !== choisie; if (survolee) { etiqSurvol.s.textContent = infoType(survolee).nom; etiqSurvol.p.copy(posMachine(survolee, 0.25)); }
    etiqChoix.on = !!choisie; if (choisie) { etiqChoix.s.textContent = infoType(choisie).nom; etiqChoix.p.copy(posMachine(choisie, 0.3)); }
    etiqNiveaux.forEach(e => { e.on = !niveauExplo && !planActif && etat.lift > LE * 0.85 && etat.f > 0.7; });
    if (etiqNiveaux[0].on) regEtiq = regionExplo();
  };

  /* ---------- taille, visibilité, boucle ---------- */
  const large = matchMedia('(min-width: 760px) and (min-aspect-ratio: 21/20)');   // même règle que mg3.css : textes à gauche, gym à droite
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
    appliquerEtat();
    majMurs(dt, mode === 'explo' ? ctl.target : rig.t);
    majZones(dt, mode === 'explo' ? zoneChoisie : zoneActive, mode === 'explo' ? 1 : poidsActif, niveauExplo);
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
