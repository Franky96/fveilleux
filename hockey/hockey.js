// Page Hockey (hockey.html, 16 décembre 2026) : les 32 équipes de la LNH (favoris en haut pour un compte connecté),
// et pour chaque équipe : la glace de ses tirs et de ceux de ses adversaires, le temps passé dans chaque zone (en % et en
// temps), ses statistiques avec leur rang dans la ligue, NHL EDGE, ses joueurs et ses matchs.
// Données : hockey/donnees/*.json, compilées par hockey/outils/lnh.py (pipeline « Hockey · données LNH »).
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');
const V = '1';   // version des données en cache du navigateur

const DIV = { Atlantic: 'Atlantique', Metropolitan: 'Métropolitaine', Central: 'Centrale', Pacific: 'Pacifique' };
const CONF = { Eastern: 'Est', Western: 'Ouest' };
const TYPES_FR = { wrist: 'lancer du poignet', snap: 'lancer sec', slap: 'lancer frappé', backhand: 'revers', 'tip-in': 'déviation', deflected: 'ricochet',
  'wrap-around': 'tour du filet', poke: 'poussée', bat: 'frappé en l\'air', 'between-legs': 'entre les jambes', cradle: 'michigan' };
const RES_FR = { G: 'But', S: 'Tir cadré', M: 'Tir raté', B: 'Tir bloqué' };
const FORCE_FR = { EV: 'à forces égales', PP: 'en avantage numérique', SH: 'en désavantage numérique' };
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const dateFr = d => { const [y, m, j] = d.split('-').map(Number); return `${j} ${MOIS[m - 1]}`; };
const nf = (v, d = 1) => v == null || isNaN(v) ? '–' : Number(v).toLocaleString('fr-CA', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v, d = 1) => v == null || isNaN(v) ? '–' : nf(v * 100, d) + ' %';
const ordinal = r => r == null ? '' : r === 1 ? '1er' : r + 'e';
const mmss = s => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const heures = s => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`; };
const logo = (abr, cls = '') => `<img class="${cls} l-sombre" src="hockey/logos/${abr}_dark.svg" alt="" loading="lazy"><img class="${cls} l-clair" src="hockey/logos/${abr}_light.svg" alt="" loading="lazy">`;
const couleurRang = r => r == null ? 'var(--line2)' : r <= 8 ? 'var(--bon)' : r <= 24 ? 'var(--moyen)' : 'var(--mauvais)';

async function json(url) {
  const r = await fetch(url + '?v=' + V + '&t=' + Math.floor(Date.now() / 6e5), { cache: 'no-cache' });
  if (!r.ok) throw new Error(url + ' : ' + r.status);
  return r.json();
}

// hauteur de la barre du haut (topbar.js, collée en haut) : les onglets de la fiche se collent juste dessous
const suivreBarre = () => { const b = document.querySelector('.tb2'); if (!b) return false;
  const maj = () => document.documentElement.style.setProperty('--tb2-h', b.getBoundingClientRect().height + 'px');
  maj(); new ResizeObserver(maj).observe(b); return true; };
if (!suivreBarre()) { const o = new MutationObserver(() => { if (suivreBarre()) o.disconnect(); }); o.observe(document.documentElement, { childList: true, subtree: true }); }

// ---------- favoris (compte connecté, pas l'invité) : api/prefs.php, copie locale en secours ----------
const role = sessionStorage.getItem('userRole'), uid = sessionStorage.getItem('userId') || '';
const CONNECTE = !!sessionStorage.getItem('loggedIn') && role !== 'guest' && uid !== 'guest';
const cleFav = 'lnhFavoris.' + uid;
let FAV = [];
async function chargerFavoris() {
  if (!CONNECTE) return;
  try { FAV = JSON.parse(localStorage.getItem(cleFav)) || []; } catch (e) {}
  try {
    const r = await fetch('api/prefs.php', { credentials: 'same-origin', cache: 'no-store' });
    if (r.ok) { const j = await r.json(); if (Array.isArray(j.lnhFavoris)) FAV = j.lnhFavoris; }
  } catch (e) { /* hors ligne : la copie locale */ }
}
let envoiFav = null;
function basculerFavori(abr) {
  FAV = FAV.includes(abr) ? FAV.filter(a => a !== abr) : [...FAV, abr];
  try { localStorage.setItem(cleFav, JSON.stringify(FAV)); } catch (e) {}
  clearTimeout(envoiFav);
  envoiFav = setTimeout(() => fetch('api/prefs.php', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'lnhFavoris', lnhFavoris: FAV }) }).catch(() => {}), 300);
}
const boutonEtoile = abr => CONNECTE ? `<button type="button" class="etoile" data-fav="${abr}" aria-pressed="${FAV.includes(abr)}" title="${FAV.includes(abr) ? 'Retirer des favoris' : 'Ajouter aux favoris'}" aria-label="Favori : ${abr}">${FAV.includes(abr) ? '★' : '☆'}</button>` : '';
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fav]');
  if (!b) return;
  e.preventDefault();
  basculerFavori(b.dataset.fav);
  document.querySelectorAll(`[data-fav="${b.dataset.fav}"]`).forEach(x => {
    const on = FAV.includes(x.dataset.fav);
    x.setAttribute('aria-pressed', on); x.textContent = on ? '★' : '☆'; x.title = on ? 'Retirer des favoris' : 'Ajouter aux favoris';
  });
  if (!location.hash.slice(1)) listeEquipes(true);
});

// ---------- données ----------
let E = null, PAR = {};
const memo = {};
const equipe = abr => memo[abr] || (memo[abr] = json(`hockey/donnees/${abr}.json`));

// réglages de la liste (gardés pour la visite)
const reg = { tri: 'ligue', q: '' };
try { Object.assign(reg, JSON.parse(sessionStorage.getItem('hockey.liste')) || {}); reg.q = ''; } catch (e) {}
if (!['ligue', 'conference', 'division', 'wildcard'].includes(reg.tri)) reg.tri = reg.tri === 'divisions' ? 'division' : 'ligue';
const VUES = [['ligue', 'Ligue'], ['conference', 'Conférences'], ['division', 'Divisions'], ['wildcard', 'Wild card']];

// ================= liste des équipes =================
function ligneEquipe(e, rangAff) {
  const [dv, dd, ddp] = e.dix;
  const serie = e.serie ? `<b class="serie-${e.serie[0] === 'W' ? 'V' : e.serie[0] === 'L' ? 'D' : 'DP'}">${e.serie[0] === 'W' ? 'V' : e.serie[0] === 'L' ? 'D' : 'DP'}${e.serie.slice(1)}</b>` : '<b>–</b>';
  return `<div class="eq${e.rang.wc <= 2 ? ' series' : ''}${FAV.includes(e.abr) ? ' fav' : ''}" data-flip="${e.abr}">
    <span class="rg">${rangAff ?? ''}</span>
    ${boutonEtoile(e.abr) || '<span></span>'}
    ${logo(e.abr, 'logo')}
    <a class="nom" href="#${e.abr}"><b><span class="n-long">${esc(e.nom)}</span><span class="n-court">${esc(e.nomCourt || e.nom)}</span></b><small>${e.v}-${e.d}-${e.dp} · ${esc(DIV[e.div] || e.div)}</small></a>
    <span class="c"><b>${e.pts}</b><small>pts</small></span>
    <span class="c"><b>${e.pj}</b><small>pj</small></span>
    <span class="c op1"><b class="num">${e.diff > 0 ? '+' : ''}${e.diff}</b><small>diff.</small></span>
    <span class="c op"><b>${dv}-${dd}-${ddp}</b><small>10 der.</small></span>
    <span class="c op">${serie}<small>série</small></span>
  </div>`;
}
const parClassement = (a, b) => a.rang.ligue - b.rang.ligue;

// une équipe = une rangée ; les favoris restent à leur place et sont aussi épinglés en logos tout en haut
const groupe = (titre, l, rang, apres = '') => l.length ? `<div class="groupe">${titre ? `<h3>${titre}</h3>` : ''}<div class="liste">${l.map(e => ligneEquipe(e, rang(e))).join('')}${apres}</div></div>` : '';
// animation « FLIP » : chaque équipe glisse de son ancienne place à la nouvelle (et change de largeur),
// le reste (titres, ligne des séries, logos épinglés nouveaux) apparaît en fondu
const sansMouvement = matchMedia('(prefers-reduced-motion: reduce)');
function photoFlip() {
  if (sansMouvement.matches) return null;
  const m = new Map();
  app.querySelectorAll('[data-flip]').forEach(el => m.set(el.dataset.flip, el.getBoundingClientRect()));
  return m;
}
function jouerFlip(avant) {
  // seulement des transformations (calculées par la carte graphique) : la rangée prend tout de suite sa
  // nouvelle largeur, donc elle ne déborde jamais sur l'autre colonne, et rien n'est recalculé pendant le mouvement
  const doux = 'cubic-bezier(.25,.85,.3,1)', ent = 'cubic-bezier(.5,0,.3,1)';
  const items = [];
  app.querySelectorAll('[data-flip]').forEach(el => {
    const a = avant.get(el.dataset.flip), b = el.getBoundingClientRect();
    if (!a) { el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 180, easing: doux, fill: 'backwards' }); return; }
    const dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    if (!el.classList.contains('eq')) { el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 480, easing: doux }); return; }
    items.push({ el, b, dx, dy, versListe: b.width > a.width + 10, coupe: Math.max(0, b.width - a.width) });
  });
  // Changement de colonnes (liste unique ↔ Est | Ouest) : deux temps synchronisés pour toutes les rangées.
  //  vers deux colonnes : 1) le pas de côté, chacune à sa hauteur ; 2) la montée ou la descente dans sa colonne ;
  //  vers la liste : l'inverse. L'ordre dans une colonne étant le même, rien ne se croise.
  // Réordonnancement dans une même colonne : celles qui descendent s'écartent un peu, réduites et pâlies,
  // et passent sous celles qui montent.
  const colonnes = items.some(it => Math.abs(it.dx) >= 1);
  const versListe = items.some(it => it.versListe);
  // Dans chaque colonne, le plus grand groupe de rangées qui gardent leur ordre de haut en bas (plus longue
  // sous-suite croissante) reste plein : ces rangées ne peuvent pas se toucher en bougeant ensemble. Les autres,
  // celles qui doivent en croiser, passent dessous en transparence (le fond des rangées pleines les cache).
  const parCol = new Map();
  for (const it of items) { const c = Math.round(it.b.left / 4); parCol.set(c, [...(parCol.get(c) || []), it]); }
  for (const l of parCol.values()) {
    l.sort((p, q) => (p.b.top + p.dy) - (q.b.top + q.dy));
    const lg = l.map(() => 1), prec = l.map(() => -1);
    for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++)
      if (l[j].b.top < l[i].b.top && lg[j] + 1 > lg[i]) { lg[i] = lg[j] + 1; prec[i] = j; }
    let i = lg.indexOf(Math.max(...lg));
    l.forEach(it => { it.croise = true; });
    while (i >= 0) { l[i].croise = false; i = prec[i]; }
  }
  const v0 = colonnes ? (versListe ? 0 : 0.48) : 0, v1 = colonnes ? (versListe ? 0.48 : 1) : 1, l = v1 - v0;
  for (const { el, dx, dy, coupe, croise } of items) {
    const monte = !croise;
    let k;
    if (colonnes) {
      const mi = versListe ? `translate(${dx}px,0px)` : `translate(0px,${dy}px)`;
      // vers la liste, la rangée déjà pleine largeur est rognée à son ancienne largeur, puis se déplie en glissant
      const c0 = `inset(0px ${coupe}px 0px 0px round 12px)`, c1 = 'inset(0px 0px 0px 0px round 12px)';
      k = [{ transform: `translate(${dx}px,${dy}px)`, clipPath: c0, easing: ent }, { transform: mi, clipPath: c0, offset: 0.48, easing: ent }, { transform: 'none', clipPath: c1 }];
    } else {
      const ecart = croise ? 'translateX(14px) scale(.95)' : 'scale(1)';
      k = [{ transform: `translate(${dx}px,${dy}px)`, easing: ent }, { transform: `translate(0px,${dy * 0.5}px) ${ecart}`, offset: 0.5, easing: ent }, { transform: 'none' }];
    }
    const duree = colonnes ? 820 : 620;
    const anim = el.animate(k, { duration: duree, fill: 'backwards' });
    if (croise) el.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: v0 }, { opacity: 0.3, offset: v0 + l * 0.08 }, { opacity: 0.3, offset: v1 - l * 0.12 }, { opacity: 1, offset: v1 }, { opacity: 1, offset: 1 }], { duration: duree });
    el.classList.add('en-vol', monte ? 'monte' : 'descend');
    const fini = () => el.classList.remove('en-vol', 'monte', 'descend');
    anim.finished.then(fini, fini);
  }
  app.querySelectorAll('.groupe h3, .coupure').forEach(el =>
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: colonnes ? 420 : 250, easing: 'ease-out', fill: 'backwards' }));
}
const coupure = '<div class="coupure"><span>Ligne des séries</span></div>';

function listeEquipes(anime = false) {
  const avant = anime ? photoFlip() : null;
  document.title = 'Hockey — Outils de Frank';
  const q = reg.q.trim().toLowerCase();
  const filtre = e => !q || (e.nom + ' ' + e.abr + ' ' + e.ville).toLowerCase().includes(q);
  const toutes = E.equipes.filter(filtre);
  const favs = CONNECTE ? FAV.map(a => E.equipes.find(e => e.abr === a)).filter(Boolean) : [];
  let blocs = '';
  if (reg.tri === 'ligue') blocs = groupe('', [...toutes].sort(parClassement), e => e.rang.ligue);
  else {
    // une colonne par association : l'Est à gauche, l'Ouest à droite (empilées sur téléphone)
    for (const conf of ['Eastern', 'Western']) {
      const dc = toutes.filter(e => e.conf === conf);
      const divs = Object.keys(DIV).filter(d => E.equipes.some(e => e.div === d && e.conf === conf));
      let s = '';
      if (reg.tri === 'conference') s = groupe('', dc.sort((a, b) => a.rang.conf - b.rang.conf), e => e.rang.conf);
      else if (reg.tri === 'division') for (const div of divs) s += groupe(DIV[div], dc.filter(e => e.div === div).sort((a, b) => a.rang.div - b.rang.div), e => e.rang.div);
      else {
        for (const div of divs) s += groupe(`${DIV[div]} <span class="petit">· top 3</span>`, dc.filter(e => e.div === div && !e.rang.wc).sort((a, b) => a.rang.div - b.rang.div), e => e.rang.div);
        const wc = dc.filter(e => e.rang.wc).sort((a, b) => a.rang.wc - b.rang.wc);
        const dedans = wc.filter(e => e.rang.wc <= 2), dehors = wc.filter(e => e.rang.wc > 2);
        s += groupe('Wild card', dedans, e => 'WC' + e.rang.wc, (dedans.length && dehors.length ? coupure : '') + dehors.map(e => ligneEquipe(e, e.rang.wc)).join(''));
      }
      blocs += `<section class="conf"><h2 class="conf-t" data-flip="conf-${conf}">Association de l'${CONF[conf]}</h2>${s || '<p class="vide">Aucune équipe.</p>'}</section>`;
    }
    blocs = `<div class="confs">${blocs}</div>`;
  }
  if (!toutes.length) blocs = '<p class="vide">Aucune équipe ne correspond.</p>';
  const epingles = favs.length ? `<nav class="favs" aria-label="Mes favoris">${favs.map(e => `<a href="#${e.abr}" data-flip="fav-${e.abr}" title="${esc(e.nom)}">${logo(e.abr, 'logo')}<span class="etoile-t" aria-hidden="true">★</span><span class="sr">${esc(e.nom)}</span></a>`).join('')}</nav>` : '';
  const saison = String(E.saison).slice(0, 4) + '-' + String(E.saison).slice(4);
  const actif = document.activeElement && document.activeElement.id === 'q';
  app.innerHTML = `
    <nav class="raccourcis" aria-label="Autres sections">
      <a class="racc racc-sal" href="#salaires">
        <span class="racc-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><ellipse cx="9" cy="6" rx="6" ry="2.6"/><path d="M3 6v4c0 1.4 2.7 2.6 6 2.6s6-1.2 6-2.6V6"/><path d="M3 10v4c0 1.4 2.7 2.6 6 2.6"/><path d="M3 14v4c0 1.4 2.7 2.6 6 2.6"/><ellipse cx="16" cy="14" rx="5.5" ry="2.4"/><path d="M10.5 14v4c0 1.3 2.5 2.4 5.5 2.4s5.5-1.1 5.5-2.4v-4"/></svg></span>
        <span class="racc-t"><b>Masse salariale</b><small><span class="d-l">Plafond, espace, contrats et choix au repêchage des 32 équipes</span><span class="d-c">Plafond, espace, contrats, repêchage</span></small></span>
        <span class="racc-fl" aria-hidden="true"></span></a>
      <a class="racc racc-st" href="#strategies">
        <span class="racc-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="2.5" y="3.5" width="19" height="17" rx="3"/><path d="M6 8l3 3M9 8l-3 3"/><circle cx="16.5" cy="15.5" r="2"/><path d="M8.5 15.5c2 0 4-1.5 5-5" stroke-dasharray="1.6 1.6"/><path d="M12 9.6l1.6.8.6-1.7"/></svg></span>
        <span class="racc-t"><b>Stratégies</b><small><span class="d-l">Les systèmes de jeu, animés sur une glace</span><span class="d-c">Systèmes de jeu animés sur la glace</span></small></span>
        <span class="racc-fl" aria-hidden="true"></span></a>
    </nav>
    <div class="entete">
      <div><h2>Les 32 équipes</h2><p>Saison ${saison} · classement du ${dateFr(E.maj)} · <span class="legende-series">en position de séries</span>${CONNECTE && !favs.length ? ' · ☆ pour épingler une équipe ici' : ''}</p></div>
      <div class="outils">
        <input id="q" class="cherche" type="search" placeholder="Chercher une équipe" value="${esc(reg.q)}" aria-label="Chercher une équipe">
        <div class="seg" role="group" aria-label="Ordre">
          ${VUES.map(([k, t]) => `<button type="button" data-tri="${k}" aria-pressed="${reg.tri === k}">${t}</button>`).join('')}
        </div>
      </div>
    </div>
    ${epingles}
    ${blocs}
    <div data-flip="nuage">${nuageLigue()}</div>`;
  if (avant) jouerFlip(avant);
  const champ = $('#q');
  champ.addEventListener('input', () => { reg.q = champ.value; listeEquipes(); });
  if (actif) { champ.focus(); champ.setSelectionRange(champ.value.length, champ.value.length); }
  app.querySelectorAll('[data-tri]').forEach(b => b.addEventListener('click', () => {
    if (reg.tri === b.dataset.tri) return;
    reg.tri = b.dataset.tri; try { sessionStorage.setItem('hockey.liste', JSON.stringify(reg)); } catch (e) {} listeEquipes(true);
  }));
}

// la ligue en un coup d'œil : xG pour et contre par match, une équipe par logo
function nuageLigue() {
  const pts = E.equipes.map(e => ({ abr: e.abr, nom: e.nom, x: e.xg.pour / e.pj, y: e.xg.contre / e.pj }));
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const pad = 0.15, x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
  const etroit = innerWidth < 600;
  const W = etroit ? 420 : 760, H = etroit ? 400 : 430, m = { g: 46, d: 16, h: 14, b: 40 };
  const X = v => m.g + (v - x0) / (x1 - x0) * (W - m.g - m.d);
  const Y = v => m.h + (v - y0) / (y1 - y0) * (H - m.h - m.b);   // contre : moins, c'est mieux → en haut
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  const graduations = (a, b) => { const r = []; for (let v = Math.ceil(a * 4) / 4; v <= b; v += 0.25) r.push(+v.toFixed(2)); return r; };
  const tx = graduations(x0, x1), ty = graduations(y0, y1);
  return `<section class="carte nuage" aria-label="Buts attendus par match, pour et contre">
    <h3>La ligue en un coup d'œil</h3>
    <p class="sous">Buts attendus (xG) par match : créés (vers la droite) et accordés (vers le haut, moins c'est mieux). En haut à droite, les équipes qui dominent le jeu.</p>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Nuage des 32 équipes">
      ${tx.map(v => `<line class="axe" x1="${X(v)}" x2="${X(v)}" y1="${m.h}" y2="${H - m.b}" stroke-opacity=".35"/><text x="${X(v)}" y="${H - m.b + 16}" text-anchor="middle">${nf(v, 2)}</text>`).join('')}
      ${ty.map(v => `<line class="axe" x1="${m.g}" x2="${W - m.d}" y1="${Y(v)}" y2="${Y(v)}" stroke-opacity=".35"/><text x="${m.g - 6}" y="${Y(v) + 4}" text-anchor="end">${nf(v, 2)}</text>`).join('')}
      <line class="moy" x1="${X(mx)}" x2="${X(mx)}" y1="${m.h}" y2="${H - m.b}"/><line class="moy" x1="${m.g}" x2="${W - m.d}" y1="${Y(my)}" y2="${Y(my)}"/>
      <text class="quad" x="${W - m.d - 6}" y="${m.h + 14}" text-anchor="end">Dominantes</text>
      <text class="quad" x="${m.g + 6}" y="${H - m.b - 8}">En difficulté</text>
      <text class="quad" x="${W - m.d - 6}" y="${H - m.b - 8}" text-anchor="end">Jeu ouvert</text>
      <text class="quad" x="${m.g + 6}" y="${m.h + 14}">Jeu serré</text>
      <text x="${(W + m.g) / 2}" y="${H - 6}" text-anchor="middle">xG pour par match →</text>
      <text x="12" y="${(H - m.b) / 2}" text-anchor="middle" transform="rotate(-90 12 ${(H - m.b) / 2})">← xG contre par match</text>
      ${pts.map(p => `<a href="#${p.abr}" aria-label="${esc(p.nom)}"><title>${esc(p.nom)} : ${nf(p.x, 2)} pour, ${nf(p.y, 2)} contre</title>
        <image class="l-sombre" href="hockey/logos/${p.abr}_dark.svg" x="${X(p.x) - 15}" y="${Y(p.y) - 11}" width="30" height="22"/>
        <image class="l-clair" href="hockey/logos/${p.abr}_light.svg" x="${X(p.x) - 15}" y="${Y(p.y) - 11}" width="30" height="22"/></a>`).join('')}
    </svg>
  </section>`;
}

// ================= fiche d'une équipe =================
let D = null, EQ = null;
const etat = { cote: 'pour', mode: 'points', res: new Set(['G', 'S', 'M']), force: 'tout', per: 'tout', match: 'saison', zf: 'all', triJ: 'pts', triSens: -1 };

function xgTir(t) {
  const M = E.xg;
  if (t[5] === 'B') return 0;
  if (t[7].endsWith('-EN')) return M.en;
  const dx = 89 - t[3], dist = Math.hypot(dx, t[4]);
  const ang = dx > 0 ? Math.atan2(Math.abs(t[4]), dx) * 180 / Math.PI : 90;
  let p = M.da[Math.min(Math.floor(dist / 5), 13)][Math.min(Math.floor(ang / 15), 5)] * (M.ty[String(t[6])] ?? 1);
  if (t[9]) p *= M.rb;
  return Math.min(p, 0.95) * M.cal;
}

async function ficheEquipe(abr) {
  EQ = PAR[abr];
  if (!EQ) { location.hash = ''; return; }
  document.title = EQ.nom + ' — Hockey';
  app.innerHTML = `<a class="retour" href="#">← Toutes les équipes</a><p class="charge">Chargement des tirs…</p>`;
  window.scrollTo(0, 0);
  D = await equipe(abr);
  if (decodeURIComponent(location.hash.slice(1)).split('/')[0] !== abr) return;
  for (const l of [D.pour, D.contre]) for (const t of l) if (t.xg == null) t.xg = xgTir(t);
  etat.match = 'saison';
  const e = EQ, [hv, hd, hdp] = e.dom, [ev, ed, edp] = e.ext, [dv, dd, ddp] = e.dix;
  const serie = e.serie ? (e.serie[0] === 'W' ? 'V' : e.serie[0] === 'L' ? 'D' : 'DP') + e.serie.slice(1) : '–';
  app.innerHTML = `
    <a class="retour" href="#">← Toutes les équipes</a>
    <header class="tete">
      ${logo(e.abr, 'logo')}
      <div>
        <h2>${esc(e.nom)}</h2>
        <div class="rangs">${ordinal(e.rang.div)} ${esc(DIV[e.div] || e.div)} · ${ordinal(e.rang.conf)} dans l'${esc(CONF[e.conf] || e.conf)} · ${ordinal(e.rang.ligue)} de la LNH</div>
        <div class="fiche">
          <span>Fiche <b>${e.v}-${e.d}-${e.dp}</b></span><span>Domicile <b>${hv}-${hd}-${hdp}</b></span><span>Extérieur <b>${ev}-${ed}-${edp}</b></span>
          <span>10 derniers <b>${dv}-${dd}-${ddp}</b></span><span>Série <b>${serie}</b></span><span>Buts <b>${e.bp} - ${e.bc}</b></span>
        </div>
      </div>
      <div class="gros">${boutonEtoile(e.abr)}<b>${e.pts}</b><small>points en ${e.pj} matchs · ${pct(e.pctPts, 1)}</small></div>
    </header>
    <nav class="onglets" aria-label="Sections">
      <a href="#${abr}/glace" data-sec="glace">Glace des tirs</a><a href="#${abr}/zones" data-sec="zones">Temps par zone</a>
      <a href="#${abr}/stats" data-sec="stats">Statistiques</a><a href="#${abr}/edge" data-sec="edge">NHL EDGE</a>
      <a href="#${abr}/joueurs" data-sec="joueurs">Joueurs</a><a href="#${abr}/salaire" data-sec="salaire">Masse salariale</a><a href="#${abr}/repechage" data-sec="repechage">Repêchage</a><a href="#${abr}/matchs" data-sec="matchs">Matchs</a>
    </nav>
    <section class="carte bloc" id="glace"></section>
    <section class="carte bloc" id="zones"></section>
    <section class="carte bloc" id="stats"></section>
    <section class="carte bloc" id="edge"></section>
    <section class="carte bloc" id="joueurs"></section>
    <section class="carte bloc" id="salaire"></section>
    <section class="carte bloc" id="repechage"></section>
    <section class="carte bloc" id="matchs"></section>
    <p class="note">Sources : API publique de la LNH (classement, statistiques, jeu par jeu de chaque match) et NHL EDGE (suivi des joueurs et de la rondelle). Buts attendus : modèle du site, calculé avec tous les tirs de la saison. Données du ${dateFr(D.maj)}. Masse salariale : <a href="https://capwages.com" target="_blank" rel="noopener">CapWages</a>.</p>`;
  app.querySelectorAll('.onglets a').forEach(a => a.addEventListener('click', ev => {
    ev.preventDefault(); $('#' + a.dataset.sec).scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  blocGlace(); blocZones(); blocStats(); blocEdge(); blocJoueurs(); blocMatchs();
  blocSalaire(abr);
  suivreOnglets();
}

function suivreOnglets() {
  const liens = [...app.querySelectorAll('.onglets a')];
  const obs = new IntersectionObserver(es => {
    for (const en of es) if (en.isIntersecting) {
      liens.forEach(a => a.classList.toggle('actif', a.dataset.sec === en.target.id));
      // sur téléphone, la barre des onglets défile de côté pour montrer l'onglet actif
      const a = liens.find(x => x.dataset.sec === en.target.id), nav = a && a.parentElement;
      if (nav && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2, behavior: sansMouvement.matches ? 'auto' : 'smooth' });
    }
  }, { rootMargin: '-40% 0px -55% 0px' });
  app.querySelectorAll('section.bloc').forEach(s => obs.observe(s));
}

// ---------- glace des tirs ----------
const seg = (nom, choix, val, cls = '') => `<div class="seg ${cls}" role="group" aria-label="${nom}">${choix.map(([k, t]) => `<button type="button" data-${nom}="${k}" aria-pressed="${val === k}">${t}</button>`).join('')}</div>`;

function glaceSVG() {
  // patinoire de la LNH : 200 × 85 pi, coins de 28 pi ; lignes de but à 89 pi du centre, lignes bleues à 25 pi
  const cercle = (x, y) => `<circle class="lr-f" cx="${x}" cy="${y}" r="15"/><circle class="pt-r" cx="${x}" cy="${y}" r="1"/>
      ${[-1, 1].map(sx => [-1, 1].map(sy => `<line class="lr" stroke-width=".35" x1="${x + sx * 2}" x2="${x + sx * 2}" y1="${y + sy * 14.6}" y2="${y + sy * 17}"/>`).join('')).join('')}`;
  const yLigneBut = Math.sqrt(28 ** 2 - (89 - 72) ** 2) + 42.5 - 28;   // la ligne de but s'arrête à la bande arrondie
  return `
    <defs><clipPath id="pat"><rect x="-100" y="-42.5" width="200" height="85" rx="28" ry="28"/></clipPath>
      <filter id="flou" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.4"/></filter></defs>
    <rect class="surface" x="-100" y="-42.5" width="200" height="85" rx="28" ry="28"/>
    <g clip-path="url(#pat)">
      <g id="chaleur"></g>
      <line class="lr" x1="0" x2="0" y1="-42.5" y2="42.5" stroke-width="1"/>
      <line class="lb" x1="-25" x2="-25" y1="-42.5" y2="42.5"/><line class="lb" x1="25" x2="25" y1="-42.5" y2="42.5"/>
      <circle class="lb-f" cx="0" cy="0" r="15"/><circle class="pt-b" cx="0" cy="0" r=".5"/>
      ${[-89, 89].map(x => `<line class="lr" stroke-width=".35" x1="${x}" x2="${x}" y1="${-yLigneBut}" y2="${yLigneBut}"/>`).join('')}
      ${[-69, 69].map(x => cercle(x, -22) + cercle(x, 22)).join('')}
      ${[-20, 20].map(x => `<circle class="pt-r" cx="${x}" cy="-22" r="1"/><circle class="pt-r" cx="${x}" cy="22" r="1"/>`).join('')}
      ${[-1, 1].map(s => `<path class="zone-but" d="M ${s * 89} -4 L ${s * (89 - 4.5)} -4 A 6 6 0 0 ${s > 0 ? 0 : 1} ${s * (89 - 4.5)} 4 L ${s * 89} 4 Z"/>
        <path class="filet" d="M ${s * 89} -3 L ${s * 92.5} -3 Q ${s * 93.8} 0 ${s * 92.5} 3 L ${s * 89} 3"/>`).join('')}
      <g id="tirs"></g>
    </g>
    <rect class="bande" x="-100" y="-42.5" width="200" height="85" rx="28" ry="28"/>`;
}

function blocGlace() {
  const s = $('#glace');
  const opts = ['<option value="saison">Toute la saison</option>', '<option value="d10">10 derniers matchs</option>', '<option value="d5">5 derniers matchs</option>']
    .concat(D.matchs.map((m, i) => [m, i]).reverse().map(([m, i]) => `<option value="${i}">${dateFr(m.date)} · ${m.dom ? 'c.' : '@'} ${m.adv} (${m.res === 'V' ? 'V' : m.res === 'DP' ? 'DP' : 'D'} ${m.bp}-${m.bc})</option>`));
  s.innerHTML = `
    <h3>Glace des tirs</h3>
    <p class="sous">Les tirs ${esc(EQ.nomCourt ? 'des ' + EQ.nomCourt : '')} attaquent vers la droite, ceux de leurs adversaires vers la gauche. Toucher un tir pour le détail.</p>
    <div class="filtres">
      ${seg('cote', [['pour', 'Leurs tirs'], ['contre', 'Tirs adverses'], ['deux', 'Les deux']], etat.cote)}
      ${seg('mode', [['points', 'Tirs'], ['chaleur', 'Carte de chaleur']], etat.mode)}
      <div class="seg pastilles" role="group" aria-label="Résultat">
        ${[['G', 'Buts', 'var(--but)'], ['S', 'Cadrés', 'currentColor'], ['M', 'Ratés', 'transparent;box-shadow:inset 0 0 0 1.5px currentColor'], ['B', 'Bloqués', 'var(--muted)']]
          .map(([k, t, c]) => `<button type="button" data-res="${k}" aria-pressed="${etat.res.has(k)}"><i class="pt" style="background:${c}"></i>${t}</button>`).join('')}
      </div>
    </div>
    <div class="filtres">
      ${seg('force', [['tout', 'Toutes forces'], ['EV', 'Égalité'], ['PP', 'Avantage'], ['SH', 'Désavantage']], etat.force)}
      ${seg('per', [['tout', 'Toutes périodes'], ['1', '1re'], ['2', '2e'], ['3', '3e'], ['P', 'Prol.']], etat.per)}
      <label class="selm">Matchs <select id="selMatch">${opts.join('')}</select></label>
    </div>
    <div class="glace" id="glaceBoite">
      <svg viewBox="-101 -43.5 202 87" role="img" aria-label="Patinoire de la LNH avec les tirs">${glaceSVG()}</svg>
      <div class="bulle" id="bulle" role="status"></div>
    </div>
    <div class="legende" id="legende"></div>
    <div class="bilan" id="bilan"></div>`;
  s.querySelectorAll('[data-cote]').forEach(b => b.onclick = () => { etat.cote = b.dataset.cote; majFiltres(); });
  s.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { etat.mode = b.dataset.mode; majFiltres(); });
  s.querySelectorAll('[data-force]').forEach(b => b.onclick = () => { etat.force = b.dataset.force; majFiltres(); });
  s.querySelectorAll('[data-per]').forEach(b => b.onclick = () => { etat.per = b.dataset.per; majFiltres(); });
  s.querySelectorAll('[data-res]').forEach(b => b.onclick = () => {
    const k = b.dataset.res; etat.res.has(k) ? etat.res.delete(k) : etat.res.add(k);
    if (!etat.res.size) etat.res.add(k);
    majFiltres();
  });
  $('#selMatch').onchange = e => { etat.match = e.target.value; dessinerTirs(); };
  // bulle : le tir le plus proche du doigt ou de la souris
  const svg = s.querySelector('svg'), bulle = $('#bulle'), boite = $('#glaceBoite');
  let choisi = null;
  const montrer = ev => {
    const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    let best = null, bd = 4.5;
    for (const c of svg.querySelectorAll('#tirs [data-i]')) {
      const d = Math.hypot(+c.dataset.x - p.x, +c.dataset.y - p.y);
      if (d < bd) { bd = d; best = c; }
    }
    if (choisi) choisi.classList.remove('choisi');
    choisi = best;
    if (!best) { bulle.classList.remove('vu'); return; }
    best.classList.add('choisi');
    const t = (best.dataset.c === 'p' ? D.pour : D.contre)[+best.dataset.i];
    const m = D.matchs[t[0]], qui = D.joueurs[t[8]] || '?';
    const per = t[1] > 3 ? 'prol.' : t[1] + (t[1] === 1 ? 're' : 'e');
    const adv = best.dataset.c === 'p' ? `contre ${m.adv}` : `par ${m.adv}`;
    bulle.innerHTML = `<b>${RES_FR[t[5]]}${t[5] === 'G' ? ' !' : ''}</b> · ${esc(qui)}<br>${D.types[t[6]] ? esc(TYPES_FR[D.types[t[6]]] || D.types[t[6]]) + ' · ' : ''}${Math.round(Math.hypot(89 - t[3], t[4]))} pi du filet<br>
      ${per} période, ${mmss(t[2])} · ${FORCE_FR[t[7].split('-')[0]] || ''}${t[7].endsWith('-EN') ? ', filet désert' : ''}${t[9] ? ', retour de lancer' : ''}<br>
      <span class="muet">${dateFr(m.date)} · ${adv}${t[5] !== 'B' ? ` · xG ${nf(t.xg, 2)}` : ''}</span>`;
    const r = boite.getBoundingClientRect(), rc = best.getBoundingClientRect();
    const x = Math.min(Math.max(rc.left + rc.width / 2 - r.left, 120), r.width - 120);
    bulle.style.left = x + 'px'; bulle.style.top = (rc.top - r.top) + 'px';
    bulle.classList.add('vu');
  };
  svg.addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse') montrer(ev); });
  svg.addEventListener('pointerdown', montrer);
  svg.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') { bulle.classList.remove('vu'); if (choisi) choisi.classList.remove('choisi'); } });
  majFiltres();
}

function majFiltres() {
  const s = $('#glace');
  for (const k of ['cote', 'mode', 'force', 'per']) s.querySelectorAll(`[data-${k}]`).forEach(b => b.setAttribute('aria-pressed', b.dataset[k] === etat[k]));
  s.querySelectorAll('[data-res]').forEach(b => b.setAttribute('aria-pressed', etat.res.has(b.dataset.res)));
  dessinerTirs();
}

function garder(t) {
  if (!etat.res.has(t[5])) return false;
  if (etat.force !== 'tout' && t[7].split('-')[0] !== etat.force) return false;
  if (etat.per !== 'tout' && (etat.per === 'P' ? t[1] <= 3 : t[1] !== +etat.per)) return false;
  const n = D.matchs.length;
  if (etat.match === 'd10' && t[0] < n - 10) return false;
  if (etat.match === 'd5' && t[0] < n - 5) return false;
  if (!isNaN(+etat.match) && etat.match !== '' && t[0] !== +etat.match) return false;
  return true;
}
const filtreSansRes = t => { const r = etat.res; etat.res = new Set(['G', 'S', 'M', 'B']); const ok = garder(t); etat.res = r; return ok; };

function dessinerTirs() {
  const g = $('#tirs'), ch = $('#chaleur');
  const listes = [];
  if (etat.cote !== 'contre') listes.push(['p', D.pour]);
  if (etat.cote !== 'pour') listes.push(['c', D.contre]);
  // une seule équipe : la demi-glace où elle attaque, en plus grand
  $('#glaceBoite svg').setAttribute('viewBox', etat.cote === 'pour' ? '-1 -43.5 102 87' : etat.cote === 'contre' ? '-101 -43.5 102 87' : '-101 -43.5 202 87');
  $('#glaceBoite').classList.toggle('demi', etat.cote !== 'deux');
  let html = '', chaleur = '';
  for (const [c, l] of listes) {
    const sgn = c === 'p' ? 1 : -1;   // adversaires : demi-tour (attaque vers la gauche)
    const vus = l.map((t, i) => [t, i]).filter(([t]) => garder(t));
    if (etat.mode === 'chaleur') {
      // grille de 4 pi pondérée par le xG (les tirs bloqués comptent pour un peu), floutée
      const P = 4, cel = new Map();
      for (const [t] of vus) {
        const x = sgn * t[3], y = -sgn * t[4];
        const k = Math.floor(x / P) + ',' + Math.floor(y / P);
        cel.set(k, (cel.get(k) || 0) + (t[5] === 'B' ? 0.02 : t.xg + 0.01));
      }
      // intensité relative au 97e centile (sinon la case devant le filet écrase tout le reste)
      const tri = [...cel.values()].sort((a, b) => a - b);
      const max = Math.max(0.001, tri[Math.floor(tri.length * 0.97)] || 0);
      const coul = c === 'p' ? 'var(--pour)' : 'var(--contre)';
      chaleur += `<g filter="url(#flou)">${[...cel].map(([k, v]) => { const [i, j] = k.split(',').map(Number);
        return `<rect x="${i * P}" y="${j * P}" width="${P}" height="${P}" fill="${coul}" fill-opacity="${Math.min(1, Math.pow(v / max, 0.55))}"/>`; }).join('')}</g>`;
      for (const [t, i] of vus) if (t[5] === 'G') {
        const x = sgn * t[3], y = -sgn * t[4];
        html += `<circle class="t-G${c === 'c' ? ' contre-g' : ''}" r="1.05" cx="${x}" cy="${y}" data-i="${i}" data-c="${c}" data-x="${x}" data-y="${y}"/>`;
      }
    } else {
      // buts dessus, puis cadrés, ratés et bloqués dessous
      const ordre = { B: 0, M: 1, S: 2, G: 3 };
      vus.sort((a, b) => ordre[a[0][5]] - ordre[b[0][5]]);
      for (const [t, i] of vus) {
        const x = sgn * t[3], y = -sgn * t[4], k = t[5];
        const att = `data-i="${i}" data-c="${c}" data-x="${x}" data-y="${y}"`;
        if (k === 'B') html += `<g class="${c === 'p' ? 'pour' : 'contre'}" ${att}><path class="t-B" d="M${x - .6} ${y - .6}L${x + .6} ${y + .6}M${x - .6} ${y + .6}L${x + .6} ${y - .6}"/></g>`;
        else if (k === 'G') html += `<circle class="t-G${c === 'c' ? ' contre-g' : ''}" r="1.15" cx="${x}" cy="${y}" ${att}/>`;
        else html += `<circle class="t-${k} ${c === 'p' ? 'pour' : 'contre'}" r="${k === 'S' ? 0.72 : 0.62}" cx="${x}" cy="${y}" ${att}/>`;
      }
    }
  }
  ch.innerHTML = chaleur; g.innerHTML = html;
  // légende et bilan (selon force, période et matchs choisis, tous résultats confondus)
  $('#legende').innerHTML = etat.mode === 'chaleur'
    ? `<span>Plus c'est intense, plus les tirs venaient d'endroits dangereux (somme des xG).</span><span><i style="background:var(--but)"></i>but</span>`
    : `<span><i style="background:var(--but)"></i>but${etat.cote !== 'pour' ? ' (rouge : but adverse)' : ''}</span><span><i style="background:var(--pour);opacity:.6"></i>cadré</span><span><i style="border:1.5px solid var(--pour)"></i>raté</span><span>× bloqué</span>${etat.cote !== 'pour' ? '<span><i style="background:var(--contre);opacity:.7"></i>adversaires</span>' : ''}`;
  const bilan = (l, cls, titre) => {
    const v = l.filter(filtreSansRes), nb = k => v.filter(t => t[5] === k).length;
    const b = nb('G'), cad = b + nb('S'), tent = v.length, xg = v.reduce((a, t) => a + t.xg, 0);
    return `<div class="cote ${cls}"><h4>${titre}</h4><dl>
      <div><dt>Tentatives</dt><dd>${tent}</dd></div><div><dt>Cadrés</dt><dd>${cad}</dd></div><div><dt>Buts</dt><dd>${b}</dd></div>
      <div><dt>% tir</dt><dd>${cad ? nf(100 * b / cad, 1) : '–'}</dd></div><div><dt>xG</dt><dd>${nf(xg, 1)}</dd></div>
      <div><dt>Buts − xG</dt><dd>${(b - xg > 0 ? '+' : '') + nf(b - xg, 1)}</dd></div></dl></div>`;
  };
  $('#bilan').innerHTML = bilan(D.pour, 'p', EQ.nomCourt || EQ.abr) + bilan(D.contre, 'c', 'Adversaires');
}

// ---------- temps par zone ----------
function blocZones() {
  const s = $('#zones');
  const forces = [['all', 'Toutes situations'], ['es', 'Égalité numérique'], ['pp', 'Avantage numérique'], ['pk', 'Désavantage numérique']];
  const z = EQ.zone[etat.zf], tps = EQ.temps[etat.zf], pj = EQ.temps.pj || EQ.pj;
  if (!z) { s.innerHTML = '<h3>Temps par zone</h3><p class="muet">Pas encore de données NHL EDGE pour cette équipe.</p>'; return; }
  const zs = [['d', 'Défensive', 'var(--zD)', 'rD', 'ligueD'], ['n', 'Neutre', 'var(--zN)', 'rN', 'ligueN'], ['o', 'Offensive', 'var(--zO)', 'rO', 'ligueO']];
  // la glace partagée selon les vraies zones (lignes bleues à ±25 pi) ; l'intensité de chaque zone suit son %
  const bornes = { d: [-100, -25], n: [-25, 25], o: [25, 100] };
  s.innerHTML = `
    <h3>Temps par zone</h3>
    <p class="sous">Part du temps de jeu où la rondelle était dans chaque zone (NHL EDGE), et le temps que ça représente. Les ${esc(EQ.nomCourt || EQ.abr)} attaquent vers la droite.</p>
    <div class="filtres">${seg('zf', forces, etat.zf)}</div>
    <div class="zones">
      <svg viewBox="-101 -43.5 202 87" role="img" aria-label="Temps par zone sur la patinoire">
        <defs><clipPath id="patZ"><rect x="-100" y="-42.5" width="200" height="85" rx="28" ry="28"/></clipPath></defs>
        <g clip-path="url(#patZ)">
          ${zs.map(([k, nom, c]) => { const [a, b] = bornes[k], v = z[k];
            return `<g class="z"><rect x="${a}" y="-42.5" width="${b - a}" height="85" fill="${c}" fill-opacity="${0.35 + 0.6 * Math.min(1, v / 0.6)}"/>
              <text class="nomz" x="${(a + b) / 2}" y="-20">${nom}</text>
              <text class="pct" x="${(a + b) / 2}" y="2">${nf(v * 100, 1)} %</text>
              <text class="tps" x="${(a + b) / 2}" y="12">${mmss(v * tps / pj)} par match</text></g>`; }).join('')}
          <line x1="-25" x2="-25" y1="-42.5" y2="42.5" stroke="var(--l-bleue)" stroke-width="1.2"/><line x1="25" x2="25" y1="-42.5" y2="42.5" stroke="var(--l-bleue)" stroke-width="1.2"/>
          <line x1="0" x2="0" y1="-42.5" y2="42.5" stroke="var(--l-rouge)" stroke-width="1" stroke-opacity=".7"/>
          <line x1="-89" x2="-89" y1="-40" y2="40" stroke="var(--l-rouge)" stroke-width=".4"/><line x1="89" x2="89" y1="-40" y2="40" stroke="var(--l-rouge)" stroke-width=".4"/>
        </g>
        <rect x="-100" y="-42.5" width="200" height="85" rx="28" ry="28" fill="none" stroke="var(--bande)" stroke-width=".9"/>
      </svg>
    </div>
    <div class="defile"><table class="tab">
      <thead><tr><th>Zone</th><th>Part</th><th>Moy. LNH</th><th>Rang</th><th>Par match</th><th>Saison</th></tr></thead>
      <tbody>${zs.map(([k, nom, c, rk, lk]) => `<tr><td><span class="pastille-z" style="background:${c}"></span>${nom}</td>
        <td class="num">${pct(z[k])}</td><td class="num muet">${pct(z[lk])}</td>
        <td class="num" style="color:${couleurRang(k === 'd' ? 33 - z[rk] : k === 'o' ? z[rk] : null)}">${ordinal(z[rk])}</td>
        <td class="num">${mmss(z[k] * tps / pj)}</td><td class="num">${heures(z[k] * tps)}</td></tr>`).join('')}
        <tr><td class="muet">Total</td><td class="num muet">100 %</td><td></td><td></td><td class="num muet">${mmss(tps / pj)}</td><td class="num muet">${heures(tps)}</td></tr>
      </tbody></table></div>
    <p class="note">Rang : 1er = la plus grande part de la ligue (en zone défensive, être loin du 1er rang est une bonne chose). Temps : durée réelle des ${pj} matchs (prolongations comprises) ; en avantage et en désavantage numériques, le temps compté par la LNH ; à égalité numérique, le reste (filet désert compris).</p>`;
  s.querySelectorAll('[data-zf]').forEach(b => b.onclick = () => { etat.zf = b.dataset.zf; blocZones(); });
}

// ---------- statistiques, rang dans la ligue ----------
function rangDe(f, haut = true) {
  const vals = E.equipes.map(f).filter(v => v != null && !isNaN(v)).sort((a, b) => haut ? b - a : a - b);
  return v => v == null || isNaN(v) ? null : vals.findIndex(x => x === v) + 1;
}
function tuile(label, val, rang, sous = '') {
  return `<div class="tuile"><span>${label}</span><b class="num">${val}</b><small>${rang ? ordinal(rang) + ' de la LNH' : ''}${sous ? (rang ? ' · ' : '') + sous : ''}</small>
    ${rang ? `<div class="rangbar"><i style="width:${(33 - rang) / 32 * 100}%;background:${couleurRang(rang)}"></i></div>` : ''}</div>`;
}
function blocStats() {
  const e = EQ, st = e.stats, r = e.rangs;
  const xgPct = t => t.xg.pour / (t.xg.pour + t.xg.contre);
  const fin = t => (t.bp - t.xg.pour) / t.pj;
  const arr = t => 1 - t.bc / Math.max(1, t.stats.tcm * t.pj);
  const pdo = t => t.bp / Math.max(1, t.stats.tpm * t.pj) + arr(t);
  const rx = rangDe(xgPct), rf = rangDe(fin), ra = rangDe(arr), rp = rangDe(pdo), rxp = rangDe(t => t.xg.pour / t.pj), rxc = rangDe(t => t.xg.contre / t.pj, false);
  $('#stats').innerHTML = `
    <h3>Statistiques</h3>
    <p class="sous">Rang dans la ligue : vert dans le top 8, rouge dans les 8 derniers.</p>
    <div class="tuiles">
      ${tuile('Buts pour / match', nf(st.bpm, 2), r.bpm)}
      ${tuile('Buts contre / match', nf(st.bcm, 2), r.bcm)}
      ${tuile('Tirs pour / match', nf(st.tpm, 1), r.tpm)}
      ${tuile('Tirs contre / match', nf(st.tcm, 1), r.tcm)}
      ${tuile('Avantage numérique', pct(st.an), r.an, `${st.anB} buts en ${st.anOcc} occasions`)}
      ${tuile('Désavantage numérique', pct(st.dn), r.dn)}
      ${tuile('xG pour / match', nf(e.xg.pour / e.pj, 2), rxp(e.xg.pour / e.pj))}
      ${tuile('xG contre / match', nf(e.xg.contre / e.pj, 2), rxc(e.xg.contre / e.pj))}
      ${tuile('Part des xG', pct(xgPct(e)), rx(xgPct(e)), 'domination du jeu')}
      ${tuile('Finition', (fin(e) > 0 ? '+' : '') + nf(fin(e), 2), rf(fin(e)), 'buts − xG par match')}
      ${tuile('% d\'arrêts', nf(arr(e), 3).replace(/^0/, ''), ra(arr(e)))}
      ${tuile('PDO', nf(pdo(e) * 1000, 0), rp(pdo(e)), 'chance : 1000 = moyenne')}
      ${tuile('Tentatives de tir (Corsi)', pct(st.corsi), r.corsi, 'part des tentatives')}
      ${tuile('Mises en jeu', pct(st.mj), r.mj, `zone off. ${pct(st.mjO, 0)} · déf. ${pct(st.mjD, 0)}`)}
      ${tuile('Mises en échec', st.mises, r.mises, nf(st.mises / e.pj, 1) + ' par match')}
      ${tuile('Tirs bloqués', st.bloques, r.bloques, nf(st.bloques / e.pj, 1) + ' par match')}
      ${tuile('Revirements provoqués', st.revirG, r.revirG)}
      ${tuile('Revirements commis', st.revirP, r.revirP)}
      ${tuile('Temps à 5 c. 5 / match', mmss(st.temps5c5), null)}
      ${tuile('Blanchissages', st.blanch, r.blanch)}
    </div>`;
}

// ---------- NHL EDGE ----------
function blocEdge() {
  const x = EQ.edge || {}, s = $('#edge');
  const sect = [...(D.secteurs || [])].sort((a, b) => b.tirs - a.tirs);
  const maxT = Math.max(1, ...sect.map(v => v.tirs));
  const t = (label, v, unite, rang, sous) => `<div class="tuile edge-tuile"><span>${label}</span><b class="num">${v}<small> ${unite}</small></b><small>${rang ? ordinal(rang) + ' de la LNH · ' : ''}${sous || ''}</small>
    ${rang ? `<div class="rangbar"><i style="width:${(33 - rang) / 32 * 100}%;background:${couleurRang(rang)}"></i></div>` : ''}</div>`;
  s.innerHTML = `
    <h3>NHL EDGE</h3>
    <p class="sous">Le suivi des joueurs et de la rondelle de la LNH : vitesses, distances et secteurs de tir.</p>
    <div class="tuiles">
      ${x.tirMax ? t('Tir le plus puissant', nf(x.tirMax.kmh, 1), 'km/h', x.tirMax.rang, `${esc(x.tirMax.joueur)}${x.tirMax.date ? ', ' + dateFr(x.tirMax.date) : ''} · moy. ${nf(x.tirMax.ligue, 1)}`) : ''}
      ${x.vitesseMax ? t('Patineur le plus rapide', nf(x.vitesseMax.kmh, 1), 'km/h', x.vitesseMax.rang, `${esc(x.vitesseMax.joueur)}${x.vitesseMax.date ? ', ' + dateFr(x.vitesseMax.date) : ''} · moy. ${nf(x.vitesseMax.ligue, 1)}`) : ''}
      ${x.distance ? t('Distance patinée', nf(x.distance.km, 0), 'km', x.distance.rang, `toute l'équipe · moy. ${nf(x.distance.ligue, 0)} · ${nf(x.distance.km / EQ.pj, 1)} km par match`) : ''}
      ${x.pointes20 ? t('Pointes à plus de 32 km/h', x.pointes20.n, '', x.pointes20.rang, nf(x.pointes20.n / EQ.pj, 1) + ' par match') : ''}
      ${x.pointes22 ? t('Pointes à plus de 35 km/h', x.pointes22.n, '', x.pointes22.rang, '') : ''}
      ${x.tirs90 ? t('Tirs à plus de 145 km/h', x.tirs90.n, '', x.tirs90.rang, '') : ''}
      ${x.diffTirs ? t('Différentiel de tentatives', (x.diffTirs.tentatives > 0 ? '+' : '') + nf(x.diffTirs.tentatives, 1), '/ match', x.diffTirs.rangT, `tirs cadrés : ${(x.diffTirs.cadres > 0 ? '+' : '') + nf(x.diffTirs.cadres, 1)}`) : ''}
    </div>
    ${sect.length ? `<h3 style="margin-top:16px;font-size:18px">Tirs cadrés par secteur</h3>
    <div class="defile"><table class="tab">
      <thead><tr><th>Secteur</th><th>Tirs cadrés</th><th></th><th>Rang</th><th>Buts</th><th>% tir</th></tr></thead>
      <tbody>${sect.map(v => `<tr><td>${esc(v.nom)}</td><td class="num">${v.tirs}</td><td><span class="barre-s" style="width:${Math.round(v.tirs / maxT * 120)}px"></span></td>
        <td class="num" style="color:${couleurRang(v.rangT)}">${ordinal(v.rangT)}</td><td class="num">${v.b}</td><td class="num">${v.pct == null ? '–' : pct(v.pct)}</td></tr>`).join('')}</tbody>
    </table></div>` : ''}`;
}

// ---------- joueurs ----------
const COLS_J = [['nom', 'Joueur', 0], ['pos', 'Pos.', 0], ['pj', 'PJ', 1], ['b', 'B', 1], ['a', 'A', 1], ['pts', 'Pts', 1], ['pm', '+/-', 1], ['pun', 'Pun.', 1],
  ['bAN', 'B AN', 1], ['tirs', 'Tirs', 1], ['pctTir', '% tir', 1], ['xg', 'xG', 1], ['temps', 'Temps', 1]];
function blocJoueurs() {
  const s = $('#joueurs');
  const POS = { C: 'C', L: 'AG', R: 'AD', D: 'D' };
  const l = [...(D.patineurs || [])].sort((a, b) => {
    const k = etat.triJ, va = a[k] ?? -1e9, vb = b[k] ?? -1e9;
    return typeof va === 'string' ? va.localeCompare(vb, 'fr') * -etat.triSens : (vb - va) * -etat.triSens || b.pts - a.pts;
  });
  const g = [...(D.gardiens || [])].sort((a, b) => b.pj - a.pj);
  s.innerHTML = `
    <h3>Joueurs</h3>
    <p class="sous">Patineurs de la saison (toucher un titre pour trier) ; xG : buts attendus de leurs tirs, modèle du site.</p>
    <div class="defile"><table class="tab"><thead><tr>${COLS_J.map(([k, t]) => `<th${etat.triJ === k ? ` aria-sort="${etat.triSens < 0 ? 'descending' : 'ascending'}"` : ''}><button type="button" data-tri="${k}">${t}</button></th>`).join('')}</tr></thead>
      <tbody>${l.map(p => `<tr><td>${esc(p.nom)}</td><td>${POS[p.pos] || esc(p.pos)}</td><td class="num">${p.pj}</td><td class="num">${p.b}</td><td class="num">${p.a}</td><td class="num"><b>${p.pts}</b></td>
        <td class="num">${p.pm > 0 ? '+' : ''}${p.pm}</td><td class="num">${p.pun}</td><td class="num">${p.bAN ?? '–'}</td><td class="num">${p.tirs ?? '–'}</td><td class="num">${p.tirs ? nf(p.pctTir * 100, 1) : '–'}</td>
        <td class="num">${p.xg != null ? nf(p.xg, 1) : '–'}</td><td class="num">${p.temps ? mmss(p.temps) : '–'}</td></tr>`).join('')}</tbody></table></div>
    ${g.length ? `<h3 style="margin-top:16px;font-size:18px">Gardiens</h3>
    <div class="defile"><table class="tab"><thead><tr><th>Gardien</th><th>PJ</th><th>V</th><th>D</th><th>DP</th><th>Moy.</th><th>% arr.</th><th>Arrêts</th><th>Blanch.</th></tr></thead>
      <tbody>${g.map(p => `<tr><td>${esc(p.nom)}</td><td class="num">${p.pj}</td><td class="num">${p.v ?? 0}</td><td class="num">${p.d ?? 0}</td><td class="num">${p.dp ?? 0}</td>
        <td class="num">${nf(p.moy, 2)}</td><td class="num">${nf(p.pctArr, 3).replace(/^0/, '')}</td><td class="num">${p.arrets ?? '–'} / ${p.tirs ?? '–'}</td><td class="num">${p.bl ?? 0}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  s.querySelectorAll('[data-tri]').forEach(b => b.onclick = () => {
    const k = b.dataset.tri;
    if (etat.triJ === k) etat.triSens = -etat.triSens; else { etat.triJ = k; etat.triSens = k === 'nom' || k === 'pos' ? 1 : -1; }
    blocJoueurs();
  });
}

// ---------- masse salariale (hockey/donnees/salaires/, compilées par hockey/outils/salaires.py depuis CapWages) ----------
let SALL = null;   // sommaire des 32 équipes, chargé une fois
const M$ = (v, d = 1) => v == null ? '–' : nf(v / 1e6, d) + ' M$';
const ch$ = v => v == null ? '' : v >= 1e6 ? nf(v / 1e6, 2) + ' M$' : nf(v / 1e3, 0) + ' k$';
const saisonFr = s => s.replace(/^(\d{4})-(\d{2})$/, (_, a, b) => `${a}-${a.slice(0, 2)}${b}`);
const GR_SAL = [['att', 'Attaquants'], ['def', 'Défenseurs'], ['gar', 'Gardiens'], ['bl', 'Blessés'], ['ltir', 'Blessés à long terme (LTIR)'],
  ['morte', 'Masse morte'], ['hors', 'Hors de l\'alignement (ne comptent pas)']];
const CLAUSE_FR = { NMC: ['CNM', 'clause de non-mouvement'], NTC: ['CNE', 'clause de non-échange'], 'M-NTC': ['CNE partielle', 'clause de non-échange partielle (liste d\'équipes)'] };
const POS_SAL = { C: 'C', LW: 'AG', RW: 'AD', L: 'AG', R: 'AD', D: 'D', G: 'G', F: 'A' };

// encadré « Sans ou avec compensation » : vue de la ligue (Contrats) et fiche d'équipe (Les contrats)
const infoCompensation = ouvert => `
  <details class="ct-info"${ouvert ? ' open' : ''}>
        <summary>Sans ou avec compensation : c'est quoi ?</summary>
        <div class="ct-info-g">
          <div><h4><span class="jas">JAS</span> Joueur autonome sans compensation</h4>
            <p>Un joueur de 27 ans ou plus au 30 juin, ou qui a joué 7 saisons dans la LNH. À la fin de son contrat, il signe où il veut le 1er juillet, et son équipe ne reçoit rien en retour.</p>
            <p class="muet">Cas particulier, le « groupe 6 » : 25 ans ou plus, 3 saisons professionnelles et moins de 80 matchs dans la LNH (28 pour un gardien).</p></div>
          <div><h4><span class="jac">JAC</span> Joueur autonome avec compensation</h4>
            <p>Un joueur plus jeune, qui ne remplit pas ces conditions. Son équipe garde ses droits si elle lui fait une <b>offre qualificative</b> avant la fin juin ; sinon, il devient JAS.</p>
            <ul>
              <li><b>Offre hostile :</b> une autre équipe peut lui offrir un contrat. Son équipe a 7 jours pour égaler l'offre et le garder.</li>
              <li><b>La compensation :</b> si elle ne l'égale pas, le joueur part et son ancienne équipe reçoit des choix au repêchage de l'équipe qui l'a signé (le barème est plus bas).</li>
              <li><b>Arbitrage :</b> un JAC qui a quelques saisons d'expérience peut demander l'arbitrage salarial ; un arbitre fixe alors son salaire. Une fois en arbitrage, il ne peut plus recevoir d'offre hostile.</li>
            </ul></div>
          <div class="ct-comp"><h4>Les compensations</h4>
            <p>La compensation est le prix d'une offre hostile : l'équipe qui signe le joueur donne à son ancienne équipe ses propres choix au repêchage (pas des choix obtenus d'autres équipes). Plus le salaire annuel offert est élevé, plus elle donne de choix. Ce salaire annuel, c'est la valeur totale du contrat divisée par le nombre d'années, mais au plus par 5 : un contrat de 60 M$ sur 6 ans compte donc pour 12 M$.</p>
            <div class="defile"><table class="tab comp-tab">
              <caption>Barème des offres signées à l'été 2026</caption>
              <thead><tr><th>Salaire annuel offert</th><th>Ce que l'ancienne équipe reçoit</th></tr></thead>
              <tbody>
                <tr><td class="num">jusqu'à 1,58 M$</td><td>Rien</td></tr>
                <tr><td class="num">1,58 à 2,39 M$</td><td>Un choix de 3e ronde</td></tr>
                <tr><td class="num">2,39 à 4,78 M$</td><td>Un choix de 2e ronde</td></tr>
                <tr><td class="num">4,78 à 7,16 M$</td><td>Un choix de 1re ronde et un de 3e</td></tr>
                <tr><td class="num">7,16 à 9,55 M$</td><td>Un choix de 1re, 2e et 3e ronde</td></tr>
                <tr><td class="num">9,55 à 11,94 M$</td><td>Deux choix de 1re ronde, un de 2e et un de 3e</td></tr>
                <tr><td class="num">plus de 11,94 M$</td><td>Quatre choix de 1re ronde</td></tr>
              </tbody></table></div>
            <ul>
              <li><b>Quand :</b> les choix viennent du repêchage suivant ; quand il y a plusieurs choix de 1re ronde, ils s'étalent sur les années suivantes.</li>
              <li><b>Chaque année :</b> les montants montent au même rythme que le salaire moyen de la ligue. Le barème de l'été ${new Date().getFullYear() + (new Date().getMonth() >= 6 ? 1 : 0)} sera un peu plus haut.</li>
              <li><b>Exemple :</b> à l'été 2026, les Flyers ont offert 90 M$ sur 5 ans à Leo Carlsson, soit 18 M$ par année. S'il était parti, les Ducks auraient reçu quatre choix de 1re ronde ; ils ont égalé l'offre et l'ont gardé.</li>
            </ul></div>
        </div>
      </details>`;
let infoFiche = false;   // encadré de la fiche : fermé au départ, gardé ouvert d'une équipe à l'autre
const SAL_EQ = {};
const salEquipe = abr => SAL_EQ[abr] || (SAL_EQ[abr] = json(`hockey/donnees/salaires/${abr}.json`).catch(e => { delete SAL_EQ[abr]; throw e; }));
async function blocSalaire(abr) {
  const s = $('#salaire');
  s.innerHTML = '<h3>Masse salariale</h3><p class="charge">Chargement des contrats…</p>';
  let T;
  try {
    [T, SALL] = await Promise.all([salEquipe(abr), SALL || json('hockey/donnees/salaires/ligue.json')]);
  } catch (e) {
    s.innerHTML = '<h3>Masse salariale</h3><p class="sous">Les données de la masse salariale ne sont pas encore disponibles pour cette équipe.</p>';
    return;
  }
  if (!EQ || EQ.abr !== abr || !$('#salaire')) return;
  blocRepechage(T, abr);
  const L = Object.values(SALL.equipes);
  const rang = (f, haut) => { const v = f(SALL.equipes[abr]); return v == null ? null : L.map(f).filter(x => x != null).sort((a, b) => haut ? b - a : a - b).indexOf(v) + 1; };
  const J = T.joueurs, n = T.saisons.length;
  const somme = g => J.filter(j => j.g === g).reduce((t, j) => t + (j.ch[0] || 0), 0);
  // la jauge : le plafond de la saison, partagé par position ; « autres » = ce que le sommaire compte en plus (report de bonis…)
  const parts = [['att', 'Attaquants', somme('att'), 'var(--pour)'], ['def', 'Défenseurs', somme('def'), '#8f7cf0'], ['gar', 'Gardiens', somme('gar'), 'var(--but)'],
    ['bl', 'Blessés', somme('bl'), '#5d7f95'], ['morte', 'Masse morte', somme('morte'), 'var(--contre)']];
  const autres = T.masse - parts.reduce((t, p) => t + p[2], 0);
  if (autres > 5e4) parts.push(['autres', T.report ? 'Report de bonis et autres' : 'Autres', autres, 'var(--muted)']);
  const pl = T.plafond, w = v => Math.max(0, v / pl * 100);
  const eng = T.engages.map((v, i) => ({ s: T.saisons[i], v, p: T.plafonds[i], nb: T.sousContrat[i] }));
  const maxE = Math.max(...eng.map(e => Math.max(e.v, e.p)));
  // le tableau des contrats
  const etat_ = s.dataset.hors === '1';
  const ligne = j => {
    const cl = j.clause && CLAUSE_FR[j.clause.split(',')[0]] || (j.clause && j.clause.includes('NMC') ? CLAUSE_FR.NMC : null);
    const finI = T.saisons.indexOf(j.fin);
    const cel = j.ch.map((v, i) => {
      if (v != null) {
        const a = Math.min(1, v / 12e6);
        return `<td class="num sal-c" style="--a:${(0.08 + a * 0.5).toFixed(2)}">${ch$(v)}</td>`;
      }
      if (i === finI + 1 && j.g !== 'morte' && j.statut) {
        const rfa = /RFA/.test(j.statut);
        return `<td class="sal-fin"><span class="${rfa ? 'jac' : 'jas'}" title="${rfa ? 'joueur autonome avec compensation' : 'joueur autonome sans compensation'}">${rfa ? 'JAC' : 'JAS'}</span></td>`;
      }
      return '<td></td>';
    }).join('');
    return `<tr class="g-${j.g}"><td><span class="sal-nom">${esc(j.nom)}</span>${j.elc ? ' <span class="bad" title="contrat de recrue (entrée dans la ligue)">Recrue</span>' : ''}${cl ? ` <span class="bad" title="${cl[1]}">${cl[0]}</span>` : ''}${j.retenu && j.g !== 'morte' ? ' <span class="bad" title="une autre équipe paie une partie de son salaire">retenu</span>' : ''}${j.motif ? ` <span class="muet petit motif">${esc(j.motif)}</span>` : ''}</td>
      <td>${POS_SAL[j.pos] || esc(j.pos || '')}</td><td class="num">${j.age ?? ''}</td>${cel}</tr>`;
  };
  const corps = GR_SAL.map(([g, titre]) => {
    const l = J.filter(j => j.g === g);
    if (!l.length) return '';
    const tot = l.reduce((t, j) => t + (j.ch[0] || 0), 0);
    const cache = g === 'hors' && !etat_;
    return `<tbody class="sal-gr${cache ? ' replie' : ''}"><tr class="sal-titre"><th colspan="3" scope="rowgroup">${g === 'hors' ? `<button type="button" class="sal-hors" aria-expanded="${!cache}">${titre} · ${l.length}</button>` : `${titre} · ${l.length}`}</th>
      <th class="num" colspan="${n}">${g === 'hors' ? '' : M$(tot, 2)}</th></tr>${l.map(ligne).join('')}</tbody>`;
  }).join('');
  const rEsp = rang(e => e.espace, true), rMasse = rang(e => e.masse, true), rMorte = rang(e => e.morte, false), rEng = rang(e => e.engages[1], false);
  s.innerHTML = `
    <h3>Masse salariale</h3>
    <p class="sous">Saison ${saisonFr(T.saisons[0])} · plafond ${M$(pl)} · plancher ${M$(T.plancher)}${T.dg ? ' · DG : ' + esc(T.dg) : ''}</p>
    <div class="sal-jauge" role="img" aria-label="Masse salariale ${M$(T.masse)} sur un plafond de ${M$(pl)}">
      <div class="sal-barre">${parts.filter(p => p[2] > 0).map(p => `<i style="width:${w(p[2])}%;background:${p[3]}" title="${p[1]} : ${M$(p[2], 2)}"></i>`).join('')}
        <span class="sal-plancher" style="left:${w(T.plancher)}%" title="plancher ${M$(T.plancher)}"></span></div>
      <div class="sal-leg">${parts.filter(p => p[2] > 0).map(p => `<span><i style="background:${p[3]}"></i>${p[1]} <b>${M$(p[2])}</b></span>`).join('')}
        <span><i class="esp"></i>Espace <b>${M$(T.espace, 2)}</b></span></div>
    </div>
    <div class="tuiles" style="margin-top:14px">
      ${tuile('Masse salariale', M$(T.masse), null, `${ordinal(rMasse)} plus élevée de la LNH`)}
      ${tuile('Espace sous le plafond', M$(T.espace, 2), rEsp, T.espaceDate != null && T.espaceDate !== T.espace ? `à la date limite des échanges : ${M$(T.espaceDate, 2)}` : '')}
      ${tuile('Blessés à long terme (LTIR)', M$(T.ltir, 2), null, T.ltir ? 'dépassement permis du plafond' : 'aucun joueur')}
      ${tuile('Masse morte', M$(T.morte, 2), rMorte, 'rachats, salaires retenus, joueurs dans les mineures')}
      ${tuile('Contrats', `${T.contrats}<small> / 50</small>`, null, `${T.alignement} joueurs dans l'alignement`)}
      ${tuile('Engagés en ' + saisonFr(T.saisons[1]), M$(T.engages[1]), rEng, `${T.sousContrat[1]} joueurs sous contrat · plafond ${M$(T.plafonds[1])}`)}
    </div>
    <h3 style="margin-top:18px;font-size:18px">Les prochaines saisons</h3>
    <p class="sous" style="margin:0 0 10px">Contrats déjà signés, par rapport au plafond prévu de chaque saison.</p>
    <div class="sal-avenir">${eng.map(e => `<div class="sal-an">
      <div class="sal-col"><span class="sal-pl" style="bottom:${e.p / maxE * 100}%"></span><i style="height:${e.v / maxE * 100}%"></i></div>
      <b class="num">${M$(e.v)}</b><small>${saisonFr(e.s)}</small><small class="muet">${e.nb} joueurs · ${e.v <= e.p ? 'libre ' + M$(e.p - e.v) : 'dépasse de ' + M$(e.v - e.p)}</small></div>`).join('')}</div>
    <h3 style="margin-top:18px;font-size:18px">Les contrats</h3>
    <p class="sous" style="margin:0 0 10px">Impact sur la masse salariale, par saison. JAS : joueur autonome sans compensation ; JAC : avec compensation. CNM, CNE : clauses de non-mouvement et de non-échange.</p>
    ${infoCompensation(infoFiche)}
    <div class="defile"><table class="tab sal-tab">
      <thead><tr><th>Joueur</th><th>Pos.</th><th>Âge</th>${T.saisons.map(x => `<th>${saisonFr(x)}</th>`).join('')}</tr></thead>
      ${corps}
    </table></div>
    <p class="note" style="margin-top:10px">Source : <a href="${esc(T.source)}" target="_blank" rel="noopener">CapWages</a> (mise à jour le ${dateFr(T.maj)}) ; les plafonds des saisons à venir sont ceux prévus par la ligue.</p>`;
  const inf = s.querySelector('.ct-info'); if (inf) inf.ontoggle = () => { infoFiche = inf.open; };
  const b = s.querySelector('.sal-hors');
  if (b) b.onclick = () => { s.dataset.hors = s.dataset.hors === '1' ? '0' : '1'; b.closest('tbody').classList.toggle('replie'); b.setAttribute('aria-expanded', s.dataset.hors === '1'); };
}

// ---------- choix au repêchage (même fichier que la masse salariale) ----------
const RONDES = ['1re', '2e', '3e', '4e', '5e', '6e', '7e'];
const dateCap = d => { const m = /^([A-Za-z]{3})[a-z]*\.? (\d+) (\d{4})$/.exec(d || ''); const i = m && 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(m[1]) / 3; return m && i >= 0 ? `${+m[2]} ${MOIS[i]} ${m[3]}` : ''; };
function blocRepechage(T, abr) {
  const s = $('#repechage');
  if (!s) return;
  s.innerHTML = `<h3>Repêchage</h3>${grilleRepechage(T.choix || [], abr, true)}`;
  brancherRepechage(s);
}
// grille année × ronde des choix d'une équipe (fiche d'équipe et vue de la ligue)
function grilleRepechage(C, abr, texte) {
  if (!C.length) return '<p class="sous">Aucun choix connu.</p>';
  const ans = [...new Set(C.map(c => c.an))].sort();
  const nom = a => PAR[a]?.nomCourt || a;
  const pastille = c => {
    const tip = c.cede ? `Choix de ${RONDES[c.r - 1]} ronde ${c.an} cédé${c.a ? ' aux ' + nom(c.a) : ''}${c.date ? ' le ' + dateCap(c.date) : ''}`
      : c.de === abr ? `Son propre choix de ${RONDES[c.r - 1]} ronde ${c.an}` : `Choix de ${RONDES[c.r - 1]} ronde ${c.an} obtenu des ${nom(c.de)}${c.date ? ' le ' + dateCap(c.date) : ''}`;
    const cond = c.cond ? ` · condition : ${c.cond}` : '';
    return `<span class="rp ${c.cede ? 'rp-cede' : c.de === abr ? 'rp-sien' : 'rp-obtenu'}${c.cond ? ' rp-cond' : ''}" title="${esc(tip + cond)}" tabindex="0">
      ${logo(c.cede && c.a ? c.a : c.de, 'rp-logo')}${c.cede ? '<span class="rp-fl" aria-hidden="true">→</span>' : ''}${c.cond ? '<b class="rp-c" aria-hidden="true">*</b>' : ''}
      <span class="visually-hidden">${esc(tip)}</span></span>`;
  };
  const tient = an => C.filter(c => c.an === an && !c.cede).length;
  const premiere = an => C.filter(c => c.an === an && !c.cede && c.r === 1).length;
  return `
    ${texte ? `<p class="sous">Les choix de l'équipe, par année et par ronde : son propre choix (logo), ceux obtenus d'une autre équipe (cerclés), ceux cédés (pâles, avec le logo de l'équipe qui l'a maintenant) ; * : choix conditionnel. Toucher un choix pour le détail.</p>` : ''}
    <div class="defile"><table class="tab rp-tab">
      <thead><tr><th>Année</th>${RONDES.map(r => `<th>${r}<span class="lg"> ronde</span></th>`).join('')}<th>Tot<span class="lg">al</span></th></tr></thead>
      <tbody>${ans.map(an => `<tr><th scope="row">${an}</th>${RONDES.map((_, i) => `<td><div class="rp-case">${C.filter(c => c.an === an && c.r === i + 1).map(pastille).join('')}</div></td>`).join('')}
        <td class="num"><b>${tient(an)}</b>${premiere(an) !== 1 ? `<small class="muet"> · ${premiere(an) ? premiere(an) + ' en 1re' : 'aucun en 1re'}</small>` : ''}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="rp-detail muet petit" aria-live="polite">${texte ? '' : 'Toucher un choix pour le détail.'}</p>
    ${texte ? '<p class="note" style="margin-top:6px">Source : CapWages. Les conditions des choix conditionnels sont en anglais, comme dans la source.</p>' : ''}`;
}
function brancherRepechage(s) {
  const det = s.querySelector('.rp-detail');
  s.querySelectorAll('.rp').forEach(el => {
    const montrer = () => { s.querySelectorAll('.rp.actif').forEach(x => x.classList.remove('actif')); el.classList.add('actif'); det.textContent = el.title; };
    el.addEventListener('click', montrer); el.addEventListener('focus', montrer);
  });
}

// ---------- vue de la ligue : la masse salariale des 32 équipes ----------
// cinq sections (#salaires/<section>) ; les rangées d'équipe portent data-flip="sal-ABR" pour glisser d'une section ou d'un tri à l'autre
const PARTS_SAL = [['att', 'Attaquants', 'var(--pour)'], ['def', 'Défenseurs', '#8f7cf0'], ['gar', 'Gardiens', 'var(--but)'], ['bl', 'Blessés', '#5d7f95'],
  ['morte', 'Masse morte', 'var(--contre)'], ['autres', 'Report de bonis et autres', 'var(--muted)']];
const SOUS_SAL = [['masse', 'Masse'], ['espace', 'Espace'], ['avenir', 'Avenir'], ['repechage', 'Repêchage'], ['contrats', 'Contrats']];
const TRIS_SAL = [['masse', 'Masse'], ['att', 'Attaquants'], ['def', 'Défenseurs'], ['gar', 'Gardiens'], ['morte', 'Masse morte']];
const TRIS_RP = [['total', 'Total'], ['r1', '1re ronde'], ['an1', '']];
const rqOuverts = new Set();
let infoCon = true;
let sousSal = 'masse', triSal = 'masse', triAv = 1, triRp = 'total', listeCon = 'top';
const nomEq = a => PAR[a]?.nomCourt || PAR[a]?.nom || a;
const anCourt = s => s.replace(/^\d\d(\d\d)-(\d\d)$/, '$1-$2');
const nf1 = v => nf(v / 1e6, Math.abs(v) >= 1e7 ? 0 : 1);

async function vueSalaires(sous) {
  if (SOUS_SAL.some(([k]) => k === sous)) sousSal = sous;
  document.title = 'Masse salariale — Hockey';
  if (!SALL) {
    app.innerHTML = '<a class="retour" href="#">← Toutes les équipes</a><p class="charge">Chargement de la masse salariale…</p>';
    try { SALL = await json('hockey/donnees/salaires/ligue.json'); }
    catch (e) { app.innerHTML = '<a class="retour" href="#">← Toutes les équipes</a><p class="charge">La masse salariale n\'a pas pu être chargée.</p>'; return; }
  }
  if (!location.hash.startsWith('#salaires')) return;
  const EQS = Object.entries(SALL.equipes).filter(([a]) => PAR[a]).map(([a, v]) => {
    const p = v.parts || {}, connus = PARTS_SAL.slice(0, 5).reduce((t, [k]) => t + (p[k] || 0), 0);
    return { a, ...v, p: { ...p, autres: Math.max(0, v.masse - connus) } };
  });
  const saisons = SALL.saisons || [SALL.saison], plafonds = SALL.plafonds || [EQS[0].plafond];
  const pl = Math.max(...EQS.map(e => e.plafond)), moy = EQS.reduce((t, e) => t + e.masse, 0) / EQS.length;
  const max = (f) => EQS.reduce((m, e) => f(e) > f(m) ? e : m);
  const plusEsp = max(e => e.espace), plusMorte = max(e => e.morte);
  const ltirT = EQS.reduce((t, e) => t + (e.ltir || 0), 0), ltirN = EQS.filter(e => e.ltir > 0).length;
  const colles = EQS.filter(e => e.espace < 1e6).length;
  const fav = a => FAV.includes(a) ? ' sv-fav' : '';
  const avant = $('.sv') ? photoFlip() : null;

  app.innerHTML = `
    <a class="retour" href="#">← Toutes les équipes</a>
    <div class="entete"><div><h2>Masse salariale des 32 équipes</h2><p>Saison ${saisonFr(SALL.saison || '')} · données CapWages du ${dateFr(SALL.maj)}</p></div></div>
    <div class="tuiles sv-tuiles">
      <div class="tuile"><span>Plafond</span><b>${M$(pl)}</b><small>${saisons[1] ? `${saisonFr(saisons[1])} : ${M$(plafonds[1])}` : ''}</small></div>
      <div class="tuile"><span>Masse moyenne</span><b>${M$(moy)}</b><small>plancher ${M$(EQS[0].plancher)}</small></div>
      <div class="tuile"><span>Collées au plafond</span><b>${colles}</b><small>équipes à moins de 1 M$</small></div>
      <div class="tuile"><span>Plus d'espace</span><b>${M$(plusEsp.espace)}</b><small>${esc(nomEq(plusEsp.a))}</small></div>
      <div class="tuile"><span>Blessés (LTIR)</span><b>${M$(ltirT)}</b><small>${ltirN} équipes s'en servent</small></div>
      <div class="tuile"><span>Plus de masse morte</span><b>${M$(plusMorte.morte)}</b><small>${esc(nomEq(plusMorte.a))}</small></div>
    </div>
    <nav class="sv-nav" aria-label="Sections">${seg('sous', SOUS_SAL, sousSal)}</nav>
    <section class="carte sv sv-${sousSal}">${{ masse: corpsMasse, espace: corpsEspace, avenir: corpsAvenir, repechage: corpsRepechage, contrats: corpsContrats }[sousSal]()}</section>
    <p class="note">Toucher une équipe pour sa masse salariale détaillée et ses choix au repêchage. Source : <a href="https://capwages.com" target="_blank" rel="noopener">CapWages</a>.</p>`;

  // --- Masse : la composition de chaque masse, triable ---
  function corpsMasse() {
    const val = k => e => k === 'masse' ? e.masse : e.p[k] || 0;
    const l = [...EQS].sort((x, y) => val(triSal)(y) - val(triSal)(x));
    const haut = Math.max(pl, ...EQS.map(e => e.masse + (e.ltir || 0))) * 1.01, w = v => (v / haut * 100).toFixed(2);
    const detail = e => triSal === 'masse' ? `${e.espace >= 0 ? 'espace' : 'dépasse'} ${M$(Math.abs(e.espace), 2)}` : `${TRIS_SAL.find(t => t[0] === triSal)[1].toLowerCase()} ${M$(e.p[triSal] || 0, 1)}`;
    return `
      <div class="sv-outils">${seg('trisal', TRIS_SAL, triSal)}</div>
      <div class="sal-leg sv-leg">${PARTS_SAL.map(([k, t, c]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}<span><i class="sl-ltir-leg"></i>LTIR (au-delà du plafond)</span><span><i style="background:var(--text);width:3px"></i>Plafond</span></div>
      <div class="sl-liste" style="--pl:${w(pl)}%">${l.map((e, i) => `
        <a class="sl-eq${fav(e.a)}" href="#${e.a}/salaire" data-flip="sal-${e.a}">
          <span class="sl-rang num">${i + 1}</span>${logo(e.a, 'sl-logo')}<span class="sl-nom">${esc(nomEq(e.a))}</span>
          <span class="sl-barre">${PARTS_SAL.map(([k, t, c]) => e.p[k] > 0 ? `<i style="width:${w(e.p[k])}%;background:${c}" title="${t} : ${M$(e.p[k], 2)}"></i>` : '').join('')}
            ${e.ltir ? `<i class="sl-ltir" style="width:${w(e.ltir)}%" title="LTIR : ${M$(e.ltir, 2)}"></i>` : ''}</span>
          <span class="sl-v num"><b>${M$(triSal === 'masse' ? e.masse : e.p[triSal] || 0)}</b><small>${triSal === 'masse' ? detail(e) : `masse ${M$(e.masse)}`}</small></span></a>`).join('')}
      </div>`;
  }

  // --- Espace : ce qui reste sous le plafond ---
  function corpsEspace() {
    const l = [...EQS].sort((x, y) => y.espace - x.espace);
    const haut = Math.max(...l.map(e => e.espace), 1), w = v => Math.max(0, v / haut * 100).toFixed(2);
    const moyE = EQS.reduce((t, e) => t + e.espace, 0) / EQS.length;
    return `
      <p class="sous">L'espace sous le plafond de ${M$(pl)}, en comptant le report de bonis et l'allègement des blessés à long terme (LTIR). Le trait marque l'espace moyen (${M$(moyE, 2)}).</p>
      <div class="es-liste" style="--moy:${w(moyE)}%">${l.map((e, i) => `
        <a class="es-eq${fav(e.a)}${e.espace < 1e6 ? ' serre' : ''}" href="#${e.a}/salaire" data-flip="sal-${e.a}">
          <span class="sl-rang num">${i + 1}</span>${logo(e.a, 'sl-logo')}<span class="sl-nom">${esc(nomEq(e.a))}</span>
          <span class="es-barre"><i style="width:${w(e.espace)}%"></i></span>
          <span class="sl-v num"><b>${M$(e.espace, 2)}</b>${e.ltir ? `<small>LTIR ${M$(e.ltir, 1)}</small>` : ''}</span></a>`).join('')}
      </div>`;
  }

  // --- Avenir : l'espace projeté des six prochaines saisons ---
  function corpsAvenir() {
    const esp = (e, i) => i === 0 ? e.espace : plafonds[i] - (e.engages?.[i] ?? 0);
    const l = [...EQS].sort((x, y) => esp(y, triAv) - esp(x, triAv));
    // couleur relative à la saison : du moins d'espace (pâle) au plus d'espace (vert franc)
    const bornes = saisons.map((_, i) => { const v = EQS.map(e => esp(e, i)); return [Math.min(...v), Math.max(...v)]; });
    const coul = (v, i) => {
      if (v < 0) return 'background:color-mix(in srgb,var(--mauvais) 45%,transparent)';
      const [a, b] = bornes[i], r = b > a ? (v - Math.max(0, a)) / (b - Math.max(0, a)) : 0;
      return `background:color-mix(in srgb,var(--bon) ${Math.round(5 + Math.max(0, r) * 55)}%,transparent)`;
    };
    return `
      <p class="sous">Ce qui restera sous le plafond prévu de chaque saison avec les contrats déjà signés, en M$ (plus c'est vert, plus l'équipe a de marge cette saison-là). Les équipes devront encore remplir leur alignement. Toucher une saison pour trier.</p>
      <div class="av-defile"><table class="av-tab">
        <thead><tr><th class="av-eq">Équipe</th>${saisons.map((s, i) => `<th><button type="button" data-triav="${i}" aria-pressed="${triAv === i}">${anCourt(s)}</button></th>`).join('')}</tr>
          <tr class="av-pl"><th class="av-eq">Plafond</th>${plafonds.map(p => `<th class="num">${nf1(p)}</th>`).join('')}</tr></thead>
        <tbody>${l.map(e => `<tr class="${fav(e.a)}" data-flip="sal-${e.a}" data-lien="${e.a}/salaire">
          <th class="av-eq" scope="row"><a href="#${e.a}/salaire">${logo(e.a, 'sl-logo')}<span class="sl-nom">${esc(nomEq(e.a))}</span></a></th>
          ${saisons.map((s, i) => { const v = esp(e, i); return `<td class="num${i === triAv ? ' tri' : ''}" style="${coul(v, i)}" title="${esc(nomEq(e.a))} ${saisonFr(s)} : ${M$(v, 2)} d'espace">${nf1(v)}</td>`; }).join('')}</tr>`).join('')}</tbody>
      </table></div>`;
  }

  // --- Repêchage : les choix que chaque équipe détient ---
  function corpsRepechage() {
    const ans = Object.keys(EQS[0].choix || {}).sort();
    const tot = e => ans.reduce((t, a) => t + (e.choix?.[a] || []).reduce((u, n) => u + n, 0), 0);
    const r1 = e => ans.reduce((t, a) => t + (e.choix?.[a]?.[0] || 0), 0);
    const an1 = e => (e.choix?.[ans[0]] || []).reduce((u, n) => u + n, 0);
    const f = { total: e => tot(e) * 100 + r1(e), r1: e => r1(e) * 100 + tot(e), an1: e => an1(e) * 100 + (e.choix?.[ans[0]]?.[0] || 0) }[triRp];
    const l = [...EQS].sort((x, y) => f(y) - f(x));
    const tris = TRIS_RP.map(([k, t]) => [k, k === 'an1' ? `En ${ans[0]}` : t]);
    return `
      <div class="sv-outils">${seg('trirp', tris, triRp)}</div>
      <p class="sous">Les choix détenus de ${ans[0]} à ${ans[ans.length - 1]} : un carré par ronde, de la 1re à la 7e. Vide : choix cédé ; plein : un choix ; doré : deux choix ou plus dans la ronde. Toucher une équipe pour le détail de ses choix (d'où ils viennent, à qui ils sont allés).</p>
      <div class="rq-liste">
        <div class="rq-eq rq-tete" aria-hidden="true"><span></span><span class="sl-nom"></span>${ans.map(a => `<span class="rq-an">${a}</span>`).join('')}<span class="num">Total</span></div>
        ${l.map(e => { const ouv = rqOuverts.has(e.a); return `<div class="rq-bloc${ouv ? ' ouvert' : ''}" data-flip="sal-${e.a}">
          <button type="button" class="rq-eq${fav(e.a)}" data-rq="${e.a}" aria-expanded="${ouv}" aria-controls="rq-${e.a}">${logo(e.a, 'sl-logo')}<span class="sl-nom">${esc(nomEq(e.a))}</span>
          ${ans.map(a => `<span class="rq-an" title="${a} : ${(e.choix?.[a] || []).map((n, r) => `${RONDES[r]} : ${n}`).join(' · ')}">${(e.choix?.[a] || []).map(n => `<i class="rq n${Math.min(n, 2)}"></i>`).join('')}</span>`).join('')}
          <span class="num rq-tot"><b>${tot(e)}</b><small>${r1(e)} en 1re</small></span><span class="rq-fl" aria-hidden="true"></span></button>
          <div class="rq-det" id="rq-${e.a}"${ouv ? '' : ' hidden'}></div></div>`; }).join('')}
      </div>`;
  }

  // --- Contrats : les plus gros, et les joueurs autonomes de l'été qui vient ---
  function corpsContrats() {
    const L = SALL[listeCon] || [];
    const ete = +((SALL.saison || '').slice(0, 4)) + 1;
    if (!L.length) return '<p class="sous">Les contrats seront là au prochain passage des données.</p>';
    const textes = {
      top: 'Ce que chaque joueur compte sur la masse salariale cette saison (moyenne annuelle du contrat).',
      jas: `Les joueurs dont le contrat finit cette saison et qui seront joueurs autonomes sans compensation (JAS) le 1er juillet ${ete}, par ce qu'ils comptent sur la masse.`,
      jac: `Les joueurs dont le contrat finit cette saison et qui seront joueurs autonomes avec compensation (JAC) le 1er juillet ${ete}, par ce qu'ils comptent sur la masse. Leur équipe garde leurs droits si elle leur fait une offre qualificative.`,
    };
    const fin = j => listeCon === 'top' ? `jusqu'en ${saisonFr(j.fin)}` : /10\.2/.test(j.statut) ? 'pas d\'offre hostile' : /Arb/.test(j.statut) ? 'arbitrage possible' : /Group 6/.test(j.statut) ? 'groupe 6' : 'dernière saison';
    return `
      <div class="sv-outils">${seg('liste', [['top', 'Plus gros contrats'], ['jas', 'Sans compensation (JAS)'], ['jac', 'Avec compensation (JAC)']], listeCon)}</div>
      ${infoCompensation(infoCon)}
      <p class="sous">${textes[listeCon]}</p>
      <ol class="ct-liste">${L.map((j, i) => `<li><a class="ct${fav(j.eq)}" href="#${j.eq}/salaire">
        <span class="sl-rang num">${i + 1}</span>${logo(j.eq, 'sl-logo')}
        <span class="ct-nom"><b>${esc(j.nom)}</b><small>${POS_SAL[j.pos] || j.pos || ''} · ${j.age ?? '–'} ans · ${esc(nomEq(j.eq))}</small></span>
        <span class="sl-v num"><b>${M$(j.ch, 2)}</b><small>${fin(j)}</small></span></a></li>`).join('')}</ol>`;
  }

  // commandes
  app.querySelectorAll('[data-sous]').forEach(b => b.onclick = () => { location.hash = 'salaires/' + b.dataset.sous; });
  app.querySelectorAll('[data-trisal]').forEach(b => b.onclick = () => { triSal = b.dataset.trisal; vueSalaires(); });
  app.querySelectorAll('[data-triav]').forEach(b => b.onclick = () => { triAv = +b.dataset.triav; vueSalaires(); });
  app.querySelectorAll('[data-trirp]').forEach(b => b.onclick = () => { triRp = b.dataset.trirp; vueSalaires(); });
  app.querySelectorAll('[data-liste]').forEach(b => b.onclick = () => { listeCon = b.dataset.liste; vueSalaires(); });
  const info = $('.ct-info'); if (info) info.ontoggle = () => { infoCon = info.open; };
  // repêchage : déplier une équipe charge sa fiche et montre sa grille détaillée
  const remplirRq = async a => {
    const d = document.getElementById('rq-' + a);
    if (!d) return;
    if (!d.innerHTML) d.innerHTML = '<p class="charge petit">Chargement des choix…</p>';
    try {
      const T = await salEquipe(a);
      if (!d.isConnected) return;
      d.innerHTML = `<div class="rq-det-tete">${logo(a, 'sl-logo')}<b>${esc(PAR[a]?.nom || a)}</b><a href="#${a}/repechage">Fiche de l'équipe →</a></div>${grilleRepechage(T.choix || [], a, false)}`;
      brancherRepechage(d);
    } catch (e) { d.innerHTML = '<p class="sous">Le détail des choix n\'a pas pu être chargé.</p>'; }
  };
  app.querySelectorAll('[data-rq]').forEach(b => b.onclick = () => {
    const a = b.dataset.rq, d = document.getElementById('rq-' + a), ouv = !rqOuverts.has(a);
    ouv ? rqOuverts.add(a) : rqOuverts.delete(a);
    b.setAttribute('aria-expanded', ouv); b.parentElement.classList.toggle('ouvert', ouv); d.hidden = !ouv;
    if (ouv) remplirRq(a);
  });
  rqOuverts.forEach(remplirRq);
  app.querySelectorAll('[data-lien]').forEach(tr => tr.onclick = ev => { if (!ev.target.closest('a')) location.hash = tr.dataset.lien; });
  // sur téléphone, les rangées de boutons défilent : ramener le bouton choisi au milieu
  app.querySelectorAll('.sv-nav .seg, .sv-outils .seg').forEach(nav => {
    const actif = nav.querySelector('[aria-pressed="true"]');
    if (actif && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = actif.offsetLeft - (nav.clientWidth - actif.offsetWidth) / 2;
  });
  if (avant) jouerFlip(avant);
}

// ---------- matchs ----------
function blocMatchs() {
  const s = $('#matchs');
  const der = D.matchs.map((m, i) => [m, i]).slice(-12).reverse();
  const heure = iso => new Date(iso).toLocaleString('fr-CA', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Toronto' });
  s.innerHTML = `
    <h3>Matchs</h3>
    <p class="sous">Toucher un match pour voir ses tirs sur la glace.</p>
    <div class="matchs">${der.map(([m, i]) => `<button type="button" class="match" data-m="${i}">
      ${logo(m.adv)}<span><small>${dateFr(m.date)} · ${m.dom ? 'contre' : 'à'}</small>${esc(PAR[m.adv]?.nomCourt || m.adv)}</span>
      <span class="sc res-${m.res}">${m.res === 'V' ? 'V' : m.res === 'DP' ? 'DP' : 'D'} ${m.bp}-${m.bc}${m.fin !== 'REG' ? ` <small>${m.fin === 'OT' ? 'prol.' : 'TB'}</small>` : ''}</span></button>`).join('')}</div>
    ${D.prochains && D.prochains.length ? `<h3 style="margin-top:16px;font-size:18px">Prochains matchs</h3>
    <div class="matchs">${D.prochains.map(m => `<div class="match a-venir">${logo(m.adv)}<span><small>${heure(m.heure)} (heure de l'Est)</small>${m.dom ? 'contre' : 'à'} ${esc(PAR[m.adv]?.nomCourt || m.adv)}</span><span></span></div>`).join('')}</div>` : ''}`;
  s.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
    etat.match = b.dataset.m; $('#selMatch').value = etat.match; dessinerTirs();
    $('#glace').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

// ================= routes =================
async function route() {
  const h = decodeURIComponent(location.hash.slice(1)).split('/');
  if (h[0] === 'strategies') {
    // page des stratégies : module chargé seulement quand on y va
    EQ = null;
    const dejaLa = !!$('.strat');
    const { vueStrategies } = await import('./strategies.js?v=2');   // monter le numéro à chaque modification de strategies.js
    vueStrategies(app, h[1], glaceSVG);
    if (!dejaLa) window.scrollTo(0, 0);
    return;
  }
  if (h[0] === 'salaires') { EQ = null; const deja = !!$('.sv'); await vueSalaires(h[1]); if (!deja) window.scrollTo(0, 0); return; }
  if (h[0] && PAR[h[0]]) {
    if (!EQ || EQ.abr !== h[0] || !$('#glace')) await ficheEquipe(h[0]);
    if (h[1] && $('#' + h[1])) $('#' + h[1]).scrollIntoView({ block: 'start' });
  } else { EQ = null; listeEquipes(); window.scrollTo(0, 0); }
}

(async () => {
  try {
    [E] = await Promise.all([json('hockey/donnees/equipes.json'), chargerFavoris()]);
  } catch (e) {
    app.innerHTML = `<p class="charge">Les données de la LNH n'ont pas pu être chargées. Réessaie dans un moment.</p>`;
    return;
  }
  for (const e of E.equipes) PAR[e.abr] = e;
  window.addEventListener('hashchange', route);
  route();
})();
