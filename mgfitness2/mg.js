/* MGFitness — animations et petits comportements communs aux trois pages */
(() => {
  const doux = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fin = matchMedia('(pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const body = document.body;

  /* intro du logo : une fois par visite (sessionStorage) */
  const intro = $('.intro');
  if (intro) {
    let deja = false; try { deja = sessionStorage.getItem('mgfIntro') === '1'; sessionStorage.setItem('mgfIntro', '1'); } catch (e) {}
    if (deja || !doux) intro.classList.add('vu');
    else { body.classList.add('intro-on'); setTimeout(() => intro.classList.add('vu'), 2100); }
  }

  /* arrivée depuis une autre page du site : le voile violet se retire */
  const voile = document.createElement('div'); voile.className = 'voile-page'; body.appendChild(voile);
  try { if (doux && sessionStorage.getItem('mgfVoile') === '1') { body.classList.add('arrive'); setTimeout(() => body.classList.remove('arrive'), 800); } sessionStorage.removeItem('mgfVoile'); } catch (e) {}
  // départ vers une autre page du site : le voile monte, puis on change de page
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a || !doux || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || !/\.html$/.test(u.pathname) || (u.pathname === location.pathname)) return;
    e.preventDefault(); body.classList.remove('menu');
    try { sessionStorage.setItem('mgfVoile', '1'); } catch (er) {}
    voile.classList.add('part'); setTimeout(() => { location.href = a.href; }, 420);
  });
  addEventListener('pageshow', e => { if (e.persisted) voile.classList.remove('part'); });   // retour arrière

  /* navigation : fond au défilement, cachée en descendant, montrée en remontant ; menu téléphone */
  const nav = $('.nav'), progres = document.createElement('div'); progres.className = 'progres'; body.appendChild(progres);
  const haut = $('.haut');
  let avant = scrollY, prevu = false;
  const auDefil = () => {
    prevu = false;
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight, k = max > 0 ? y / max : 0;
    nav.classList.toggle('colle', y > 30);
    if (!body.classList.contains('menu')) nav.classList.toggle('cache', y > avant && y > 400);
    avant = y;
    progres.style.transform = `scaleX(${k})`;
    if (haut) { haut.classList.toggle('montre', y > 700); haut.style.setProperty('--reste', String(145 * (1 - k))); }
    parallaxe();
  };
  addEventListener('scroll', () => { if (!prevu) { prevu = true; requestAnimationFrame(auDefil); } }, { passive: true });
  if (haut) haut.addEventListener('click', () => scrollTo({ top: 0, behavior: doux ? 'smooth' : 'auto' }));
  const burger = $('.burger');
  if (burger) {
    burger.addEventListener('click', () => { const o = body.classList.toggle('menu'); body.classList.toggle('verrou', o); burger.setAttribute('aria-expanded', String(o)); nav.classList.remove('cache'); });
    $$('.nav-liens a').forEach(a => a.addEventListener('click', () => { body.classList.remove('menu', 'verrou'); burger.setAttribute('aria-expanded', 'false'); }));
    addEventListener('keydown', e => { if (e.key === 'Escape' && body.classList.contains('menu')) burger.click(); });
  }

  /* apparitions au défilement, avec décalage en cascade dans un même groupe */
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

  /* parallaxe : fond du héros, en-têtes et photos de l'installation */
  const heros = $('.heros-fond'), entete = $('.entete-fond'), photos = $$('.bloc-photo img');
  function parallaxe() {
    if (!doux) return;
    const y = scrollY;
    if (heros && y < innerHeight * 1.2) heros.style.translate = `0 ${y * 0.3}px`;
    if (entete && y < 800) entete.style.translate = `0 ${y * 0.35}px`;
    photos.forEach(img => { const r = img.parentNode.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      const extra = img.offsetHeight - r.height, k = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));   // 0 en entrant par le bas, 1 en sortant par le haut
      img.style.setProperty('--para', `${(-k * extra).toFixed(1)}px`); });
  }
  auDefil();

  if (doux && fin) {
    /* lueur qui suit la souris */
    const lueur = document.createElement('div'); lueur.className = 'lueur'; body.appendChild(lueur);
    let lx = innerWidth / 2, ly = innerHeight / 2, cx = lx, cy = ly, anime = false;
    const suivre = () => { cx += (lx - cx) * 0.12; cy += (ly - cy) * 0.12; lueur.style.transform = `translate(${cx - 260}px, ${cy - 260}px)`;
      if (Math.abs(lx - cx) + Math.abs(ly - cy) > 0.5) requestAnimationFrame(suivre); else anime = false; };
    addEventListener('pointermove', e => { lx = e.clientX; ly = e.clientY; body.classList.add('souris'); if (!anime) { anime = true; requestAnimationFrame(suivre); } }, { passive: true });
    document.addEventListener('pointerleave', () => body.classList.remove('souris'));

    /* boutons magnétiques */
    $$('.btn').forEach(b => {
      b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`; });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });

    /* cartes inclinées en 3D, reflet sous la souris */
    $$('.carte').forEach(c => {
      c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty('--ry', `${(x - 0.5) * 14}deg`); c.style.setProperty('--rx', `${(0.5 - y) * 12}deg`);
        c.style.setProperty('--mx', `${x * 100}%`); c.style.setProperty('--my', `${y * 100}%`); });
      c.addEventListener('pointerleave', () => { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
    });

    /* héros : le titre suit un peu la souris */
    const contenu = $('.heros-contenu');
    if (contenu) $('.heros').addEventListener('pointermove', e => { contenu.style.translate = `${(e.clientX / innerWidth - 0.5) * -14}px ${(e.clientY / innerHeight - 0.5) * -10}px`; });
  }

  /* horaires : ouvert ou fermé maintenant, et le jour de la semaine mis en évidence (heure de Montréal) */
  const maintenant = () => { const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montreal', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
    const p = k => f.find(x => x.type === k).value; return { j: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p('weekday')), m: +p('hour') * 60 + +p('minute') }; };
  const n = maintenant();
  $$('[data-jours]').forEach(el => { const [a, b] = el.dataset.jours.split('-').map(Number); if (a <= b ? n.j >= a && n.j <= b : n.j >= a || n.j <= b) el.classList.add('auj'); });
  const statut = $('.statut');
  if (statut) {
    // lun-ven 6 h - 22 h ; sam-dim 8 h - 20 h
    const [o, f] = n.j >= 1 && n.j <= 5 ? [360, 1320] : [480, 1200], ouvert = n.m >= o && n.m < f, h = x => `${Math.floor(x / 60)} h${x % 60 ? ' ' + String(x % 60).padStart(2, '0') : ''}`;
    statut.classList.toggle('ouvert', ouvert);
    const dem = (n.j + 1) % 7, oDem = dem >= 1 && dem <= 5 ? 360 : 480;   // le lendemain
    statut.lastChild.textContent = ouvert ? `Ouvert maintenant · ferme à ${h(f)}` : n.m < o ? `Fermé · ouvre à ${h(o)}` : `Fermé · ouvre demain à ${h(oDem)}`;
  }

  /* visionneuse de la galerie */
  const vis = $('.visionneuse');
  if (vis) {
    const img = $('img', vis), leg = $('p', vis); let retour = null;
    const fermer = () => { vis.classList.remove('ouverte'); vis.setAttribute('aria-hidden', 'true'); body.classList.remove('verrou'); if (retour) retour.focus(); };
    $$('.galerie button').forEach(b => b.addEventListener('click', () => { retour = b; img.src = b.dataset.src; img.alt = b.dataset.titre; leg.textContent = b.dataset.titre;
      vis.classList.add('ouverte'); vis.setAttribute('aria-hidden', 'false'); body.classList.add('verrou'); $('button', vis).focus(); }));
    vis.addEventListener('click', e => { if (e.target !== img) fermer(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && vis.classList.contains('ouverte')) fermer(); });
  }

  /* année du pied de page */
  $$('.annee').forEach(el => { el.textContent = new Date().getFullYear(); });
})();
