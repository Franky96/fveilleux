/* MGFitness 3 — la page : étapes de la visite (tirées de plan.js), navigation, apparitions, horaires, questionnaire.
   La salle 3D elle-même est dans gym3d.js, chargé après ce fichier. */
(() => {
  'use strict';
  const P = window.MGF_PLAN;
  const doux = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fin = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const racine = document.documentElement, body = document.body;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const FLECHE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  /* ---------- la visite : une étape par zone du plan (gym3d.js y accroche ses vues de caméra) ---------- */
  const etapes = $('#visite .etapes');
  if (P && etapes) {
    const zs = P.zones.filter(z => z.visite), deux = i => String(i).padStart(2, '0');
    const niveau = z => { const n = (P.niveaux || []).find(v => v.id === z.niveau); return n ? n.nom : 'Visite'; };
    const groupes = id => { const g = new Map();
      P.machines.filter(m => m.zone === id && !m.decor).forEach(m => { const t = m.type === 'rack' && m.demi ? 'demi' : m.type; g.set(t, (g.get(t) || 0) + 1); });
      return [...g].map(([t, n]) => { const i = P.types[t] || { nom: t }; return { n, nom: n > 1 && i.pluriel ? i.pluriel : i.nom }; }); };
    etapes.innerHTML = zs.map((z, i) => `<article class="etape" data-zone="${esc(z.id)}" id="zone-${esc(z.id)}" aria-labelledby="titre-${esc(z.id)}">
  <div class="fiche-visite" data-anim="haut">
    <span class="fiche-num"><b>${deux(i + 1)}</b> / ${deux(zs.length)} · ${esc(niveau(z))}</span>
    <h3 id="titre-${esc(z.id)}">${esc(z.nom)}</h3>
    <p>${esc(z.texte)}</p>
    <ul class="fiche-equip">${groupes(z.id).map(g => `<li><b>${g.n}</b>${esc(g.nom)}</li>`).join('')}</ul>
    <button type="button" class="lien-3d" data-explorer="${esc(z.id)}">Explorer cette zone en 3D ${FLECHE}</button>
  </div>
</article>`).join('');
    const rail = $('.rail ol');
    if (rail) rail.innerHTML = zs.map(z => `<li><a href="#zone-${esc(z.id)}" data-zone="${esc(z.id)}"><span>${esc(z.nom)}</span></a></li>`).join('');
  }

  /* ---------- transitions vers la page d'inscription et retour ---------- */
  const voile = document.createElement('div'); voile.className = 'voile-page'; body.appendChild(voile);
  try { if (doux && sessionStorage.getItem('mgfVoile') === '1') { body.classList.add('arrive'); setTimeout(() => body.classList.remove('arrive'), 800); } sessionStorage.removeItem('mgfVoile'); } catch (e) {}
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a || !doux || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || !/\.html$/.test(u.pathname) || u.pathname === location.pathname) return;
    e.preventDefault(); body.classList.remove('menu', 'verrou');
    try { sessionStorage.setItem('mgfVoile', '1'); } catch (er) {}
    voile.classList.add('part'); setTimeout(() => { location.href = a.href; }, 420);
  });
  addEventListener('pageshow', e => { if (e.persisted) voile.classList.remove('part'); });

  /* ---------- navigation : fond au défilement, cachée en descendant ; menu téléphone ; section courante ---------- */
  const nav = $('.nav'), progres = document.createElement('div'); progres.className = 'progres'; body.appendChild(progres);
  const haut = $('.haut'), parcours = $('.etapes-parcours'), etapesParcours = parcours ? $$('li', parcours) : [];
  let avant = scrollY, prevu = false;
  const auDefil = () => {
    prevu = false;
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight, k = max > 0 ? y / max : 0;
    if (nav) { nav.classList.toggle('colle', y > 30); if (!body.classList.contains('menu')) nav.classList.toggle('cache', y > avant && y > 400); }
    avant = y;
    progres.style.transform = `scaleX(${k})`;
    if (haut) { haut.classList.toggle('montre', y > 900); haut.style.setProperty('--reste', String(145 * (1 - k))); }
    if (parcours) {   // la ligne du parcours se remplit au défilement
      const r = parcours.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight * 0.62 - r.top) / r.height));
      parcours.style.setProperty('--p', p.toFixed(3));
      etapesParcours.forEach((li, i) => li.classList.toggle('atteinte', p >= (etapesParcours.length > 1 ? i / (etapesParcours.length - 1) : 0) * 0.92 + 0.02));
    }
  };
  addEventListener('scroll', () => { if (!prevu) { prevu = true; requestAnimationFrame(auDefil); } }, { passive: true });
  addEventListener('resize', () => { if (!prevu) { prevu = true; requestAnimationFrame(auDefil); } });
  if (haut) haut.addEventListener('click', () => scrollTo({ top: 0, behavior: doux ? 'smooth' : 'auto' }));
  const burger = $('.burger');
  if (burger) {
    burger.addEventListener('click', () => { const o = body.classList.toggle('menu'); body.classList.toggle('verrou', o); burger.setAttribute('aria-expanded', String(o)); nav.classList.remove('cache'); });
    $$('.nav-liens a').forEach(a => a.addEventListener('click', () => { body.classList.remove('menu', 'verrou'); burger.setAttribute('aria-expanded', 'false'); }));
    addEventListener('keydown', e => { if (e.key === 'Escape' && body.classList.contains('menu')) burger.click(); });
  }
  const liensNav = $$('.nav-liens a[href^="#"]');
  const espion = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    liensNav.forEach(a => { const on = a.getAttribute('href') === '#' + e.target.id; a.classList.toggle('actif', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }), { rootMargin: '-50% 0px -50% 0px' });
  liensNav.forEach(a => { const s = $(a.getAttribute('href')); if (s) espion.observe(s); });
  const heros = $('#heros'); if (heros) espion.observe(heros);

  /* rail des zones de la visite (grand écran) */
  const rail = $('.rail');
  if (rail) {
    const liens = $$('a', rail), visite = $('#visite');
    new IntersectionObserver(es => es.forEach(e => rail.classList.toggle('vis', e.isIntersecting)), { rootMargin: '-40% 0px -40% 0px' }).observe(visite);
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) liens.forEach(a => a.setAttribute('aria-current', String(a.dataset.zone === e.target.dataset.zone))); }), { rootMargin: '-50% 0px -50% 0px' });
    $$('.etape[data-zone]').forEach(el => io.observe(el));
    const finVisite = $('.etape-fin');   // à la fin de la visite, plus de zone courante
    if (finVisite) new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) liens.forEach(a => a.setAttribute('aria-current', 'false')); }), { rootMargin: '-50% 0px -50% 0px' }).observe(finVisite);
  }

  /* ---------- apparitions au défilement, avec décalage en cascade dans un même groupe ---------- */
  $$('[data-cascade]').forEach(g => [...g.children].forEach((c, i) => { if (!c.hasAttribute('data-anim')) c.setAttribute('data-anim', g.dataset.cascade || 'haut'); c.style.setProperty('--delai', (i * 0.1).toFixed(2) + 's'); }));
  const vus = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vu'); vus.unobserve(e.target); } }), { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  $$('[data-anim], .icone').forEach(el => vus.observe(el));

  /* compteurs : de 0 à la valeur, quand ils arrivent à l'écran */
  const compter = el => {
    const cible = parseFloat(el.dataset.compte), suffixe = el.dataset.suffixe || '', t0 = performance.now(), duree = 1600;
    if (!doux) { el.textContent = cible + suffixe; return; }
    const pas = t => { const k = Math.min(1, (t - t0) / duree), e = 1 - Math.pow(1 - k, 4); el.textContent = Math.round(cible * e) + suffixe; if (k < 1) requestAnimationFrame(pas); };
    requestAnimationFrame(pas);
  };
  const compteurs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { compter(e.target); compteurs.unobserve(e.target); } }), { threshold: 0.6 });
  $$('[data-compte]').forEach(el => { el.textContent = '0' + (el.dataset.suffixe || ''); compteurs.observe(el); });

  if (doux && fin) {
    /* boutons magnétiques (pas ceux du mode Explorer) */
    $$('.btn').forEach(b => {
      b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`; });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
    /* cartes des coachs inclinées en 3D, reflet sous la souris */
    $$('.carte').forEach(c => {
      c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty('--ry', `${(x - 0.5) * 10}deg`); c.style.setProperty('--rx', `${(0.5 - y) * 8}deg`);
        c.style.setProperty('--mx', `${x * 100}%`); c.style.setProperty('--my', `${y * 100}%`); });
      c.addEventListener('pointerleave', () => { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
    });
  }

  /* ---------- horaires, à l'heure de Montréal : ouvert ou fermé, compte à rebours, aujourd'hui dans la semaine ---------- */
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const heures = j => j >= 1 && j <= 5 ? [360, 1320] : [480, 1200];   // lun-ven 6 h - 22 h ; sam-dim 8 h - 20 h
  const maintenant = () => { const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montreal', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
    const p = k => f.find(x => x.type === k).value; return { j: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p('weekday')), m: (+p('hour') % 24) * 60 + +p('minute') }; };
  const hm = x => `${Math.floor(x / 60)} h${x % 60 ? ' ' + String(x % 60).padStart(2, '0') : ''}`;
  const duree = x => { const h = Math.floor(x / 60), m = x % 60; return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`; };
  const marque = document.createElement('i'); marque.className = 'maintenant'; marque.setAttribute('aria-hidden', 'true');
  const majHoraires = () => {
    const n = maintenant(), [o, f] = heures(n.j), ouvert = n.m >= o && n.m < f;
    let texte, rebours;
    if (ouvert) { texte = `Ouvert maintenant · ferme à ${hm(f)}`; rebours = `Ferme dans ${duree(f - n.m)}`; }
    else if (n.m < o) { texte = `Fermé · ouvre à ${hm(o)}`; rebours = `Ouvre dans ${duree(o - n.m)}`; }
    else { const od = heures((n.j + 1) % 7)[0]; texte = `Fermé · ouvre demain à ${hm(od)}`; rebours = `Ouvre dans ${duree(1440 - n.m + od)}`; }
    $$('.statut').forEach(s => { s.classList.toggle('ouvert', ouvert); const t = $('.statut-texte', s); if (t) t.textContent = texte; });
    $$('.compte-rebours').forEach(el => { el.textContent = rebours; });
    $$('.jour').forEach(el => el.classList.toggle('auj', +el.dataset.j === n.j));
    const piste = $(`.jour[data-j="${n.j}"] .jour-piste`);
    if (piste) { marque.style.setProperty('--t', (n.m / 14.4).toFixed(2) + '%'); if (marque.parentNode !== piste) piste.appendChild(marque); }
    return n;
  };
  const n0 = majHoraires(); setInterval(majHoraires, 30000);
  $$('.semaine').forEach(s => vus.observe(s));

  /* disponibilités des coachs : le jour même par défaut, un autre jour au toucher */
  $$('.jours-coach').forEach(groupe => {
    const detail = groupe.parentNode.querySelector('.jours-detail'), boutons = $$('button', groupe);
    const montrer = b => { boutons.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      const j = +b.dataset.j, nom = j === maintenant().j ? "Aujourd'hui" : JOURS[j][0].toUpperCase() + JOURS[j].slice(1);
      detail.textContent = `${nom} : ${b.dataset.h}`; };
    boutons.forEach(b => { const j = +b.dataset.j; b.setAttribute('aria-label', `${JOURS[j]} : ${b.dataset.h}`); if (j === n0.j) b.classList.add('auj'); });
    const auj = boutons.find(b => +b.dataset.j === n0.j); if (auj && detail) montrer(auj);
    groupe.addEventListener('click', e => { const b = e.target.closest('button'); if (b && detail) montrer(b); });
  });

  /* ---------- questionnaire « Trouve ta formule » ---------- */
  const quiz = $('#quiz');
  if (quiz) {
    const FORMULES = {
      groupe: { nom: 'Semi-privé', texte: "Jusqu'à six personnes avec un coach qui corrige chacun : l'énergie du groupe, l'attention du privé." },
      seul: { nom: 'Privé', texte: 'Toi et ton coach, toute la séance, avec un plan bâti pour toi et ajusté à chaque semaine.' },
      autonome: { nom: 'Programme personnalisé', texte: "Ton coach bâtit ton programme et le met à jour ; tu t'entraînes quand tu veux, 7 jours sur 7." },
    };
    const BUTS = {
      force: { coach: '<b>Prénom1 Nom1</b>, spécialiste de la musculation et du powerlifting.', zone: 'force', zoneNom: 'la zone Force' },
      cardio: { coach: '<b>Prénom2 Nom2</b>, spécialiste du cardio, du HIIT et des boot camps.', zone: 'cardio', zoneNom: 'la zone Cardio' },
      retour: { coach: "L'un ou l'autre des coachs : on en parle à ton évaluation.", zone: 'fonctionnel', zoneNom: 'la zone fonctionnelle' },
    };
    const choix = {}, sortie = $('.quiz-resultat', quiz);
    const afficher = () => {
      $$('.formule-carte').forEach(c => c.classList.toggle('choisie', !!(choix.but && choix.style) && c.dataset.formule === choix.style));
      quiz.classList.toggle('q1', !!choix.but && !choix.style);
      if (!(choix.but && choix.style)) { sortie.classList.remove('montre'); return; }
      const f = FORMULES[choix.style], b = BUTS[choix.but];
      sortie.innerHTML = `<div><div class="resultat">
  <span class="surtitre">Ta formule</span>
  <h4 class="grad">${esc(f.nom)}</h4>
  <p>${esc(f.texte)}</p>
  <p class="quiz-coach">Coach suggéré : ${b.coach}</p>
  <div class="quiz-actions"><a class="btn" href="inscription.html">Je m'inscris</a><button type="button" class="btn btn-ligne" data-explorer="${b.zone}">Voir ${esc(b.zoneNom)} en 3D</button></div>
  <button type="button" class="quiz-refaire">Recommencer</button>
</div></div>`;
      requestAnimationFrame(() => sortie.classList.add('montre'));
    };
    quiz.addEventListener('click', e => {
      if (e.target.closest('.quiz-refaire')) { delete choix.but; delete choix.style; $$('.quiz-choix button', quiz).forEach(x => x.setAttribute('aria-pressed', 'false')); afficher(); $('.quiz-choix button', quiz).focus(); return; }
      const b = e.target.closest('.quiz-choix button'); if (!b) return;
      choix[b.closest('[data-q]').dataset.q] = b.dataset.v;
      $$('button', b.parentNode).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      afficher();
    });
  }

  /* ---------- sans la salle 3D (script bloqué, erreur) : la photo de la salle à la place ---------- */
  addEventListener('load', () => { if (!window.MGF3D && !racine.classList.contains('sans3d')) racine.classList.add('sans3d'); });

  auDefil();
  $$('.annee').forEach(el => { el.textContent = new Date().getFullYear(); });
})();
