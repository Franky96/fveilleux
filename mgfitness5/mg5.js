/* MGFitness 5 — « Stories ».
   Le lecteur d'histoires (barres, minuterie, gestes, clavier, chapitres), la version classique,
   la séance du jour et son minuteur d'intervalles, le défi 30 jours, l'achalandage estimé, les horaires en direct. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const racine = document.documentElement;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tactile = matchMedia('(pointer: coarse)').matches;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const deux = n => String(n).padStart(2, '0');
  const stock = {
    lire(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage bloqué : tant pis */ } },
    effacer(k) { try { localStorage.removeItem(k); } catch (e) { /* idem */ } }
  };

  /* ═════════════ l'heure de Montréal ═════════════ */
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const JOURS_C = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const JEN = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  let fmtMtl = null;
  try { fmtMtl = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Montreal', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short' }); } catch (e) { fmtMtl = null; }
  const mtl = () => {
    const d = new Date();
    if (!fmtMtl) return { an: d.getFullYear(), mois: d.getMonth() + 1, jour: d.getDate(), h: d.getHours(), mi: d.getMinutes(), s: d.getSeconds(), j: d.getDay() };
    const p = {}; fmtMtl.formatToParts(d).forEach(x => { p[x.type] = x.value; });
    return { an: +p.year, mois: +p.month, jour: +p.day, h: (+p.hour) % 24, mi: +p.minute, s: +p.second, j: JEN[p.weekday] };
  };
  const HEURES = j => (j >= 1 && j <= 5) ? [6, 22] : [8, 20];
  const etatGym = t => {
    const [o, f] = HEURES(t.j), sec = t.h * 3600 + t.mi * 60 + t.s;
    if (sec >= o * 3600 && sec < f * 3600) return { ouvert: true, reste: f * 3600 - sec, ferme: f };
    if (sec < o * 3600) return { ouvert: false, dans: o * 3600 - sec, quand: "aujourd'hui", h: o };
    const o2 = HEURES((t.j + 1) % 7)[0];
    return { ouvert: false, dans: 86400 - sec + o2 * 3600, quand: 'demain', h: o2 };
  };
  const enMots = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${deux(m)}` : m ? `${m} min` : "moins d'une minute"; };
  const hms = s => `${deux(Math.floor(s / 3600))}:${deux(Math.floor(s % 3600 / 60))}:${deux(s % 60)}`;

  /* ═════════════ le lecteur d'histoires ═════════════ */
  const lecteur = $('.lecteur'), histoires = $$('.histoire'), N = histoires.length;
  if (!lecteur || !N) return;
  const annonce = $('[data-annonce]'), sommaire = $('#sommaire'), btnSommaire = $('[data-sommaire]'), btnLecture = $('[data-lecture]');
  const teteChap = $('[data-tete-chap]'), teteCompte = $('[data-tete-compte]'), ambiance = $('.ambiance');
  histoires.forEach((h, i) => { h.dataset.num = deux(i + 1); $$('.a', h).forEach((el, k) => el.style.setProperty('--n', k)); });
  const barresEl = $('[data-barres]');
  barresEl.innerHTML = histoires.map(() => '<span class="barre"><i></i></span>').join('');
  const barres = $$('.barre', barresEl);
  const titre = h => h.dataset.titre || h.id;
  $('[data-liste-chap]').innerHTML = histoires.map((h, i) => `<li><button type="button" data-aller="${i}"><span class="ln">${deux(i + 1)}</span><span class="lt">${esc(titre(h))}</span></button></li>`).join('');
  $('[data-sommaire-liste]').innerHTML = histoires.map((h, i) => `<li><button type="button" data-aller="${i}"><span class="sn">${deux(i + 1)}</span><span class="st">${esc(titre(h))}</span><span class="sr">${esc(h.dataset.resume || '')}</span></button></li>`).join('');
  const boutonsChap = $$('[data-liste-chap] button'), boutonsSom = $$('[data-sommaire-liste] button');
  const balai = document.createElement('div'); balai.className = 'balai'; balai.setAttribute('aria-hidden', 'true'); $('.histoires').appendChild(balai);

  const L = { i: 0, t: 0, prec: performance.now(), pauses: new Set(), vus: new Set(), anims: [], actif: racine.classList.contains('mode-histoires') };
  if (reduit) L.pauses.add('reduit');
  const enPause = () => L.pauses.size > 0;
  const dureeDe = i => Math.max(3, +histoires[i].dataset.duree || 8) * 1000;

  const majLecture = () => {
    const p = enPause() && !L.pauses.has('tenu');
    lecteur.classList.toggle('en-pause', p);
    btnLecture.setAttribute('aria-label', p ? (L.pauses.has('fin') ? 'Revoir depuis le début' : 'Reprendre la lecture') : 'Mettre en pause');
  };

  const transition = (ancien, nouveau, dir) => {
    if (!nouveau.animate) { ancien.classList.remove('joue'); return; }
    const D = reduit ? 280 : 640, E = 'cubic-bezier(.65,0,.35,1)';
    ancien.classList.add('sort');
    let a1, a2;
    if (reduit) {
      a1 = nouveau.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D, easing: 'ease' });
      a2 = ancien.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D, easing: 'ease', fill: 'forwards' });
    } else {
      const cache = dir > 0 ? 'polygon(125% 0%, 150% 0%, 150% 100%, 100% 100%)' : 'polygon(-50% 0%, 0% 0%, -25% 100%, -50% 100%)';
      const plein = dir > 0 ? 'polygon(0% 0%, 150% 0%, 150% 100%, -25% 100%)' : 'polygon(-50% 0%, 125% 0%, 100% 100%, -50% 100%)';
      a1 = nouveau.animate([{ clipPath: cache }, { clipPath: plein }], { duration: D, easing: E });
      a2 = ancien.animate([{ transform: 'none', filter: 'brightness(1)' }, { transform: `translateX(${dir > 0 ? -16 : 16}%) scale(.92)`, filter: 'brightness(.3)' }], { duration: D, easing: E, fill: 'forwards' });
      const a3 = balai.animate([{ left: dir > 0 ? '100%' : '-40%', opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 1, offset: .75 }, { left: dir > 0 ? '-40%' : '100%', opacity: 0 }], { duration: D, easing: E });
      L.anims.push(a3);
    }
    L.anims.push(a1, a2);
    a2.onfinish = () => { ancien.classList.remove('sort', 'joue'); a2.cancel(); };
  };

  const aller = (n, o = {}) => {
    n = Math.max(0, Math.min(N - 1, n));
    const prec = L.i, change = n !== prec;
    L.anims.forEach(a => a.cancel()); L.anims = [];
    histoires.forEach((h, k) => { h.classList.remove('sort'); if (k !== n) { h.classList.remove('active'); if (k !== prec) h.classList.remove('joue'); } });
    const nouveau = histoires[n];
    nouveau.classList.add('active');
    if (change) { if (L.actif && !o.instant) transition(histoires[prec], nouveau, n > prec ? 1 : -1); else histoires[prec].classList.remove('joue'); }
    L.i = n; L.t = 0;
    ['interaction', 'fin'].forEach(r => L.pauses.delete(r));
    if (change || o.force) entrer(nouveau);
    histoires.forEach((h, k) => { if (L.actif) { h.inert = k !== n; h.setAttribute('aria-hidden', String(k !== n)); } else { h.inert = false; h.removeAttribute('aria-hidden'); } });
    barres.forEach((b, k) => b.style.setProperty('--p', k < n ? 1 : 0));
    [boutonsChap, boutonsSom].forEach(liste => liste.forEach((b, k) => {
      if (k === n) b.setAttribute('aria-current', 'true'); else { b.removeAttribute('aria-current'); b.style.removeProperty('--p'); }
      b.classList.toggle('vu', L.vus.has(k) && k !== n);
    }));
    L.vus.add(n);
    teteChap.textContent = titre(nouveau);
    teteCompte.textContent = `${n + 1}/${N}`;
    lecteur.classList.toggle('derniere', n === N - 1);
    $$('[data-nav="prec"]').forEach(b => { b.disabled = n === 0; });
    $$('[data-nav="suiv"]').forEach(b => { b.disabled = n === N - 1; });
    if (ambiance) { ambiance.style.setProperty('--ax', (Math.cos(n * 1.3) * 9).toFixed(2)); ambiance.style.setProperty('--ay', (Math.sin(n * 1.7) * 7).toFixed(2)); }
    if (L.actif && change) {
      annonce.textContent = `${n + 1} sur ${N} : ${titre(nouveau)}`;
      try { history.replaceState(null, '', '#' + nouveau.id); } catch (e) { /* fichier local */ }
    }
    majLecture();
  };
  const suivante = () => { if (L.i < N - 1) aller(L.i + 1); else { L.t = dureeDe(L.i); L.pauses.add('fin'); majLecture(); } };
  const precedente = () => { if (L.i > 0) aller(L.i - 1); else { L.t = 0; entrer(histoires[0]); } };

  /* à l'entrée d'une histoire : on rejoue ses apparitions et ce qui lui est propre */
  const entrer = h => {
    h.classList.remove('joue'); void h.offsetWidth; h.classList.add('joue');
    h.scrollTop = 0;
    if (h.id === 'bienvenue') taper(); else finirFrappe();
    if (h.id === 'joindre') chargerCarte();
    if (h.id === 'achalandage') { A.j = mtl().j; A.sel = null; rendreAchal(); }
    if (h.id === 'formules' && car) car.scrollTo({ left: 0 });
    majDirect();
  };

  /* la minuterie des barres : rAF, en pause au besoin */
  const boucle = now => {
    const dt = Math.min(100, now - L.prec); L.prec = now;
    if (L.actif) {
      if (!enPause()) L.t += dt;
      const p = L.pauses.has('reduit') ? 1 : Math.min(1, L.t / dureeDe(L.i));
      barres[L.i].style.setProperty('--p', p.toFixed(4));
      const bc = boutonsChap[L.i]; if (bc) bc.style.setProperty('--p', p.toFixed(4));
      if (L.t >= dureeDe(L.i) && !enPause()) suivante();
    }
    requestAnimationFrame(boucle);
  };

  const basculerLecture = () => {
    if (enPause()) {
      if (L.pauses.has('fin')) aller(0);
      ['bouton', 'interaction', 'reduit', 'fin'].forEach(r => L.pauses.delete(r));
    } else L.pauses.add('bouton');
    majLecture();
  };
  btnLecture.addEventListener('click', basculerLecture);

  /* gestes : toucher à gauche / à droite, glisser, garder le doigt pour la pause */
  const INTER = 'a, button, input, select, textarea, label, iframe, output, [data-interactif], .carrousel, .achal-graphe, .sommaire';
  let g = null;
  lecteur.addEventListener('pointerdown', e => {
    if (!L.actif || (e.pointerType === 'mouse' && e.button !== 0) || g) return;
    // le chemin est figé au départ de l'événement : fiable même si l'outil redessine l'élément touché
    const chemin = e.composedPath ? e.composedPath() : [e.target];
    const inter = chemin.find(n => n.nodeType === 1 && n.matches(INTER));
    if (inter) { if (chemin.some(n => n.nodeType === 1 && n.classList.contains('histoire'))) { L.pauses.add('interaction'); majLecture(); } return; }
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), tenu: false };
    g.minut = setTimeout(() => { if (!g) return; g.tenu = true; L.pauses.add('tenu'); lecteur.classList.add('tenu'); majLecture(); }, 230);
  });
  addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id || g.tenu) return;
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 12) clearTimeout(g.minut);
  });
  const finGeste = e => {
    if (!g || e.pointerId !== g.id) return;
    clearTimeout(g.minut);
    const dx = e.clientX - g.x, dy = e.clientY - g.y, dt = performance.now() - g.t, tenu = g.tenu;
    g = null;
    L.pauses.delete('tenu'); lecteur.classList.remove('tenu'); majLecture();
    if (e.type === 'pointercancel') return;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { if (dx < 0) suivante(); else precedente(); return; }
    if (tenu || Math.hypot(dx, dy) > 12 || dt > 600) return;
    const r = lecteur.getBoundingClientRect();
    if (e.clientX - r.left < r.width * 0.3) precedente(); else suivante();
  };
  addEventListener('pointerup', finGeste);
  addEventListener('pointercancel', finGeste);
  lecteur.addEventListener('contextmenu', e => { if (L.actif && !e.target.closest('a, input, textarea')) e.preventDefault(); });
  // au clavier, entrer dans un outil d'une histoire met aussi la lecture en pause
  $('.histoires').addEventListener('focusin', e => {
    if (!L.actif) return;
    let fv = false; try { fv = e.target.matches(':focus-visible'); } catch (er) { fv = false; }
    if (fv && e.target.closest(INTER)) { L.pauses.add('interaction'); majLecture(); }
  });
  ['input', 'change'].forEach(t => $('.histoires').addEventListener(t, () => { if (L.actif) { L.pauses.add('interaction'); majLecture(); } }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) L.pauses.add('cache'); else L.pauses.delete('cache'); majLecture(); });

  /* sommaire des chapitres */
  const ouvrirSommaire = () => {
    sommaire.hidden = false; btnSommaire.setAttribute('aria-expanded', 'true'); L.pauses.add('sommaire'); majLecture();
    const b = boutonsSom[L.i] || boutonsSom[0]; if (b) b.focus({ preventScroll: true });
  };
  const fermerSommaire = (rendre = true) => {
    if (sommaire.hidden) return;
    sommaire.hidden = true; btnSommaire.setAttribute('aria-expanded', 'false'); L.pauses.delete('sommaire'); majLecture();
    if (rendre) btnSommaire.focus({ preventScroll: true });
  };
  btnSommaire.addEventListener('click', () => (sommaire.hidden ? ouvrirSommaire() : fermerSommaire()));
  $('[data-sommaire-fermer]').addEventListener('click', () => fermerSommaire());

  /* clics délégués : chapitres, flèches, changement de mode */
  document.addEventListener('click', e => {
    const ch = e.target.closest('[data-aller]');
    if (ch) {
      const n = +ch.dataset.aller;
      fermerSommaire(false);
      if (L.actif) aller(n); else histoires[n].scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    const nav = e.target.closest('[data-nav]');
    if (nav) { if (nav.dataset.nav === 'suiv') suivante(); else precedente(); return; }
    const m = e.target.closest('[data-mode]');
    if (m) { if (m.tagName !== 'A') e.preventDefault(); fermerSommaire(false); changerMode(m.dataset.mode); }
  });

  /* clavier */
  const piege = (e, boite) => {
    const f = $$('button, a[href], input, [tabindex]:not([tabindex="-1"])', boite).filter(x => !x.disabled && x.getClientRects().length);
    if (!f.length) return;
    const premier = f[0], dernier = f[f.length - 1];
    if (e.shiftKey && document.activeElement === premier) { e.preventDefault(); dernier.focus(); }
    else if (!e.shiftKey && document.activeElement === dernier) { e.preventDefault(); premier.focus(); }
    else if (!boite.contains(document.activeElement)) { e.preventDefault(); premier.focus(); }
  };
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (!minEl.hidden) { clavierMinuteur(e); return; }
    if (!L.actif) return;
    if (!sommaire.hidden) { if (e.key === 'Escape') fermerSommaire(); else if (e.key === 'Tab') piege(e, sommaire); return; }
    const c = e.target;
    if (c.closest && c.closest('input, textarea, select, .carrousel, .achal-graphe, [role="tablist"]')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); suivante(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); precedente(); }
    else if (e.key === ' ' && !(c.closest && c.closest('button, a'))) { e.preventDefault(); basculerLecture(); }
    else if (e.key === 'Home') { e.preventDefault(); aller(0); }
    else if (e.key === 'End') { e.preventDefault(); aller(N - 1); }
  });

  /* histoires ou version classique */
  const changerMode = m => {
    const h = m === 'histoires';
    try { localStorage.setItem('mgf5-mode', h ? 'histoires' : 'classique'); } catch (e) { /* rien */ }
    if (h === L.actif) return;
    L.actif = h;
    racine.classList.toggle('mode-histoires', h);
    if (h) { scrollTo(0, 0); aller(L.i, { instant: true, force: true }); }
    else {
      L.anims.forEach(a => a.cancel()); L.anims = [];
      histoires.forEach(x => { x.inert = false; x.removeAttribute('aria-hidden'); x.classList.remove('sort'); });
      finirFrappe(); chargerCarte();
      const cible = histoires[L.i];
      requestAnimationFrame(() => { if (L.i > 0) cible.scrollIntoView({ block: 'start' }); else scrollTo(0, 0); });
    }
  };
  addEventListener('hashchange', () => {
    const k = histoires.findIndex(h => '#' + h.id === location.hash);
    if (k >= 0 && L.actif && k !== L.i) aller(k);
  });

  /* ═════════════ 01 · le slogan qui se tape ═════════════ */
  const slogan = $('[data-tape]');
  const TXT = slogan ? [$('.l1', slogan).textContent, $('.l2', slogan).textContent] : [];
  if (slogan) {
    slogan.insertAdjacentHTML('afterbegin', `<span class="visuellement-cache">${esc(TXT.join(' '))}</span>`);
    const vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true');
    while (slogan.childNodes.length > 1) vis.appendChild(slogan.childNodes[1]);
    slogan.appendChild(vis);
  }
  let frappe = null;
  const finirFrappe = () => {
    if (!slogan) return;
    clearTimeout(frappe); clearInterval(frappe); frappe = null;
    $('.l1', slogan).textContent = TXT[0]; $('.l2', slogan).textContent = TXT[1];
  };
  const taper = () => {
    if (!slogan) return;
    finirFrappe();
    if (reduit || !L.actif) return;
    const l1 = $('.l1', slogan), l2 = $('.l2', slogan);
    const lettres = t => [...t].map(c => `<span class="c">${c === ' ' ? ' ' : esc(c)}</span>`).join('');
    l1.innerHTML = lettres(TXT[0]); l2.innerHTML = lettres(TXT[1]);
    const cs = $$('.c', slogan), curseur = document.createElement('span'); curseur.className = 'curseur';
    l1.prepend(curseur);
    let k = 0;
    frappe = setTimeout(() => {
      frappe = setInterval(() => {
        if (k >= cs.length) { clearInterval(frappe); frappe = setTimeout(() => { l2.textContent = TXT[1]; l2.appendChild(curseur); }, 120); return; }
        cs[k].classList.add('vu'); cs[k].after(curseur); k++;
      }, 52);
    }, 950);
  };

  /* ═════════════ 03 · carrousel des formules ═════════════ */
  const car = $('[data-carrousel]'), cartes = car ? $$('.formule', car) : [], points = $$('[data-points] button');
  if (car && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(en => {
      en.target.classList.toggle('vue', en.intersectionRatio > 0.6);
      if (en.intersectionRatio > 0.6) { const k = cartes.indexOf(en.target); points.forEach((p, j) => { if (j === k) p.setAttribute('aria-current', 'true'); else p.removeAttribute('aria-current'); }); }
    }), { root: car, threshold: [0, 0.6, 1] });
    cartes.forEach(c => io.observe(c));
  } else cartes.forEach(c => c.classList.add('vue'));
  points.forEach((p, k) => p.addEventListener('click', () => {
    L.pauses.add('interaction'); majLecture();
    car.scrollTo({ left: cartes[k].offsetLeft - cartes[0].offsetLeft, behavior: reduit ? 'auto' : 'smooth' });
  }));

  /* ═════════════ 09 · la carte, chargée seulement quand on la regarde ═════════════ */
  const chargerCarte = () => { const f = $('.carte-geo iframe'); if (f && !f.src && f.dataset.src) f.src = f.dataset.src; };

  /* ═════════════ 05 · la séance du jour ═════════════ */
  const EXOS = [
    { n: 'Kettlebell swings', c: 'force', r: '15 rép.' },
    { n: 'Burpees', c: 'cardio', r: '10 rép.' },
    { n: 'Rameur', c: 'cardio', r: '250 m' },
    { n: 'Wall balls', c: 'force', r: '15 rép.' },
    { n: 'Squats goblet', c: 'force', r: '12 rép.' },
    { n: 'Fentes alternées', c: 'force', r: '16 rép.' },
    { n: 'Pompes', c: 'force', r: '12 rép.' },
    { n: 'Sauts à la corde', c: 'cardio', r: '60 sauts' },
    { n: 'Planche', c: 'gainage', r: '40 s' },
    { n: 'Thrusters', c: 'force', r: '10 rép.' },
    { n: 'Mountain climbers', c: 'cardio', r: '30 rép.' },
    { n: 'Tirage haltère', c: 'force', r: '10 / bras' },
    { n: 'Montées sur banc', c: 'cardio', r: '16 rép.' },
    { n: 'Soulevé de terre roumain', c: 'force', r: '12 rép.' },
    { n: 'Planche latérale', c: 'gainage', r: '30 s / côté' },
    { n: 'Dead bugs', c: 'gainage', r: '16 rép.' }
  ];
  const CAT = { force: 'Force', cardio: 'Cardio', gainage: 'Gainage' };
  const FORMAT_JOUR = ['circuit', 'tabata', 'emom', 'amrap', 'circuit', 'tabata', 'amrap'];
  const alea = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const melanger = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const prendre = (liste, k) => {   // k exercices, dont au moins un cardio et un de force
    const choix = liste.slice(0, k);
    ['cardio', 'force'].forEach((c, z) => { if (!choix.some(e => e.c === c)) choix[k - 1 - z] = liste.find(e => e.c === c && !choix.includes(e)); });
    return choix;
  };
  const prep = ex => ({ type: 'prep', d: 10, ex });
  const seanceDuJour = t => {
    const r = alea(t.an * 10000 + t.mois * 100 + t.jour), f = FORMAT_JOUR[t.j], liste = melanger(EXOS, r), P = [];
    if (f === 'tabata') {
      const ex = prendre(liste, 3); P.push(prep(ex[0]));
      ex.forEach((e, b) => { for (let k = 0; k < 8; k++) { P.push({ type: 'effort', d: 20, ex: e, ronde: b * 8 + k + 1, total: 24 }); if (!(b === 2 && k === 7)) P.push({ type: 'repos', d: k === 7 ? 60 : 10, long: k === 7 }); } });
      return { f, nom: 'Tabata 20/10', titre: ['Tabata', '20/10'], sous: '3 blocs de 8 rondes', ex, lignes: ex.map((e, b) => ({ e, pre: `Bloc ${b + 1}`, rep: '8 × 20 s' })), P };
    }
    if (f === 'emom') {
      const ex = prendre(liste, 3); P.push(prep(ex[0]));
      for (let m = 0; m < 12; m++) P.push({ type: 'effort', d: 60, ex: ex[m % 3], ronde: m + 1, total: 12, emom: true });
      return { f, nom: 'EMOM 12 min', titre: ['EMOM', '12 min'], sous: 'Au top de chaque minute', ex, lignes: ex.map((e, k) => ({ e, pre: `Minutes ${[k + 1, k + 4, k + 7, k + 10].join(', ')}`, rep: e.r })), P };
    }
    if (f === 'amrap') {
      const ex = prendre(liste, 4); P.push(prep(ex[0]));
      P.push({ type: 'effort', d: 900, amrap: true, ex: null });
      return { f, nom: 'AMRAP 15 min', titre: ['AMRAP', '15 min'], sous: 'Le plus de tours possible', ex, lignes: ex.map(e => ({ e, pre: CAT[e.c], rep: e.r })), P };
    }
    const ex = prendre(liste, 5); P.push(prep(ex[0]));
    for (let tour = 0; tour < 3; tour++) ex.forEach((e, k) => { P.push({ type: 'effort', d: 40, ex: e, ronde: tour * 5 + k + 1, total: 15 }); if (!(tour === 2 && k === 4)) P.push({ type: 'repos', d: 20 }); });
    return { f, nom: 'Circuit 40/20', titre: ['Circuit', '40/20'], sous: '5 exercices × 3 tours', ex, lignes: ex.map(e => ({ e, pre: CAT[e.c], rep: '40 s' })), P };
  };
  const totalSec = P => P.reduce((s, p) => s + p.d, 0);
  const tJour = mtl(), SEANCE = seanceDuJour(tJour);
  (() => {
    const tt = $('[data-seance-titre]'), meta = $('[data-seance-meta]'), liste = $('[data-seance-liste]');
    const min = Math.round(totalSec(SEANCE.P) / 60);
    tt.innerHTML = `${esc(SEANCE.titre[0])} <span class="grad">${esc(SEANCE.titre[1])}</span>`;
    const date = `${JOURS[tJour.j][0].toUpperCase()}${JOURS[tJour.j].slice(1)} ${tJour.jour} ${MOIS[tJour.mois - 1].length > 5 ? MOIS[tJour.mois - 1].slice(0, MOIS[tJour.mois - 1].startsWith('juil') ? 4 : 3) + '.' : MOIS[tJour.mois - 1]}`;
    meta.innerHTML = `<span>${esc(date)}</span><span class="fmt">${esc(SEANCE.sous)}</span><span>≈ ${min} min</span>`;
    liste.innerHTML = SEANCE.lignes.map((l, k) => `<li class="cat-${l.e.c}"><span class="n">${k + 1}</span><span class="nom"><small>${esc(l.pre)}</small>${esc(l.e.n)}</span><span class="rep">${esc(l.rep)}</span></li>`).join('');
    const court = $('[data-seance-court]');
    if (court) court.innerHTML = `${esc(SEANCE.nom)}<small>${esc(SEANCE.ex.map(e => e.n).join(' · '))} · ≈ ${min} min</small>`;
  })();

  /* ═════════════ le minuteur d'intervalles ═════════════ */
  const minEl = $('#minuteur');
  const mq = s => $(`[data-min-${s}]`, minEl);
  const vue = { config: mq('config'), marche: mq('marche'), fin: mq('fin') };
  const anneau = mq('anneau'), C = 2 * Math.PI * 108;
  const M = { plan: null, k: 0, fin: 0, reste: 0, duree: 0, pause: false, son: true, vib: tactile && 'vibrate' in navigator, ctx: null, verrou: null, raf: 0, iv: 0, sec: -1, rondes: 0, etat: null, retour: null, avant: 0 };
  if (!M.vib) mq('vib').hidden = true;
  anneau.style.strokeDasharray = C.toFixed(2);

  const audio = () => {
    try {
      if (!M.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; M.ctx = new AC(); }
      if (M.ctx.state === 'suspended') M.ctx.resume().catch(() => {});
    } catch (e) { return null; }
    return M.ctx;
  };
  const bip = (f, d, vol = 0.22, decal = 0) => {
    if (!M.son) return;
    const c = audio(); if (!c) return;
    try {
      const o = c.createOscillator(), gn = c.createGain(), t = c.currentTime + decal;
      o.type = 'sine'; o.frequency.value = f;
      gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(vol, t + 0.012); gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(gn); gn.connect(c.destination); o.start(t); o.stop(t + d + 0.03);
    } catch (e) { /* audio indisponible */ }
  };
  const vibrer = motif => { if (M.vib) try { navigator.vibrate(motif); } catch (e) { /* rien */ } };
  const verrouiller = async () => {
    try { if ('wakeLock' in navigator && !M.verrou && !document.hidden) { M.verrou = await navigator.wakeLock.request('screen'); M.verrou.addEventListener('release', () => { M.verrou = null; }); } } catch (e) { M.verrou = null; }
  };
  const liberer = () => { try { if (M.verrou) M.verrou.release().catch(() => {}); } catch (e) { /* rien */ } M.verrou = null; };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !minEl.hidden && M.etat === 'marche') verrouiller(); });

  const montrer = v => { Object.entries(vue).forEach(([k, el]) => { el.hidden = k !== v; }); M.etat = v; };
  const fmtChiffres = s => s >= 60 ? `${Math.floor(s / 60)}:${deux(s % 60)}` : String(s);
  const exHtml = e => e ? `${esc(e.n)}<small>${esc(CAT[e.c])}</small>` : '';
  const prochainEffort = k => M.plan.P.slice(k + 1).find(p => p.type === 'effort');

  const entrerPhase = k => {
    const P = M.plan.P;
    if (k >= P.length) { terminer(); return; }
    M.k = k; const p = P[k];
    M.duree = p.d * 1000; M.fin = performance.now() + M.duree; M.reste = M.duree; M.sec = -1;
    M.avant = P.slice(0, k).reduce((s, x) => s + x.d, 0) * 1000;
    minEl.classList.remove('phase-prep', 'phase-effort', 'phase-repos', 'phase-fin'); minEl.classList.add('phase-' + p.type);
    mq('phase').textContent = p.type === 'prep' ? 'Prépare-toi' : p.type === 'repos' ? (p.long ? 'Repos long' : 'Repos') : p.emom ? `Minute ${p.ronde}` : p.amrap ? 'AMRAP' : 'Effort';
    const pe = p.type === 'effort' ? p : prochainEffort(k);
    if (p.amrap) mq('ex').innerHTML = 'Le plus de tours possible<small>Compte tes tours avec +1</small>';
    else if (p.type === 'repos') mq('ex').innerHTML = pe ? `Respire<small>Prochain : ${esc(pe.ex ? pe.ex.n : 'effort')}</small>` : 'Respire';
    else if (p.type === 'prep') mq('ex').innerHTML = p.ex ? `${esc(p.ex.n)}<small>Premier exercice</small>` : 'En place !';
    else mq('ex').innerHTML = p.emom ? `${esc(p.ex.r)} ${esc(p.ex.n)}<small>Puis repos jusqu'à la minute suivante</small>` : exHtml(p.ex);
    const rondeP = p.ronde ? p : P.slice(0, k).reverse().find(x => x.ronde);
    const totMin = Math.round(M.total / 60);
    mq('ronde').textContent = p.amrap ? `${M.plan.ex.length} exercices en boucle` : rondeP ? `Ronde ${rondeP.ronde} / ${rondeP.total}` : `${totMin ? '≈ ' + totMin + ' min' : M.total + ' s'} au total`;
    const suiv = P[k + 1];
    let txtSuiv = '';
    if (p.amrap) txtSuiv = M.plan.ex.map(e => `<b>${esc(e.r)}</b> ${esc(e.n)}`).join(' · ');
    else if (!suiv) txtSuiv = 'Dernière ligne droite !';
    else if (suiv.type === 'repos') txtSuiv = `Ensuite : <b>${suiv.d} s de repos</b>`;
    else if (suiv.amrap) txtSuiv = `Ensuite : <b>${Math.round(suiv.d / 60)} min d'AMRAP</b>`;
    else if (suiv.ex) txtSuiv = `Ensuite : <b>${esc(suiv.emom ? suiv.ex.r + ' ' + suiv.ex.n : suiv.ex.n)}</b>`;
    else if (suiv.type === 'effort') txtSuiv = 'Ensuite : <b>effort</b>';
    mq('suivant').innerHTML = txtSuiv;
    mq('plus1').hidden = !p.amrap;
    const dit = p.type === 'prep' ? `Prépare-toi, ${p.d} secondes.` : p.type === 'repos' ? `Repos, ${p.d} secondes.` : `${p.ex ? p.ex.n : 'Effort'}, ${p.d >= 60 ? Math.round(p.d / 60) + ' minute' + (p.d >= 120 ? 's' : '') : p.d + ' secondes'}.`;
    mq('annonce').textContent = dit;
    if (k > 0) {
      if (p.type === 'effort') { bip(1320, 0.42, 0.28); vibrer(300); }
      else { bip(660, 0.36, 0.22); vibrer([90, 70, 90]); }
    }
    tic();
  };
  const tic = () => {
    if (M.etat !== 'marche' || !M.plan) return;
    const now = performance.now(), rem = M.pause ? M.reste : Math.max(0, M.fin - now);
    if (!M.pause && rem <= 0) { entrerPhase(M.k + 1); return; }
    const sec = Math.ceil(rem / 1000), ch = mq('chiffres');
    if (sec !== M.sec) {
      const premier = M.sec === -1; M.sec = sec;
      ch.textContent = fmtChiffres(sec); ch.classList.toggle('long', sec >= 600); ch.classList.toggle('moyen', sec >= 60 && sec < 600);
      if (!premier && !M.pause && sec >= 1 && sec <= 3) { bip(880, 0.13); ch.classList.remove('urgent'); void ch.offsetWidth; ch.classList.add('urgent'); }
    }
    anneau.style.strokeDashoffset = (C * (1 - rem / M.duree)).toFixed(2);
    mq('total').style.setProperty('--p', Math.min(1, (M.avant + M.duree - rem) / (M.total * 1000)).toFixed(4));
  };
  const boucleMin = () => { tic(); M.raf = requestAnimationFrame(boucleMin); };
  const arreterBoucles = () => { cancelAnimationFrame(M.raf); clearInterval(M.iv); M.raf = 0; M.iv = 0; };
  const majPauseMin = () => {
    const b = mq('pause');
    b.dataset.etat = M.pause ? 'pause' : 'marche';
    b.setAttribute('aria-label', M.pause ? 'Reprendre' : 'Pause');
    minEl.classList.toggle('min-en-pause', M.pause);
  };
  const lancer = plan => {
    M.plan = plan; M.total = totalSec(plan.P); M.pause = false; M.rondes = 0;
    mq('rondes').textContent = '0';
    mq('format').textContent = plan.nom;
    montrer('marche'); majPauseMin();
    arreterBoucles();
    entrerPhase(0);
    M.raf = requestAnimationFrame(boucleMin); M.iv = setInterval(tic, 250);
    verrouiller();
    setTimeout(() => { const b = mq('pause'); if (!minEl.hidden) b.focus({ preventScroll: true }); }, 30);
  };
  const terminer = () => {
    arreterBoucles(); liberer();
    minEl.classList.remove('phase-prep', 'phase-effort', 'phase-repos'); minEl.classList.add('phase-fin');
    mq('total').style.setProperty('--p', '1');
    const min = Math.round(M.total / 60);
    mq('bilan').textContent = `${M.plan.nom} terminé : ${min ? min + ' min' : M.total + ' s'} au total${M.plan.P.some(p => p.amrap) ? `, ${M.rondes} tour${M.rondes > 1 ? 's' : ''} complété${M.rondes > 1 ? 's' : ''}` : ''}.`;
    montrer('fin');
    mq('annonce').textContent = 'Séance terminée. Bravo !';
    bip(990, 0.16); bip(1180, 0.16, 0.22, 0.18); bip(1480, 0.5, 0.26, 0.36); vibrer([120, 60, 120, 60, 300]);
    const r = minEl.getBoundingClientRect(); confettis(r.width / 2, r.height * 0.35, 110);
    setTimeout(() => { const b = mq('defi'); if (b && !minEl.hidden) b.focus({ preventScroll: true }); }, 50);
  };
  const ouvrirMinuteur = declencheur => {
    M.retour = declencheur || null;
    minEl.hidden = false; racine.classList.add('min-ouvert');
    L.pauses.add('minuteur'); majLecture();
  };
  const fermerMinuteur = () => {
    if (minEl.hidden) return;
    arreterBoucles(); liberer();
    minEl.hidden = true; racine.classList.remove('min-ouvert'); M.etat = null;
    L.pauses.delete('minuteur'); majLecture();
    if (M.retour && M.retour.isConnected) M.retour.focus({ preventScroll: true });
  };
  const basculerPauseMin = () => {
    if (M.etat !== 'marche') return;
    const now = performance.now();
    if (M.pause) { M.fin = now + M.reste; M.pause = false; verrouiller(); }
    else { M.reste = Math.max(0, M.fin - now); M.pause = true; }
    mq('annonce').textContent = M.pause ? 'En pause.' : 'On reprend.';
    majPauseMin(); tic();
  };
  const clavierMinuteur = e => {
    if (e.key === 'Escape') { e.preventDefault(); fermerMinuteur(); }
    else if (e.key === 'Tab') piege(e, minEl);
    else if (M.etat === 'marche' && e.key === ' ' && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); basculerPauseMin(); }
    else if (M.etat === 'marche' && e.key === 'ArrowRight') { e.preventDefault(); entrerPhase(M.k + 1); }
  };
  $$('[data-lancer]').forEach(b => b.addEventListener('click', () => { audio(); ouvrirMinuteur(b); lancer(SEANCE_PLAN); }));
  const SEANCE_PLAN = { nom: SEANCE.nom, ex: SEANCE.ex, P: SEANCE.P };
  mq('pause').addEventListener('click', basculerPauseMin);
  mq('passer').addEventListener('click', () => { if (M.etat === 'marche') entrerPhase(M.k + 1); });
  mq('quitter').addEventListener('click', fermerMinuteur);
  mq('fermer').addEventListener('click', fermerMinuteur);
  mq('refaire').addEventListener('click', () => { audio(); lancer(M.plan); });
  mq('plus1').addEventListener('click', () => { M.rondes++; mq('rondes').textContent = String(M.rondes); bip(1100, 0.08, 0.15); mq('annonce').textContent = `${M.rondes} tour${M.rondes > 1 ? 's' : ''}.`; });
  mq('son').addEventListener('click', e => { M.son = !M.son; e.currentTarget.setAttribute('aria-pressed', String(M.son)); e.currentTarget.setAttribute('aria-label', M.son ? 'Son activé' : 'Son coupé'); if (M.son) { audio(); bip(880, 0.08); } });
  mq('vib').addEventListener('click', e => { M.vib = !M.vib; e.currentTarget.setAttribute('aria-pressed', String(M.vib)); vibrer(60); });
  mq('defi').addEventListener('click', () => {
    const n = cocherProchain();
    fermerMinuteur();
    if (n && L.actif) aller(histoires.findIndex(h => h.id === 'defi'));
    else if (n) $('#defi').scrollIntoView({ behavior: reduit ? 'auto' : 'smooth' });
  });

  /* intervalle personnalisé */
  const perso = Object.assign({ effort: 40, repos: 20, rondes: 10 }, stock.lire('mgf5-perso', {}));
  const reglages = $$('[data-reglage]', minEl);
  const borne = (el, v) => Math.max(+el.dataset.min, Math.min(+el.dataset.max, Math.round(v)));
  const majConfig = () => {
    reglages.forEach(el => { const k = el.dataset.reglage; perso[k] = borne(el, +perso[k] || 0); $('output', el).textContent = k === 'rondes' ? String(perso[k]) : `${perso[k]} s`; });
    const tot = perso.rondes * perso.effort + (perso.rondes - 1) * perso.repos;
    $('[data-config-total]', minEl).textContent = `Durée totale : ${tot >= 60 ? Math.floor(tot / 60) + ' min' + (tot % 60 ? ' ' + deux(tot % 60) + ' s' : '') : tot + ' s'} (+ 5 s pour te placer)`;
    $$('[data-pre]', minEl).forEach(b => b.classList.toggle('actif', b.dataset.pre === `${perso.effort},${perso.repos},${perso.rondes}`));
  };
  reglages.forEach(el => {
    const k = el.dataset.reglage, pas = +el.dataset.pas;
    $('[data-pas-moins]', el).addEventListener('click', () => { perso[k] -= pas; majConfig(); });
    $('[data-pas-plus]', el).addEventListener('click', () => { perso[k] += pas; majConfig(); });
  });
  $$('[data-pre]', minEl).forEach(b => b.addEventListener('click', () => { const [e, r, n] = b.dataset.pre.split(',').map(Number); Object.assign(perso, { effort: e, repos: r, rondes: n }); majConfig(); }));
  const planPerso = () => {
    const P = [{ type: 'prep', d: 5, ex: null }];
    for (let k = 0; k < perso.rondes; k++) { P.push({ type: 'effort', d: perso.effort, ex: null, ronde: k + 1, total: perso.rondes }); if (perso.repos > 0 && k < perso.rondes - 1) P.push({ type: 'repos', d: perso.repos }); }
    return { nom: `Intervalle ${perso.effort}/${perso.repos} × ${perso.rondes}`, ex: [], P };
  };
  $$('[data-perso]').forEach(b => b.addEventListener('click', () => {
    ouvrirMinuteur(b); minEl.classList.remove('phase-prep', 'phase-effort', 'phase-repos', 'phase-fin');
    mq('format').textContent = 'Minuteur'; mq('ronde').textContent = 'Ton intervalle sur mesure';
    mq('total').style.setProperty('--p', '0');
    majConfig(); montrer('config');
    setTimeout(() => { const d = mq('demarrer'); if (d) d.focus({ preventScroll: true }); }, 30);
  }));
  mq('demarrer').addEventListener('click', () => { audio(); stock.ecrire('mgf5-perso', { effort: perso.effort, repos: perso.repos, rondes: perso.rondes }); lancer(planPerso()); });

  /* ═════════════ confettis (canevas), pour les bons coups ═════════════ */
  let cv = null, ctx2 = null, parts = [], rafC = 0;
  const COUL = ['#a23bff', '#6a1fd1', '#d79bff', '#f5f3fa', '#c27dff', '#ffffff'];
  const confettis = (x, y, n = 60) => {
    if (reduit) return;
    if (!cv) { cv = document.createElement('canvas'); cv.className = 'confettis'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); ctx2 = cv.getContext('2d'); }
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(innerWidth * dpr) || cv.height !== Math.round(innerHeight * dpr)) { cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); }
    ctx2.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1, v = 4 + Math.random() * 8;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.35, w: 4 + Math.random() * 5, h: 8 + Math.random() * 9, c: COUL[k % COUL.length], vie: 0, max: 60 + Math.random() * 40 });
    }
    if (!rafC) rafC = requestAnimationFrame(animerConfettis);
  };
  const PENTE = Math.tan(-8 * Math.PI / 180);
  const animerConfettis = () => {
    ctx2.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(p => p.vie < p.max);
    parts.forEach(p => {
      p.vie++; p.vx *= 0.985; p.vy = p.vy * 0.985 + 0.28; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx2.save(); ctx2.globalAlpha = Math.min(1, (p.max - p.vie) / 18);
      ctx2.translate(p.x, p.y); ctx2.rotate(p.r); ctx2.transform(1, 0, PENTE, 1, 0, 0);
      ctx2.fillStyle = p.c; ctx2.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.vie / 6 + p.r)) + 1);
      ctx2.restore();
    });
    if (parts.length) rafC = requestAnimationFrame(animerConfettis); else { rafC = 0; ctx2.clearRect(0, 0, innerWidth, innerHeight); }
  };

  /* ═════════════ 06 · le défi 30 jours ═════════════ */
  const DEFI = ['20 squats', 'Planche 30 s', 'Marche de 20 min', '15 pompes (sur les genoux, c\'est correct)', 'Étirements 10 min', '30 fentes alternées', 'Séance au gym',
    '2 L d\'eau dans la journée', '40 jumping jacks', 'Planche 45 s', '25 squats', 'Escaliers 5 min', '20 pompes', 'Séance au gym',
    'Mobilité des hanches 10 min', '50 sauts à la corde (ou sans corde)', '30 squats', 'Planche 60 s', 'Marche de 30 min', '25 pompes', 'Séance au gym',
    'Couché avant 23 h', '40 fentes alternées', 'Planche latérale 30 s par côté', '35 squats', 'Étirements 15 min', '30 pompes', 'Séance au gym',
    '100 sauts à la corde', 'Séance au gym, et célèbre ça !'];
  const grille = $('[data-defi-grille]'), detail = $('[data-defi-detail]');
  const CLE = 'mgf5-defi';
  let faits = new Set((Array.isArray(stock.lire(CLE, [])) ? stock.lire(CLE, []) : []).filter(n => Number.isInteger(n) && n >= 1 && n <= 30));
  const COCHE = '<span class="coche" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>';
  grille.innerHTML = DEFI.map((t, k) => `<button type="button" class="jd${/gym/.test(t) ? ' gym' : ''}" data-jour="${k + 1}" aria-pressed="false" aria-label="Jour ${k + 1} : ${esc(t)}"><span class="num">${k + 1}</span>${COCHE}</button>`).join('');
  const jours = $$('.jd', grille);
  const serie = () => { if (!faits.size) return 0; let m = Math.max(...faits), s = 0; while (faits.has(m)) { s++; m--; } return s; };
  const prochain = () => { for (let k = 1; k <= 30; k++) if (!faits.has(k)) return k; return 0; };
  const majDefi = () => {
    const p = prochain(), n = faits.size, s = serie();
    jours.forEach((b, k) => { const on = faits.has(k + 1); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('prochain', k + 1 === p); });
    $('[data-defi-faits]').textContent = String(n);
    $('[data-defi-texte]').textContent = `${n} / 30 jours`;
    const se = $('[data-defi-serie]');
    se.textContent = n === 30 ? 'Défi complété. Chapeau !' : s >= 2 ? `Série en cours : ${s} jours d'affilée` : n ? `Prochaine journée : jour ${p}` : 'Coche ta première journée';
    se.classList.toggle('feu', s >= 2 || n === 30);
    $('[data-defi-anneau]').style.strokeDashoffset = (119.38 * (1 - n / 30)).toFixed(2);
  };
  const sauverDefi = () => stock.ecrire(CLE, [...faits].sort((a, b) => a - b));
  const basculerJour = (n, source) => {
    const b = jours[n - 1], on = !faits.has(n);
    if (on) faits.add(n); else faits.delete(n);
    sauverDefi(); majDefi();
    b.classList.remove('pop'); void b.offsetWidth; if (on) b.classList.add('pop');
    if (on) {
      if (faits.size === 30) { detail.innerHTML = '<b>Défi complété !</b> 30 jours sur 30. Viens le célébrer au gym.'; }
      else detail.innerHTML = `<b>Jour ${n} coché !</b> ${esc(DEFI[n - 1])}. ${prochain() ? `Prochaine : jour ${prochain()}, ${esc(DEFI[prochain() - 1].toLowerCase())}.` : ''}`;
      const r = (source || b).getBoundingClientRect(); confettis(r.left + r.width / 2, r.top + r.height / 2, faits.size === 30 ? 140 : 46);
    } else detail.innerHTML = `Jour ${n} décoché. ${esc(DEFI[n - 1])}.`;
  };
  grille.addEventListener('click', e => { const b = e.target.closest('.jd'); if (b) basculerJour(+b.dataset.jour, b); });
  const cocherProchain = () => { const p = prochain(); if (p) basculerJour(p); return p; };
  const reset = $('[data-defi-reset]'); let resetT = 0;
  reset.addEventListener('click', () => {
    if (!reset.classList.contains('confirmer')) { reset.classList.add('confirmer'); reset.textContent = 'Effacer tout ? Touche encore'; clearTimeout(resetT); resetT = setTimeout(() => { reset.classList.remove('confirmer'); reset.textContent = 'Recommencer'; }, 3500); return; }
    clearTimeout(resetT); reset.classList.remove('confirmer'); reset.textContent = 'Recommencer';
    faits.clear(); stock.effacer(CLE); majDefi(); detail.textContent = 'Défi remis à zéro. Le jour 1 t\'attend : ' + DEFI[0] + '.';
  });
  majDefi();
  if (faits.size) { const p = prochain(); detail.innerHTML = p ? `Prochaine journée : <b>jour ${p}</b>, ${esc(DEFI[p - 1].toLowerCase())}.` : '<b>Défi complété !</b> 30 jours sur 30.'; }

  /* ═════════════ 07 · achalandage estimé (courbe d'exemple) ═════════════ */
  const SEM = { 6: 52, 7: 78, 8: 62, 9: 38, 10: 27, 11: 30, 12: 46, 13: 40, 14: 24, 15: 30, 16: 50, 17: 84, 18: 96, 19: 72, 20: 44, 21: 20 };
  const FDS = { 8: 28, 9: 52, 10: 80, 11: 88, 12: 66, 13: 46, 14: 38, 15: 44, 16: 40, 17: 30, 18: 20, 19: 12 };
  const courbe = j => {
    const [o, f] = HEURES(j), base = j >= 1 && j <= 5 ? SEM : FDS, out = [];
    for (let h = o; h < f; h++) {
      let v = base[h];
      if (j === 1 && h >= 17) v += 4;
      if (j === 3 && (h === 7 || h === 18)) v += 3;
      if (j === 5 && h >= 16) v -= h >= 18 ? 26 : 12;
      if (j === 6 && h >= 15) v += 4;
      if (j === 0) v -= h <= 9 ? 10 : h >= 13 ? 8 : 0;
      out.push({ h, v: Math.max(8, Math.min(100, v)) });
    }
    return out;
  };
  const niveau = v => v < 35 ? 'peu achalandé' : v < 65 ? 'moyennement achalandé' : 'très achalandé';
  const A = { j: mtl().j, sel: null, h: -1 };
  const achal = $('[data-achal]'), meilleurEl = $('[data-meilleur]');
  const ORDRE = [1, 2, 3, 4, 5, 6, 0];
  achal.innerHTML = `<div class="achal-jours" role="tablist" aria-label="Jour de la semaine">${ORDRE.map(j => `<button type="button" role="tab" data-j="${j}" aria-selected="false" aria-controls="achal-graphe" aria-label="${JOURS[j]}">${JOURS_C[j]}</button>`).join('')}</div>
<div class="achal-graphe" id="achal-graphe" role="tabpanel" tabindex="0"><div class="achal-barres"></div><div class="achal-axe" aria-hidden="true"></div></div>
<p class="achal-info" aria-live="polite"></p>`;
  const onglets = $$('[role="tab"]', achal), graphe = $('.achal-graphe', achal), zoneB = $('.achal-barres', achal), axe = $('.achal-axe', achal), info = $('.achal-info', achal);
  const rendreAchal = () => {
    const t = mtl(), d = courbe(A.j), auj = A.j === t.j, ouv = etatGym(t).ouvert, n = d.length;
    A.h = t.h;
    onglets.forEach(b => { const on = +b.dataset.j === A.j; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; b.classList.toggle('auj', +b.dataset.j === t.j); });
    graphe.setAttribute('aria-label', `Achalandage estimé par heure, ${JOURS[A.j]}. Flèches gauche et droite pour parcourir les heures.`);
    zoneB.innerHTML = d.map((x, k) => {
      const maint = auj && ouv && x.h === t.h, cl = ['b', auj && x.h < t.h ? 'passe' : '', maint ? 'maint' : '', A.sel === x.h ? 'sel' : ''].join(' ');
      const pos = k < 2 ? 'left:0;transform:none' : k > n - 3 ? 'left:auto;right:0;transform:none' : '';
      return `<span class="${cl}" style="--v:${(x.v / 100).toFixed(2)}" data-h="${x.h}"><i></i>${maint ? `<span class="marque" style="${pos}">Maintenant</span>` : ''}</span>`;
    }).join('');
    axe.innerHTML = d.map((x, k) => x.h % 3 === 0 ? `<span style="left:${((k + 0.5) / n * 100).toFixed(2)}%">${x.h} h</span>` : '').join('');
    const sel = d.find(x => x.h === A.sel);
    if (sel) info.innerHTML = `<b>${JOURS[A.j][0].toUpperCase() + JOURS[A.j].slice(1)}, ${sel.h} h</b> : habituellement ${niveau(sel.v)}.`;
    else if (auj && ouv) { const m = d.find(x => x.h === t.h); info.innerHTML = m ? `<b>Maintenant (${t.h} h)</b> : habituellement ${niveau(m.v)}.` : ''; }
    else info.textContent = auj ? 'Le gym est fermé en ce moment. Touche une barre pour voir une heure.' : 'Touche une barre pour voir une heure.';
    // le meilleur moment, pour aujourd'hui (ou demain si la journée est finie) ; jamais la dernière heure avant la fermeture
    const choisir = (j, apres) => { const c = courbe(j); return c.slice(0, -1).filter(x => x.h >= apres).reduce((m, x) => (!m || x.v < m.v ? x : m), null); };
    let b = choisir(t.j, t.mi < 30 ? t.h : t.h + 1), quand = "aujourd'hui";
    if (!b) { b = choisir((t.j + 1) % 7, 0); quand = 'demain'; }
    meilleurEl.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>Meilleur moment pour venir ${quand} : <b>vers ${b.h} h</b> (habituellement ${niveau(b.v)}).</span>`;
  };
  onglets.forEach(b => b.addEventListener('click', () => { A.j = +b.dataset.j; A.sel = null; rendreAchal(); }));
  $('[role="tablist"]', achal).addEventListener('keydown', e => {
    const k = ORDRE.indexOf(A.j);
    let n = null;
    if (e.key === 'ArrowRight') n = (k + 1) % 7; else if (e.key === 'ArrowLeft') n = (k + 6) % 7; else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = 6;
    if (n === null) return;
    e.preventDefault(); A.j = ORDRE[n]; A.sel = null; rendreAchal(); onglets[n].focus();
  });
  const choisirBarre = e => {
    const r = zoneB.getBoundingClientRect(), d = courbe(A.j), k = Math.max(0, Math.min(d.length - 1, Math.floor((e.clientX - r.left) / r.width * d.length)));
    if (A.sel !== d[k].h) { A.sel = d[k].h; rendreAchal(); }
  };
  let glisseG = false;
  graphe.addEventListener('pointerdown', e => { glisseG = true; choisirBarre(e); });
  graphe.addEventListener('pointermove', e => { if (glisseG || e.pointerType === 'mouse') choisirBarre(e); });
  addEventListener('pointerup', () => { glisseG = false; });
  graphe.addEventListener('keydown', e => {
    const d = courbe(A.j); let k = d.findIndex(x => x.h === A.sel);
    if (e.key === 'ArrowRight') k = k < 0 ? 0 : Math.min(d.length - 1, k + 1); else if (e.key === 'ArrowLeft') k = k < 0 ? d.length - 1 : Math.max(0, k - 1); else return;
    e.preventDefault(); A.sel = d[k].h; rendreAchal();
  });
  rendreAchal();

  /* ═════════════ en direct : ouvert maintenant, coachs, semaine ═════════════ */
  const COACHS = [{ jours: [1, 2, 3, 4, 5], de: 6, a: 20 }, { jours: [1, 2, 3, 4], de: 9, a: 19 }];
  const coachEtat = (c, t) => {
    const min = t.h * 60 + t.mi;
    if (c.jours.includes(t.j) && min >= c.de * 60 && min < c.a * 60) return { la: true, txt: `En salle maintenant, jusqu'à ${c.a} h` };
    for (let k = 0; k < 8; k++) {
      const j = (t.j + k) % 7;
      if (!c.jours.includes(j) || (k === 0 && min >= c.de * 60)) continue;
      return { la: false, txt: k === 0 ? `En salle aujourd'hui dès ${c.de} h` : k === 1 ? `De retour demain à ${c.de} h` : `De retour ${JOURS[j]} à ${c.de} h` };
    }
    return { la: false, txt: '' };
  };
  const majDirect = () => {
    const t = mtl(), e = etatGym(t), [o, f] = HEURES(t.j);
    $$('[data-statut-texte]').forEach(s => { s.textContent = e.ouvert ? 'Ouvert maintenant' : 'Fermé pour le moment'; });
    $$('.statut-grand, .cote-d .carte-cote:first-child').forEach(b => { b.classList.toggle('ouvert', e.ouvert); b.classList.toggle('ferme', !e.ouvert); });
    const lab = $('[data-compte-label]'), val = $('[data-compte-val]'), det = $('[data-statut-detail]');
    if (e.ouvert) { lab.textContent = `Ferme à ${e.ferme} h, dans`; val.textContent = hms(e.reste); if (det) det.textContent = `Ferme dans ${enMots(e.reste)} (à ${e.ferme} h). Aujourd'hui : ${o} h – ${f} h.`; }
    else { lab.textContent = `Ouvre ${e.quand} à ${e.h} h, dans`; val.textContent = hms(e.dans); if (det) det.textContent = `Ouvre ${e.quand} à ${e.h} h, dans ${enMots(e.dans)}.`; }
    $$('[data-semaine] li').forEach(li => {
      const auj = +li.dataset.j === t.j; li.classList.toggle('auj', auj);
      let m = $('.maintenant', li);
      if (auj) { if (!m) { m = document.createElement('b'); m.className = 'maintenant'; $('.piste', li).appendChild(m); } m.style.setProperty('--x', ((t.h + t.mi / 60) / 24 * 100).toFixed(2) + '%'); }
      else if (m) m.remove();
    });
    $$('[data-coach]').forEach(art => {
      const c = COACHS[+art.dataset.coach], ce = coachEtat(c, t), p = $('[data-coach-etat]', art);
      p.classList.toggle('la', ce.la); $('span', p).textContent = ce.txt;
      $$('.semaine-mini li', art).forEach(li => li.classList.toggle('auj', +li.dataset.j === t.j));
    });
    if (A.h !== t.h && histoires[L.i] && histoires[L.i].id === 'achalandage') rendreAchal();
  };
  setInterval(majDirect, 1000);
  $$('[data-annee]').forEach(s => { s.textContent = String(tJour.an); });

  /* ═════════════ départ ═════════════ */
  const depart = Math.max(0, histoires.findIndex(h => '#' + h.id === location.hash));
  L.i = depart;
  aller(depart, { instant: true, force: true });
  if (!L.actif) { chargerCarte(); if (depart > 0) requestAnimationFrame(() => histoires[depart].scrollIntoView({ block: 'start' })); }
  requestAnimationFrame(boucle);
})();
