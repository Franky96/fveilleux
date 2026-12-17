/* MGFitness 4 — « L'atelier » : carte du corps, calculateur de barre, 1RM, horaire des cours (exemple), comparateur de formules */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduit = window.matchMedia("(prefers-reduced-motion: reduce)");
  var SVGNS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, html) { var e = document.createElement(tag); if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function fmt(n) { var r = Math.round(n * 100) / 100; return String(r).replace(".", ","); }

  /* ══════════ heure de Montréal ══════════ */
  var JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  var JOURS_COURT = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
  var fmtMtl = new Intl.DateTimeFormat("en-US", { timeZone: "America/Montreal", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  function maintenant() {
    var p = {}; fmtMtl.formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    var j = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
    var h = parseInt(p.hour, 10) % 24, m = parseInt(p.minute, 10);
    return { j: j, h: h, m: m, min: h * 60 + m };
  }
  function heuresDu(j) { return (j === 0 || j === 6) ? [480, 1200] : [360, 1320]; }
  function hTexte(min) { var h = Math.floor(min / 60), m = min % 60; return h + " h" + (m ? " " + (m < 10 ? "0" : "") + m : ""); }
  function duree(min) { var h = Math.floor(min / 60), m = min % 60; return (h ? h + " h " : "") + (h && m < 10 ? "0" : "") + m + " min"; }
  function etatGym() {
    var t = maintenant(), hj = heuresDu(t.j);
    if (t.min >= hj[0] && t.min < hj[1]) return { ouvert: true, t: t, texte: "Ouvert maintenant · ferme à " + hTexte(hj[1]), reste: hj[1] - t.min };
    var j = t.j, attente;
    if (t.min < hj[0]) { attente = hj[0] - t.min; return { ouvert: false, t: t, texte: "Fermé · ouvre à " + hTexte(hj[0]), reste: attente }; }
    var demain = (j + 1) % 7, hd = heuresDu(demain);
    attente = 1440 - t.min + hd[0];
    return { ouvert: false, t: t, texte: "Fermé · ouvre demain à " + hTexte(hd[0]), reste: attente };
  }

  function majStatut() {
    var e = etatGym();
    $$("[data-statut]").forEach(function (s) {
      s.classList.toggle("ouvert", e.ouvert); s.classList.toggle("ferme", !e.ouvert);
      $(".statut-texte", s).textContent = e.texte;
    });
    var r = $(".heures-rebours");
    if (r) r.innerHTML = (e.ouvert ? "Ferme dans " : "Ouvre dans ") + "<b>" + duree(e.reste) + "</b>";
    $$(".heures-liste [data-jours]").forEach(function (d) { d.classList.toggle("auj", d.getAttribute("data-jours").split(",").indexOf(String(e.t.j)) >= 0); });
    majCadran(e);
    majMaintenant();
  }

  /* ══════════ navigation ══════════ */
  var nav = $(".nav"), burger = $(".burger");
  function fermerMenu() { document.body.classList.remove("menu", "verrou"); burger.setAttribute("aria-expanded", "false"); burger.setAttribute("aria-label", "Ouvrir le menu"); }
  burger.addEventListener("click", function () {
    var ouvre = !document.body.classList.contains("menu");
    document.body.classList.toggle("menu", ouvre); document.body.classList.toggle("verrou", ouvre);
    burger.setAttribute("aria-expanded", String(ouvre)); burger.setAttribute("aria-label", ouvre ? "Fermer le menu" : "Ouvrir le menu");
  });
  $$(".nav-menu a").forEach(function (a) { a.addEventListener("click", fermerMenu); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.body.classList.contains("menu")) { fermerMenu(); burger.focus(); } });
  function surDefile() { nav.classList.toggle("colle", window.scrollY > 20); }
  window.addEventListener("scroll", surDefile, { passive: true }); surDefile();
  if ("IntersectionObserver" in window) {
    var liens = {}; $$(".nav-menu a[href^='#']").forEach(function (a) { liens[a.getAttribute("href").slice(1)] = a; });
    var obsNav = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting && liens[e.target.id]) { $$(".nav-menu a.actif").forEach(function (a) { a.classList.remove("actif"); }); liens[e.target.id].classList.add("actif"); } });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(liens).forEach(function (id) { var s = document.getElementById(id); if (s) obsNav.observe(s); });
  }

  /* ══════════ héros : mot qui roule ══════════ */
  var mots = $$(".kin-mot"), iMot = 0;
  if (mots.length > 1) setInterval(function () {
    if (reduit.matches || document.hidden) return;
    var a = mots[iMot]; iMot = (iMot + 1) % mots.length; var b = mots[iMot];
    a.classList.remove("actif"); a.classList.add("sort");
    b.classList.remove("sort"); b.classList.add("actif");
    setTimeout(function () { a.classList.remove("sort"); }, 750);
  }, 2600);

  /* ══════════ révélations et compteurs ══════════ */
  function compter(b) {
    var cible = parseFloat(b.getAttribute("data-compte")), suf = b.getAttribute("data-suffixe") || "";
    if (reduit.matches) { b.textContent = cible + suf; return; }
    var t0 = performance.now(), d = 1300;
    (function pas(t) { var k = Math.min(1, (t - t0) / d), v = Math.round(cible * (1 - Math.pow(1 - k, 3))); b.textContent = v + suf; if (k < 1) requestAnimationFrame(pas); })(t0);
  }
  if ("IntersectionObserver" in window) {
    var obsRv = new IntersectionObserver(function (es) {
      var vus = es.filter(function (e) { return e.isIntersecting; });
      vus.forEach(function (e, i) {
        e.target.style.transitionDelay = reduit.matches ? "0s" : (i * 0.08) + "s";
        e.target.classList.add("vu"); obsRv.unobserve(e.target);
        $$("[data-compte]", e.target).forEach(compter);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    $$("[data-rv]").forEach(function (x) { obsRv.observe(x); });
  } else $$("[data-rv]").forEach(function (x) { x.classList.add("vu"); });

  /* ══════════════════════════════════════════════════════════
     01 — CARTE DU CORPS
     Formes dessinées pour la moitié droite de l'écran (x ≥ 100) puis copiées en miroir.
     « p » : tracé ; « r » : rectangle x,y,l,h ; « c » : tracé centré (pas de miroir).
     ══════════════════════════════════════════════════════════ */
  var COACHS = {
    1: { nom: "Prénom1 Nom1", init: "P1", spe: "Musculation, force et powerlifting" },
    2: { nom: "Prénom2 Nom2", init: "P2", spe: "Cardio, HIIT et boot camp" }
  };
  var MUSCLES = {
    pectoraux: { nom: "Pectoraux", faces: ["devant"], coach: 1, role: "Ils poussent les bras vers l'avant : la base du développé couché, des pompes et de toutes les poussées.", ex: [
      ["Développé couché", ["Banc", "Rack", "Barre olympique"], "4 × 6–8", ["triceps", "epaules"]],
      ["Développé incliné aux haltères", ["Banc inclinable", "Haltères"], "3 × 8–10", ["epaules", "triceps"]],
      ["Écarté à la poulie", ["Poulies"], "3 × 12–15", ["epaules"]],
      ["Pompes lestées", ["Plaque", "Poids du corps"], "3 × max", ["triceps", "abdos"]]] },
    epaules: { nom: "Épaules", sous: "Deltoïdes", faces: ["devant", "dos"], coach: 1, role: "Elles lèvent et font tourner le bras dans toutes les directions. Des épaules solides protègent toutes tes poussées.", ex: [
      ["Développé militaire debout", ["Rack", "Barre olympique"], "4 × 5–8", ["triceps", "trapezes"]],
      ["Élévations latérales", ["Haltères"], "3 × 12–15", ["trapezes"]],
      ["Face pull", ["Poulie", "Corde"], "3 × 15", ["trapezes", "dorsaux"]],
      ["Arnold press", ["Banc", "Haltères"], "3 × 10", ["triceps"]]] },
    biceps: { nom: "Biceps", faces: ["devant"], coach: 1, role: "Ils plient le coude et tournent l'avant-bras ; ils travaillent aussi dans tous tes tirages.", ex: [
      ["Curl à la barre", ["Barre EZ"], "3 × 8–10", ["avantbras"]],
      ["Curl incliné", ["Banc inclinable", "Haltères"], "3 × 10–12", []],
      ["Curl marteau", ["Haltères"], "3 × 12", ["avantbras"]],
      ["Curl à la poulie basse", ["Poulie"], "3 × 12–15", ["avantbras"]]] },
    avantbras: { nom: "Avant-bras", faces: ["devant", "dos"], coach: 2, role: "Ta poigne. Quand elle lâche, la série s'arrête, même si le reste du corps en a encore.", ex: [
      ["Marche du fermier", ["Kettlebells", "Haltères"], "4 × 30 m", ["trapezes", "abdos"]],
      ["Suspension à la barre", ["Rack"], "3 × 30–45 s", ["dorsaux"]],
      ["Curl inversé", ["Barre EZ"], "3 × 12", ["biceps"]]] },
    abdos: { nom: "Abdos", sous: "Grand droit et obliques", faces: ["devant", "dos"], coach: 2, role: "Ils gainent le tronc et transmettent la force entre le haut et le bas du corps. Le gainage d'abord, l'esthétique ensuite.", ex: [
      ["Planche", ["Tapis"], "3 × 45 s", ["epaules"]],
      ["Relevé de jambes suspendu", ["Rack"], "3 × 10–12", ["avantbras"]],
      ["Rotation à la poulie", ["Poulie"], "3 × 12 / côté", ["epaules"]],
      ["Rollout", ["Roue abdominale"], "3 × 10", ["dorsaux", "epaules"]]] },
    quadriceps: { nom: "Quadriceps", faces: ["devant"], coach: 1, role: "Ils allongent le genou : squats, fentes, montées, sprints… tout part d'eux.", ex: [
      ["Squat arrière", ["Rack", "Barre olympique"], "5 × 5", ["fessiers", "lombaires"]],
      ["Fente bulgare", ["Banc", "Haltères"], "3 × 8 / jambe", ["fessiers"]],
      ["Goblet squat", ["Kettlebell"], "3 × 12", ["abdos", "fessiers"]],
      ["Montée sur boîte", ["Boîte", "Haltères"], "3 × 10 / jambe", ["fessiers", "mollets"]]] },
    mollets: { nom: "Mollets", faces: ["devant", "dos"], coach: 2, role: "Ils te propulsent à chaque pas, chaque saut et chaque sprint.", ex: [
      ["Montée sur la pointe debout", ["Rack", "Marche"], "4 × 12–15", []],
      ["Montée sur la pointe assis", ["Banc", "Haltères"], "3 × 15–20", []],
      ["Corde à danser", ["Corde"], "5 × 60 s", ["epaules"]],
      ["Sauts sur boîte", ["Boîte"], "4 × 6", ["quadriceps", "fessiers"]]] },
    trapezes: { nom: "Trapèzes", faces: ["devant", "dos"], coach: 1, role: "Ils haussent et rapprochent les omoplates ; ils stabilisent tout ce que tu tiens dans tes mains.", ex: [
      ["Haussement d'épaules", ["Haltères"], "4 × 12", ["avantbras"]],
      ["Épaulé (power clean)", ["Barre olympique", "Plaques"], "5 × 3", ["fessiers", "quadriceps"]],
      ["Y incliné", ["Banc inclinable", "Haltères"], "3 × 12", ["epaules"]],
      ["Face pull", ["Poulie", "Corde"], "3 × 15", ["epaules"]]] },
    dorsaux: { nom: "Dorsaux", sous: "Grand dorsal", faces: ["dos"], coach: 1, role: "Ils tirent les bras vers le bas et vers l'arrière : tractions, rowing, et une posture bien droite.", ex: [
      ["Traction", ["Rack"], "4 × 6–8", ["biceps", "avantbras"]],
      ["Tirage à la poulie haute", ["Poulie"], "3 × 10–12", ["biceps"]],
      ["Rowing un bras", ["Banc", "Haltère"], "3 × 10 / bras", ["biceps", "trapezes"]],
      ["Rameur", ["Rameur"], "5 × 250 m", ["quadriceps", "biceps"]]] },
    lombaires: { nom: "Lombaires", sous: "Érecteurs du rachis", faces: ["dos"], coach: 1, role: "Ils gardent ton dos droit sous la charge. On les renforce, on ne les écrase pas.", ex: [
      ["Soulevé de terre", ["Barre olympique", "Plaques"], "5 × 3–5", ["ischios", "fessiers", "trapezes"]],
      ["Bird dog", ["Tapis"], "3 × 10 / côté", ["abdos", "fessiers"]],
      ["Superman", ["Tapis"], "3 × 12", ["fessiers"]],
      ["Good morning", ["Rack", "Barre olympique"], "3 × 10", ["ischios"]]] },
    triceps: { nom: "Triceps", faces: ["dos"], coach: 1, role: "Ils allongent le coude : les deux tiers du volume du bras, et la fin de chaque poussée.", ex: [
      ["Développé couché prise serrée", ["Banc", "Barre olympique"], "4 × 6–8", ["pectoraux"]],
      ["Extension à la poulie", ["Poulie", "Corde"], "3 × 12–15", []],
      ["Extension au-dessus de la tête", ["Haltère"], "3 × 10–12", []],
      ["Dips sur banc", ["Banc"], "3 × max", ["pectoraux", "epaules"]]] },
    fessiers: { nom: "Fessiers", faces: ["dos"], coach: 2, role: "Le moteur de la hanche : sauter, courir, soulever, se relever. Le plus gros muscle du corps.", ex: [
      ["Hip thrust", ["Banc", "Barre olympique"], "4 × 8–10", ["ischios"]],
      ["Soulevé de terre sumo", ["Barre olympique", "Plaques"], "4 × 5", ["quadriceps", "lombaires"]],
      ["Tirage entre les jambes", ["Poulie", "Corde"], "3 × 12–15", ["ischios"]],
      ["Fente marchée", ["Haltères"], "3 × 12 pas / jambe", ["quadriceps"]]] },
    ischios: { nom: "Ischio-jambiers", faces: ["dos"], coach: 1, role: "Ils plient le genou et tirent la hanche vers l'arrière ; des ischios forts protègent tes genoux.", ex: [
      ["Soulevé de terre roumain", ["Barre olympique", "Plaques"], "4 × 8", ["fessiers", "lombaires"]],
      ["Good morning", ["Rack", "Barre olympique"], "3 × 10", ["lombaires"]],
      ["Curl nordique", ["Banc"], "3 × 5", []],
      ["Swing kettlebell", ["Kettlebell"], "4 × 15", ["fessiers", "lombaires"]]] }
  };

  var TETE = "c:M100 8C113 8 121 18 121 33C121 47 114 58 100 62C86 58 79 47 79 33C79 18 87 8 100 8Z";
  var BRAS_AV = "p:M163 195C171 197 177 207 178.5 221C179.5 235 176.5 245 172.5 253L161.5 253C157.5 241 154.5 223 156 208C157 201 159.5 196 163 195Z";
  var MAIN = "p:M161 256L173.5 256C177.5 261 179.5 269 179.5 277C179.5 285 176.5 292 170.5 293.5C165 294.5 161 290.5 160 284C159 276 159 265 161 256Z";
  var OREILLE = "p:M120.5 29C124 28 125.5 32 125 36.5C124.5 41.5 122.5 45 120 45.5Z";
  var EPAULE = "p:M140 82C155 80 165.5 91.5 166.5 108C167.5 122 163.5 134 158 142C153 130 146 117 138 106C134 98 134.5 88 140 82Z";
  var FORMES = {
    devant: [
      [null, "p:M100 54L108 54C108 62 110 70 113 77L100 81Z"],
      [null, OREILLE],
      [null, TETE],
      ["trapezes", "p:M107.5 61C110 69 118 76 140 82C129 85 115 85.5 102.5 83L102.5 70C104 66 105.5 63 107.5 61Z"],
      ["pectoraux", "p:M102.5 86.5C114 83 129 83.5 138.5 89C146 100.5 150 114 149 127C139 139 120.5 143.5 102.5 138Z"],
      ["epaules", EPAULE],
      ["biceps", "p:M148.5 138C157.5 135.5 166.5 143 168.5 157C170.5 171 168.5 183 164.5 192C156.5 188.5 150.5 177 148.5 164C146.5 154 146.5 145 148.5 138Z"],
      ["avantbras", BRAS_AV],
      [null, MAIN],
      ["abdos", "r:102.5,142,19,21.5,4"],
      ["abdos", "r:102.5,166.5,19,22,4"],
      ["abdos", "r:102.5,191.5,19,22,4"],
      ["abdos", "p:M102.5 216.5L121.5 216.5C121 231 114 244 102.5 253Z"],
      ["abdos", "p:M124.5 145C130.5 143.5 137 144.5 141.5 148C140.5 162 137.5 176 134.5 190C132.5 204 133.5 222 139.5 238C132.5 236 127 232 124 228C124.5 210 124.5 186 124.5 166Z"],
      ["quadriceps", "p:M114 246.5C125 239.5 137.5 238.5 142.5 246.5C147.5 266 147 294 141 318C138 331 134 341 129 348C124 340 120.5 326 118.5 310C115.5 290 111.5 266 114 246.5Z"],
      ["quadriceps", "p:M104 262C110 270 115 290 117 310C119 326 123 340 126 350C118 352 110.5 346 108.5 336C104.5 318 102.5 292 102.5 270Z"],
      [null, "p:M110.5 352C116.5 348 128 348 132 354C134 363 132 372 128 378L112.5 378C108.5 370 108.5 360 110.5 352Z"],
      ["mollets", "p:M115 381L127.5 381C128 394 126 410 123.5 433L116.5 433C114.5 414 113.5 396 115 381Z"],
      ["mollets", "p:M129.5 381C136.5 389 139.5 402 136.5 417C134.5 426 130 432 126 434C128 416 130 398 129.5 381Z"],
      ["mollets", "p:M112.5 382C106.5 392 105 406 107.5 420C109 427 112 431 114.5 433C112.5 414 111.5 398 112.5 382Z"],
      [null, "p:M112 436L125.5 436C129.5 441 133 446 132 451C126 453 113 453 107.5 451C106.5 446 108.5 440 112 436Z"]
    ],
    dos: [
      [null, "p:M100 54L108 54C108 62 110 70 113 77L100 81Z"],
      [null, OREILLE],
      [null, TETE],
      ["epaules", EPAULE],
      ["dorsaux", "p:M108.5 150C111.5 141 114.5 133 117.5 127C127 134.5 138.5 134.5 147.5 129C147.5 150 141.5 174 134.5 196C126.5 206 116.5 212 110 214C108.5 196 107.5 172 108.5 150Z"],
      ["dorsaux", "p:M114.5 121C119.5 107 128.5 96 139.5 91.5C145.5 102 148.5 114 147.5 126.5C138.5 132.5 125.5 132.5 114.5 121Z"],
      ["trapezes", "p:M102.5 57C104 68 110 76 140 82C132 89 122 100 115 117C110.5 129 106.5 142 102.5 153Z"],
      ["lombaires", "p:M102.5 165L106.5 165C108 186 111.5 210 118 233L102.5 239Z"],
      ["abdos", "p:M135 198C138.5 212 140.5 226 140.5 238C132.5 236 124.5 234 119 232C123 222 129 210 135 198Z"],
      ["triceps", "p:M148.5 138C157.5 135.5 166.5 143 168.5 157C170.5 171 168.5 183 164.5 192C160.5 186 158.5 176 157.5 166C156.5 156 152.5 146 148.5 138Z"],
      ["triceps", "p:M147.5 143C152.5 150 155 160 155 170C155.5 180 158 188 161 193C154 190 149 178 147.5 166C146.5 156 146.5 149 147.5 143Z"],
      ["avantbras", BRAS_AV],
      [null, MAIN],
      ["fessiers", "p:M102.5 242C112 234.5 130 233.5 140.5 241C147 254 146.5 272 139 284C129 292 112 291 102.5 284Z"],
      ["ischios", "p:M121.5 293.5C128.5 292.5 136 290.5 141 287.5C144 306 141 328 133 348L126 350C124 332 122 312 121.5 293.5Z"],
      ["ischios", "p:M104 292.5C109 294 114 294.5 118.5 294.5C118.5 314 117 334 114 350L109 348C105 330 103 310 104 292.5Z"],
      [null, "p:M110.5 352C116.5 349.5 128 349.5 132 353.5C132.5 359 130.5 363 128.5 365L112.5 365C110.5 361 110 356 110.5 352Z"],
      ["mollets", "p:M120 367.5C129 366.5 136 377 137 390C137 403 131 412 124.5 416C121.5 402 120.5 384 120 367.5Z"],
      ["mollets", "p:M117 367.5C111 370 105 380.5 105 393C105 405 109 413 115 417C117 402 117.5 384 117 367.5Z"],
      [null, "p:M110 418L124.5 418C122.5 425 121.5 431 121.5 436L114 436C113.5 430 112 424 110 418Z"],
      [null, "p:M111.5 438L124.5 438C127.5 442 128 447 127 451.5L109 451.5C108 447 108.5 442 111.5 438Z"]
    ]
  };
  function forme(s, miroir) {
    var t = s.slice(0, 1), v = s.slice(2), tr = miroir ? ' transform="matrix(-1 0 0 1 200 0)"' : "";
    if (t === "r") { var a = v.split(","); return '<rect x="' + a[0] + '" y="' + a[1] + '" width="' + a[2] + '" height="' + a[3] + '" rx="' + a[4] + '"' + tr + "/>"; }
    return '<path d="' + v + '"' + tr + "/>";
  }
  function svgCorps(face) {
    var neutres = "", groupes = {}, ordre = [], base = "";
    FORMES[face].forEach(function (f) {
      var s = forme(f[1], false) + (f[1].charAt(0) === "c" ? "" : forme(f[1], true));
      base += s;
      if (!f[0]) { neutres += s.replace(/<(path|rect)/g, '<$1 class="n"'); return; }
      if (!groupes[f[0]]) { groupes[f[0]] = ""; ordre.push(f[0]); }
      groupes[f[0]] += s;
    });
    var g = ordre.map(function (m) { return '<g class="m" data-m="' + m + '" tabindex="0" role="button" aria-label="' + MUSCLES[m].nom + '">' + groupes[m] + "</g>"; }).join("");
    var det = face === "devant"
      ? '<path class="detail" d="M100 147V250"/>'
      : '<path class="detail" d="M100 150V238"/>';
    return '<svg class="corps-svg" viewBox="40 0 120 460" aria-label="Corps vu de ' + (face === "devant" ? "face" : "dos") + '">' +
      '<defs><linearGradient id="gm-' + face + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c77dff"/><stop offset=".5" stop-color="#a23bff"/><stop offset="1" stop-color="#6a1fd1"/></linearGradient>' +
      '<linearGradient id="mu-' + face + '" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#564873"/><stop offset="1" stop-color="#3b3152"/></linearGradient></defs>' +
      '<g class="base" aria-hidden="true">' + base + '</g><g class="neutres">' + neutres + "</g>" + g + det + "</svg>";
  }

  var carte = $(".corps-carte"), scene = $(".corps-scene"), bulle = $(".corps-bulle"), fiche = $(".corps-fiche"), pucesBox = $(".corps-puces");
  var faceCourante = "devant", choisi = null;
  if (carte) {
    $(".face-devant").innerHTML = svgCorps("devant");
    $(".face-dos").innerHTML = svgCorps("dos");
    scene.setAttribute("data-face", "Vue de face");

    var majFace = function (face) {
      faceCourante = face;
      carte.classList.toggle("dos", face === "dos");
      $(".bascule").classList.toggle("dos", face === "dos");
      $$(".bascule button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-face") === face)); });
      $$(".corps-face").forEach(function (f) { var vis = f.getAttribute("data-face") === face; f.setAttribute("aria-hidden", String(!vis)); f.style.pointerEvents = vis ? "" : "none"; $$(".m", f).forEach(function (m) { m.setAttribute("tabindex", vis ? "0" : "-1"); }); });
      scene.setAttribute("data-face", face === "dos" ? "Vue de dos" : "Vue de face");
      majPuces();
    };
    var majPuces = function () {
      pucesBox.innerHTML = "";
      Object.keys(MUSCLES).forEach(function (k) {
        if (MUSCLES[k].faces.indexOf(faceCourante) < 0) return;
        var b = el("button", { type: "button", "class": "puce", "data-m": k, "aria-pressed": String(k === choisi) }, MUSCLES[k].nom);
        b.addEventListener("click", function () { choisir(k); });
        b.addEventListener("mouseenter", function () { survol(k, true); });
        b.addEventListener("mouseleave", function () { survol(k, false); });
        pucesBox.appendChild(b);
      });
    };
    var survol = function (k, oui) { $$('.corps-svg .m[data-m="' + k + '"]').forEach(function (g) { g.classList.toggle("survol", oui); }); };
    var secondaires = function (liste) {
      $$(".corps-svg .m.sec").forEach(function (g) { g.classList.remove("sec"); });
      (liste || []).forEach(function (k) { $$('.corps-svg .m[data-m="' + k + '"]').forEach(function (g) { if (k !== choisi) g.classList.add("sec"); }); });
    };
    var choisir = function (k, garderFace) {
      choisi = k; var M = MUSCLES[k];
      if (!garderFace && M.faces.indexOf(faceCourante) < 0) majFace(M.faces[0]);
      $$(".corps-svg").forEach(function (s) { s.classList.add("choisi"); });
      $$(".corps-svg .m").forEach(function (g) { g.classList.toggle("actif", g.getAttribute("data-m") === k); });
      secondaires([]);
      $$(".puce").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-m") === k)); });
      var C = COACHS[M.coach];
      var faces = M.faces.map(function (f) { return f === "devant" ? "Devant" : "Dos"; }).join(" · ");
      var lis = M.ex.map(function (e) {
        var aussi = e[3].length ? '<span class="ex-aussi">Travaille aussi : ' + e[3].map(function (s) { return '<button type="button" data-aussi="' + s + '">' + MUSCLES[s].nom + "</button>"; }).join(", ") + "</span>" : "";
        return '<li data-sec="' + e[3].join(",") + '"><span class="ex-nom">' + e[0] + '</span><span class="ex-series">' + e[2] + '</span><span class="ex-equip">' + e[1].map(function (q) { return "<span>" + q + "</span>"; }).join("") + "</span>" + aussi + "</li>";
      }).join("");
      fiche.innerHTML = '<div class="fiche-haut"><h3 class="fiche-nom">' + M.nom + '</h3><span class="fiche-face">' + (M.sous ? M.sous + " · " : "") + faces + "</span></div>" +
        '<p class="fiche-role">' + M.role + "</p>" +
        '<ol class="fiche-ex">' + lis + "</ol>" +
        '<div class="fiche-coach"><span class="avatar" aria-hidden="true">' + C.init + "</span><p><strong>" + C.nom + "</strong>Le bon coach pour ce groupe : " + C.spe.toLowerCase() + ".</p></div>" +
        '<div class="fiche-bas"><a class="btn" href="inscription.html">Je m\'inscris</a><button type="button" class="lien" data-hasard>Un autre muscle au hasard</button></div>';
      $$(".fiche-ex li", fiche).forEach(function (li) {
        var sec = li.getAttribute("data-sec").split(",").filter(Boolean);
        li.addEventListener("mouseenter", function () { secondaires(sec); });
        li.addEventListener("mouseleave", function () { secondaires([]); });
      });
      $$("[data-aussi]", fiche).forEach(function (b) { b.addEventListener("click", function () { choisir(b.getAttribute("data-aussi")); }); });
      $("[data-hasard]", fiche).addEventListener("click", function () {
        var cles = Object.keys(MUSCLES).filter(function (x) { return x !== choisi; });
        choisir(cles[Math.floor(Math.random() * cles.length)]);
      });
    };
    $$(".bascule button").forEach(function (b) { b.addEventListener("click", function () { majFace(b.getAttribute("data-face")); }); });
    $$(".corps-svg .m").forEach(function (g) {
      var k = g.getAttribute("data-m");
      g.addEventListener("click", function () { choisir(k, true); });
      g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choisir(k, true); } });
      g.addEventListener("mouseenter", function () {
        var r = g.getBoundingClientRect(), s = scene.getBoundingClientRect();
        bulle.textContent = MUSCLES[k].nom;
        bulle.style.left = (r.left + r.width / 2 - s.left) + "px"; bulle.style.top = (r.top - s.top + 6) + "px";
        bulle.classList.add("vis");
      });
      g.addEventListener("mouseleave", function () { bulle.classList.remove("vis"); });
    });
    majFace("devant");
    choisir("pectoraux");
  }

  /* ══════════════════════════════════════════════════════════
     02 — CALCULATEUR DE BARRE
     ══════════════════════════════════════════════════════════ */
  var PLAQUES = {
    lb: [{ p: 45, c: "#1f5fd6", h: 180, w: 22 }, { p: 35, c: "#f2c230", h: 168, w: 19, clair: 1 }, { p: 25, c: "#1f9d55", h: 148, w: 16 },
         { p: 10, c: "#eeecf3", h: 112, w: 13, clair: 1 }, { p: 5, c: "#d8283a", h: 92, w: 11 }, { p: 2.5, c: "#9c98a8", h: 76, w: 9, clair: 1 }],
    kg: [{ p: 25, c: "#d8283a", h: 180, w: 25 }, { p: 20, c: "#1f5fd6", h: 180, w: 22 }, { p: 15, c: "#f2c230", h: 168, w: 19, clair: 1 },
         { p: 10, c: "#1f9d55", h: 148, w: 16 }, { p: 5, c: "#eeecf3", h: 112, w: 13, clair: 1 }, { p: 2.5, c: "#d8283a", h: 92, w: 11 }, { p: 1.25, c: "#9c98a8", h: 76, w: 9, clair: 1 }]
  };
  var BARRE = { lb: 45, kg: 20 }, PAS = { lb: 5, kg: 2.5 }, MAXI = { lb: 1000, kg: 450 };
  var PRESETS = { lb: [95, 135, 185, 225, 315, 405], kg: [40, 60, 100, 140, 180, 220] };
  var uniteBarre = "lb", chargeIn = $("#charge"), dejaG = [];
  var CY = 124, BORD_G = 184, BORD_D = 616, LONG_MANCHON = 160;

  function plaquesPour(total, u) {
    var cote = (total - BARRE[u]) / 2, liste = [], reste = cote;
    if (cote <= 0) return { liste: [], reste: Math.max(0, cote) };
    PLAQUES[u].forEach(function (pl) { while (reste >= pl.p - 1e-9) { liste.push(pl); reste = Math.round((reste - pl.p) * 1000) / 1000; } });
    return { liste: liste, reste: reste };
  }
  function dessinePlaque(pl, x, w, cote, delai) {
    var g = document.createElementNS(SVGNS, "g");
    g.setAttribute("class", "plaque" + (pl.clair ? " clair" : "")); g.setAttribute("transform", "translate(" + x + " 0)");
    var y = CY - pl.h / 2, lab = pl.h >= 140 && w >= 15 ? '<text x="' + (w / 2) + '" y="' + CY + '" transform="rotate(-90 ' + (w / 2) + " " + CY + ')" text-anchor="middle" dominant-baseline="central">' + String(pl.p).replace(".", ",") + "</text>" : "";
    g.innerHTML = '<g class="plaque-in" style="animation-delay:' + delai + 'ms">' +
      '<rect x="0" y="' + y + '" width="' + w + '" height="' + pl.h + '" rx="3" fill="' + pl.c + '"/>' +
      '<rect x="0" y="' + y + '" width="' + w + '" height="' + pl.h + '" rx="3" fill="url(#reflet-plaque)"/>' +
      '<rect x="1.5" y="' + (y + 6) + '" width="' + Math.max(1, w - 3) + '" height="' + (pl.h - 12) + '" rx="2" fill="none" stroke="rgba(0,0,0,.22)"/>' +
      '<rect x="' + (w / 2 - 2) + '" y="' + (CY - 13) + '" width="4" height="26" rx="1" fill="rgba(0,0,0,.28)"/>' + lab + "</g>";
    return g;
  }
  function majBarre(animer) {
    var u = uniteBarre, v = parseFloat(String(chargeIn.value).replace(",", "."));
    if (isNaN(v)) v = 0;
    v = Math.min(MAXI[u], Math.max(0, v));
    var r = plaquesPour(v, u), liste = r.liste;
    var total = liste.reduce(function (s, p) { return s + p.w + 1; }, 0), f = total > LONG_MANCHON - 16 ? (LONG_MANCHON - 16) / total : 1;
    var gG = $(".plaques-g"), gD = $(".plaques-d"), anc = dejaG;
    var debut = 0; while (debut < liste.length && debut < anc.length && anc[debut] === liste[debut] && f === majBarre.f) debut++;
    while (gG.children.length > debut) gG.removeChild(gG.lastChild);
    while (gD.children.length > debut) gD.removeChild(gD.lastChild);
    var cum = 0;
    liste.forEach(function (pl, i) {
      var w = pl.w * f;
      if (i >= debut) {
        var d = animer && !reduit.matches ? (i - debut) * 90 : 0;
        var a = dessinePlaque(pl, BORD_G - cum - w, w, "g", d), b = dessinePlaque(pl, BORD_D + cum, w, "d", d);
        if (!animer || reduit.matches) { a.firstChild.classList.remove("plaque-in"); b.firstChild.classList.remove("plaque-in"); }
        gG.appendChild(a); gD.appendChild(b);
      }
      cum += w + f;
    });
    dejaG = liste; majBarre.f = f;
    $(".collier-g").style.transform = "translateX(" + (BORD_G - cum) + "px)";
    $(".collier-d").style.transform = "translateX(" + (BORD_D + cum) + "px)";
    $(".collier-g").style.opacity = $(".collier-d").style.opacity = liste.length ? "1" : "0";

    // résultat
    var groupes = [], liD = $(".res-liste");
    liste.forEach(function (p) { var g = groupes[groupes.length - 1]; if (g && g.p === p) g.n++; else groupes.push({ p: p, n: 1 }); });
    liD.innerHTML = groupes.length ? groupes.map(function (g) { return '<span class="jeton" style="--c:' + g.p.c + '"><i></i>' + fmt(g.p.p) + " " + u + (g.n > 1 ? " <small>× " + g.n + "</small>" : "") + "</span>"; }).join("")
      : '<span class="vide">' + (v < BARRE[u] ? "Moins que la barre seule." : "Aucune plaque : la barre seule.") + "</span>";
    var cote = liste.reduce(function (s, p) { return s + p.p; }, 0), reel = BARRE[u] + 2 * cote, autre = u === "lb" ? reel * 0.45359237 : reel / 0.45359237;
    $(".res-total-val").innerHTML = fmt(Math.max(reel, BARRE[u])) + "<small>" + u + "</small>";
    var det = $(".res-detail"), autreU = u === "lb" ? "kg" : "lb";
    det.classList.toggle("alerte", reel !== v);
    if (v < BARRE[u]) det.textContent = "La barre olympique pèse déjà " + BARRE[u] + " " + u + ".";
    else if (Math.abs(reel - v) > 1e-6) det.textContent = fmt(v) + " " + u + " ne se fait pas pile avec ces plaques : le plus proche en dessous est " + fmt(reel) + " " + u + ".";
    else det.textContent = "Barre " + BARRE[u] + " " + u + " + 2 × " + fmt(cote) + " " + u + " · ≈ " + Math.round(autre) + " " + autreU;
    $$(".presets button").forEach(function (b) { b.setAttribute("aria-pressed", String(parseFloat(b.getAttribute("data-v")) === v)); });
    $(".barre-svg title").textContent = "Barre de " + fmt(reel) + " " + u + " : " + (groupes.length ? groupes.map(function (g) { return g.n + " × " + fmt(g.p.p) + " " + u; }).join(", ") + " de chaque côté" : "sans plaque");
  }
  function majPresets() {
    var box = $(".presets"); box.innerHTML = "";
    PRESETS[uniteBarre].forEach(function (p) {
      var b = el("button", { type: "button", "data-v": p, "aria-pressed": "false" }, String(p));
      b.addEventListener("click", function () { chargeIn.value = p; majBarre(true); });
      box.appendChild(b);
    });
  }
  function setUniteBarre(u, valeur) {
    if (u !== uniteBarre) {
      var v = parseFloat(chargeIn.value) || 0;
      v = u === "kg" ? Math.round(v * 0.45359237 / 2.5) * 2.5 : Math.round(v / 0.45359237 / 5) * 5;
      chargeIn.value = v; uniteBarre = u;
      dejaG = []; $(".plaques-g").innerHTML = ""; $(".plaques-d").innerHTML = "";
    }
    if (valeur != null) chargeIn.value = valeur;
    $$(".barre-controles .unite button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-unite") === u)); });
    $(".charge-unite").textContent = u; chargeIn.max = MAXI[u];
    majPresets(); majBarre(true);
  }
  // téléphone : manche raccourci pour que les plaques restent grosses
  var mqBarre = window.matchMedia("(max-width: 600px)");
  function geoBarre() {
    var d = mqBarre.matches ? 150 : 0, svg = $(".barre-svg");
    svg.setAttribute("viewBox", d + " 0 " + (800 - 2 * d) + " 250");
    $(".cote-g").setAttribute("transform", "translate(" + d + " 0)");
    $(".cote-d").setAttribute("transform", "translate(" + (-d) + " 0)");
    $$(".manche-m").forEach(function (r) { r.setAttribute("x", 196 + d); r.setAttribute("width", 408 - 2 * d); });
    $(".ombre").setAttribute("rx", 360 - d);
  }
  if (chargeIn) {
    geoBarre();
    if (mqBarre.addEventListener) mqBarre.addEventListener("change", geoBarre);
    $$(".barre-controles .unite button").forEach(function (b) { b.addEventListener("click", function () { setUniteBarre(b.getAttribute("data-unite")); }); });
    $$(".pm").forEach(function (b) { b.addEventListener("click", function () {
      var v = parseFloat(chargeIn.value) || 0, p = PAS[uniteBarre], s = parseInt(b.getAttribute("data-pas"), 10);
      v = s > 0 ? Math.floor(v / p + 1e-9) * p + p : Math.ceil(v / p - 1e-9) * p - p;
      chargeIn.value = fmt(Math.min(MAXI[uniteBarre], Math.max(0, v))).replace(",", "."); majBarre(true);
    }); });
    var tBarre;
    chargeIn.addEventListener("input", function () { clearTimeout(tBarre); tBarre = setTimeout(function () { majBarre(true); }, 220); });
    majPresets();
    // première charge : animée quand la section arrive à l'écran
    majBarre(false);
    if ("IntersectionObserver" in window && !reduit.matches) {
      $(".plaques-g").innerHTML = ""; $(".plaques-d").innerHTML = ""; dejaG = [];
      var obsB = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { obsB.disconnect(); majBarre(true); } }, { threshold: 0.35 });
      obsB.observe($(".barre-visuel"));
    }
  }

  /* ══════════════════════════════════════════════════════════
     03 — 1RM (moyenne Epley et Brzycki)
     ══════════════════════════════════════════════════════════ */
  var PCTS = [[95, "2"], [90, "3–4"], [85, "5–6"], [80, "7–8"], [75, "9–10"], [70, "11–12"], [65, "13–15"], [60, "16–20"]];
  var uniteMax = "lb", maxIn = $("#max-charge"), repsIn = $("#max-reps"), valAff = 0;
  function majMax() {
    var w = parseFloat(String(maxIn.value).replace(",", ".")) || 0, r = parseInt(repsIn.value, 10);
    $(".reps-val").textContent = r;
    repsIn.style.setProperty("--p", ((r - 1) / 11 * 100) + "%");
    var ep = r === 1 ? w : w * (1 + r / 30), br = r === 1 ? w : w * 36 / (37 - r), moy = (ep + br) / 2;
    var cible = Math.round(moy), b = $(".max-val"), de = valAff, t0 = performance.now();
    valAff = cible;
    if (reduit.matches) b.textContent = cible;
    else (function pas(t) { var k = Math.min(1, (t - t0) / 500); b.textContent = Math.round(de + (cible - de) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(pas); })(t0);
    $(".max-formules").textContent = "Epley : " + Math.round(ep) + " " + uniteMax + " · Brzycki : " + Math.round(br) + " " + uniteMax + (r > 10 ? " · au-delà de 10 répétitions, l'estimation est moins fiable" : "");
    var arr = PAS[uniteMax], ol = $(".pourcents");
    if (!ol.children.length) PCTS.forEach(function (p) {
      var li = el("li"), bt = el("button", { type: "button" });
      bt.innerHTML = '<span class="pc-pct">' + p[0] + ' %</span><span class="pc-barre"><i></i><b></b></span><span class="pc-reps"><strong>' + p[1] + "</strong> rép.</span>";
      bt.addEventListener("click", function () {
        setUniteBarre(uniteMax, bt.getAttribute("data-charge"));
        document.getElementById("barre").scrollIntoView({ behavior: reduit.matches ? "auto" : "smooth" });
      });
      li.appendChild(bt); ol.appendChild(li);
    });
    $$(".pourcents button").forEach(function (bt, i) {
      var c = Math.round(moy * PCTS[i][0] / 100 / arr) * arr;
      bt.setAttribute("data-charge", c);
      bt.setAttribute("aria-label", PCTS[i][0] + " % du max : " + fmt(c) + " " + uniteMax + ", " + PCTS[i][1] + " répétitions. Charger dans le calculateur de barre.");
      $(".pc-barre b", bt).textContent = fmt(c) + " " + uniteMax;
      $(".pc-barre i", bt).style.setProperty("--w", PCTS[i][0] + "%");
    });
  }
  if (maxIn) {
    $$(".max-form .unite button").forEach(function (b) { b.addEventListener("click", function () {
      var u = b.getAttribute("data-unite"); if (u === uniteMax) return;
      var w = parseFloat(maxIn.value) || 0;
      maxIn.value = u === "kg" ? Math.round(w * 0.45359237 / 2.5) * 2.5 : Math.round(w / 0.45359237 / 5) * 5;
      uniteMax = u;
      $$(".max-form .unite button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      $$(".max-u").forEach(function (x) { x.textContent = u; });
      majMax();
    }); });
    $(".max-form").addEventListener("submit", function (e) { e.preventDefault(); });
    maxIn.addEventListener("input", majMax); repsIn.addEventListener("input", majMax);
    // barres à zéro jusqu'à l'arrivée à l'écran
    majMax();
    if ("IntersectionObserver" in window && !reduit.matches) {
      $$(".pc-barre i").forEach(function (i) { i.style.setProperty("--w", "0%"); });
      var obsM = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { obsM.disconnect(); setTimeout(majMax, 150); } }, { threshold: 0.3 });
      obsM.observe($(".max-table"));
    }
  }

  /* ══════════════════════════════════════════════════════════
     04 — HORAIRE DES COURS (EXEMPLE)
     ══════════════════════════════════════════════════════════ */
  var TYPES = {
    force: { nom: "Force", c: "#a23bff", desc: "Mouvements de base lourds, technique d'abord." },
    pl: { nom: "Powerlifting", c: "#7b6bff", desc: "Squat, développé couché, soulevé de terre." },
    hiit: { nom: "HIIT", c: "#ff4d8d", desc: "Intervalles courts et intenses." },
    boot: { nom: "Boot camp", c: "#ff9f43", desc: "Circuits complets, cardio et charges." },
    mob: { nom: "Mobilité", c: "#2ec4b6", desc: "Amplitude, souplesse et récupération." }
  };
  var COURS = [
    [1, "6:00", 60, "force", 1], [1, "9:30", 45, "hiit", 2], [1, "12:00", 45, "mob", 2], [1, "17:00", 60, "boot", 2], [1, "18:30", 60, "pl", 1],
    [2, "6:00", 60, "pl", 1], [2, "9:00", 60, "boot", 2], [2, "12:00", 60, "force", 1], [2, "17:15", 45, "hiit", 2], [2, "18:30", 60, "force", 1],
    [3, "6:00", 60, "force", 1], [3, "9:30", 45, "mob", 2], [3, "12:00", 45, "hiit", 2], [3, "17:00", 60, "boot", 2], [3, "18:30", 60, "pl", 1],
    [4, "6:00", 60, "pl", 1], [4, "9:00", 45, "hiit", 2], [4, "12:00", 60, "force", 1], [4, "16:30", 60, "boot", 2], [4, "18:00", 45, "mob", 2],
    [5, "6:00", 60, "force", 1], [5, "12:00", 45, "mob", 1], [5, "17:00", 60, "pl", 1]
  ].map(function (c, i) {
    var hm = c[1].split(":"), deb = +hm[0] * 60 + +hm[1];
    return { id: i, j: c[0], deb: deb, fin: deb + c[2], duree: c[2], type: c[3], coach: c[4], places: (c[0] * 5 + Math.floor(deb / 30) + i * 3) % 7 };
  });
  var ORDRE_J = [1, 2, 3, 4, 5, 6, 0];
  var filtresActifs = Object.keys(TYPES), filtreCoach = null, jourChoisi = null, popOuvert = null;
  var grille = $(".horaire-grille"), pop = $(".pop"), sectionCours = $("#cours");
  function hm(min) { var h = Math.floor(min / 60), m = min % 60; return h + " h " + (m < 10 ? "0" : "") + m; }
  function hmCourt(min) { var h = Math.floor(min / 60), m = min % 60; return h + ":" + (m < 10 ? "0" : "") + m; }
  function visible(c) { return filtresActifs.indexOf(c.type) >= 0 && (!filtreCoach || c.coach === filtreCoach); }

  function rendreFiltres() {
    var box = $(".filtres"); box.innerHTML = "";
    var tout = filtresActifs.length === Object.keys(TYPES).length;
    var bt = el("button", { type: "button", "class": "filtre filtre-tout", "aria-pressed": String(tout && !filtreCoach) }, "Tous les cours");
    bt.addEventListener("click", function () { filtresActifs = Object.keys(TYPES); filtreCoach = null; rendreFiltres(); appliquerFiltres(); });
    box.appendChild(bt);
    Object.keys(TYPES).forEach(function (k) {
      var b = el("button", { type: "button", "class": "filtre", style: "--c:" + TYPES[k].c, "aria-pressed": String(!tout && filtresActifs.indexOf(k) >= 0) }, "<i></i>" + TYPES[k].nom);
      b.addEventListener("click", function () {
        if (tout) filtresActifs = [k];
        else if (filtresActifs.indexOf(k) >= 0) filtresActifs = filtresActifs.filter(function (x) { return x !== k; });
        else filtresActifs.push(k);
        if (!filtresActifs.length) filtresActifs = Object.keys(TYPES);
        rendreFiltres(); appliquerFiltres();
      });
      box.appendChild(b);
    });
    if (filtreCoach) {
      var c = el("button", { type: "button", "class": "filtre", style: "--c:#d9b8ff", "aria-pressed": "true", "aria-label": "Retirer le filtre : cours de " + COACHS[filtreCoach].nom }, "<i></i>Coach : " + COACHS[filtreCoach].nom + " ×");
      c.addEventListener("click", function () { filtreCoach = null; rendreFiltres(); appliquerFiltres(); });
      box.appendChild(c);
    }
  }
  function appliquerFiltres() {
    $$("[data-cours]").forEach(function (b) {
      var c = COURS[+b.getAttribute("data-cours")], v = visible(c);
      b.classList.toggle("masque", !v); b.setAttribute("tabindex", v ? "0" : "-1"); b.setAttribute("aria-hidden", String(!v));
    });
    var liste = $(".jour-liste");
    if (liste) { var vide = $(".jl-vide", liste), aucun = !$$(".jl-cours:not(.masque)", liste).length && !$(".jl-libre", liste); if (vide) vide.hidden = !aucun; }
    fermerPop();
  }
  function blocTexte(c) { return TYPES[c.type].nom + ", " + JOURS[c.j] + " de " + hm(c.deb) + " à " + hm(c.fin) + ", avec " + COACHS[c.coach].nom + (c.places ? ", " + c.places + " places restantes" : ", complet"); }
  function rendreGrille() {
    var t = maintenant(), H = "";
    H += '<div class="hg-tete hg-coin"></div>';
    ORDRE_J.forEach(function (j) { H += '<div class="hg-tete' + (j === t.j ? " auj" : "") + '"><b>' + JOURS_COURT[j] + "</b><small>" + (j === t.j ? "Aujourd'hui" : (j === 0 || j === 6 ? "Accès libre" : "&nbsp;")) + "</small></div>"; });
    H += '<div class="hg-heures">';
    for (var h = 6; h < 22; h++) H += '<span style="top:calc(var(--h) * ' + (h - 6) + ' + 10px)">' + h + " h</span>";
    H += "</div>";
    ORDRE_J.forEach(function (j) {
      H += '<div class="hg-col' + (j === t.j ? " auj" : "") + '" data-j="' + j + '">';
      if (j === 0 || j === 6) {
        H += '<div class="hg-ferme" style="top:0;height:calc(var(--h) * 2)"></div><div class="hg-ferme" style="top:calc(var(--h) * 14);height:calc(var(--h) * 2)"></div>';
        H += '<div class="hg-libre" style="top:calc(var(--h) * 2 + 4px);height:calc(var(--h) * 12 - 8px)">Accès libre<small>8 h – 20 h</small><small>Programme personnalisé</small></div>';
      }
      COURS.filter(function (c) { return c.j === j; }).forEach(function (c) {
        H += '<button type="button" class="cours-bloc' + (c.places ? "" : " complet") + '" data-cours="' + c.id + '" aria-haspopup="dialog" aria-expanded="false" aria-label="' + blocTexte(c) + '" style="--c:' + TYPES[c.type].c +
          ";top:calc(var(--h) * " + ((c.deb - 360) / 60) + " + 2px);height:calc(var(--h) * " + (c.duree / 60) + ' - 4px)"><b>' + TYPES[c.type].nom + "</b><small>" + hmCourt(c.deb) + " · " + COACHS[c.coach].init + (c.places ? "" : " · <em>complet</em>") + "</small></button>";
      });
      H += "</div>";
    });
    grille.innerHTML = H;
    // liste du jour (téléphone)
    var ong = $(".jours-onglets"); ong.innerHTML = "";
    if (jourChoisi == null) jourChoisi = t.j;
    ORDRE_J.forEach(function (j) {
      var b = el("button", { type: "button", role: "tab", "class": j === t.j ? "auj" : "", "aria-selected": String(j === jourChoisi), "aria-controls": "jour-liste", tabindex: j === jourChoisi ? "0" : "-1" }, "<b>" + JOURS_COURT[j] + "</b><small>" + (j === t.j ? "Auj." : (COURS.filter(function (c) { return c.j === j; }).length || "Libre")) + "</small>");
      b.setAttribute("aria-label", JOURS[j] + (j === t.j ? ", aujourd'hui" : ""));
      b.addEventListener("click", function () { jourChoisi = j; rendreGrille(); appliquerFiltres(); var nb = $('.jours-onglets [aria-selected="true"]'); if (nb) nb.focus(); });
      b.addEventListener("keydown", function (e) {
        var i = ORDRE_J.indexOf(jourChoisi);
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); jourChoisi = ORDRE_J[(i + (e.key === "ArrowRight" ? 1 : 6)) % 7]; rendreGrille(); appliquerFiltres(); $('.jours-onglets [aria-selected="true"]').focus(); }
      });
      ong.appendChild(b);
    });
    var ancienneListe = $(".jour-liste"); if (ancienneListe) ancienneListe.remove();
    var ul = el("ul", { "class": "jour-liste", id: "jour-liste", role: "tabpanel" });
    var duJour = COURS.filter(function (c) { return c.j === jourChoisi; });
    if (jourChoisi === 0 || jourChoisi === 6) ul.innerHTML = '<li class="jl-libre"><b>Accès libre, 8 h – 20 h</b>Pas de cours de groupe la fin de semaine : viens faire ton programme personnalisé.</li>';
    duJour.forEach(function (c) {
      var li = el("li"), enCours = jourChoisi === t.j && t.min >= c.deb && t.min < c.fin, passe = jourChoisi === t.j && t.min >= c.fin;
      li.innerHTML = '<button type="button" class="jl-cours' + '" data-cours="' + c.id + '" aria-haspopup="dialog" aria-expanded="false" aria-label="' + blocTexte(c) + '" style="--c:' + TYPES[c.type].c + (passe ? ";opacity:.5" : "") + '">' +
        '<span class="jl-h">' + hmCourt(c.deb) + "<small>" + c.duree + " min</small></span>" +
        '<span class="jl-nom"><b>' + TYPES[c.type].nom + "</b><small>" + COACHS[c.coach].nom + "</small></span>" +
        '<span class="jl-places' + (c.places ? "" : " complet") + '">' + (c.places ? c.places + "/6 places" : "Complet") + "</span>" +
        (enCours ? '<span class="jl-etat">● En cours</span>' : "") + "</button>";
      ul.appendChild(li);
    });
    var vide = el("li", { "class": "jl-vide" }, "Aucun cours de ce type ce jour-là."); vide.hidden = true; ul.appendChild(vide);
    $(".horaire").appendChild(ul);
    $$("[data-cours]").forEach(function (b) { b.addEventListener("click", function (e) { e.stopPropagation(); ouvrirPop(b); }); });
    majMaintenant();
  }
  function majMaintenant() {
    if (!grille) return;
    var t = maintenant(), ancien = $(".maintenant", grille); if (ancien) ancien.remove();
    var col = $('.hg-col[data-j="' + t.j + '"]', grille);
    if (!col || t.min < 360 || t.min >= 1320) return;
    var l = el("div", { "class": "maintenant", "aria-hidden": "true" }, "<span>" + hmCourt(t.min) + "</span>");
    l.style.top = "calc(var(--h) * " + ((t.min - 360) / 60) + ")";
    col.appendChild(l);
  }
  function ouvrirPop(b) {
    var c = COURS[+b.getAttribute("data-cours")], T = TYPES[c.type], C = COACHS[c.coach];
    if (popOuvert === b) { fermerPop(); return; }
    fermerPop();
    pop.style.setProperty("--c", T.c);
    $(".pop-type", pop).textContent = "Semi-privé · " + T.desc;
    $("#pop-titre").textContent = T.nom;
    $(".pop-quand", pop).textContent = JOURS[c.j].charAt(0).toUpperCase() + JOURS[c.j].slice(1) + ", " + hm(c.deb) + " à " + hm(c.fin) + " (" + c.duree + " min)";
    $(".pop-coach", pop).innerHTML = '<span class="avatar" aria-hidden="true">' + C.init + "</span><span>" + C.nom + "<small>" + C.spe + "</small></span>";
    var pts = ""; for (var i = 0; i < 6; i++) pts += '<i class="' + (i < 6 - c.places ? "pris" : "libre") + '"></i>';
    $(".pop-places", pop).innerHTML = (c.places ? "<b>" + c.places + " place" + (c.places > 1 ? "s" : "") + " restante" + (c.places > 1 ? "s" : "") + "</b> sur 6 (exemple)" : "<b>Complet</b> (exemple) : inscris-toi, on te propose une autre plage.") + '<span class="places-points">' + pts + "</span>";
    pop.hidden = false; popOuvert = b; b.setAttribute("aria-expanded", "true");
    if (window.matchMedia("(min-width: 860px)").matches) {
      var rs = sectionCours.getBoundingClientRect(), rb = b.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
      var x = rb.right - rs.left + 10; if (rb.right + pw + 20 > window.innerWidth) x = rb.left - rs.left - pw - 10;
      var y = rb.top - rs.top; y = Math.max(y, rb.top - rs.top - ph + rb.height);
      pop.style.left = Math.max(8, x) + "px"; pop.style.top = y + "px";
    } else { pop.style.left = ""; pop.style.top = ""; }
    $(".pop-fermer", pop).focus({ preventScroll: true });
  }
  function fermerPop(rendreFocus) {
    if (!popOuvert) return;
    pop.hidden = true; popOuvert.setAttribute("aria-expanded", "false");
    if (rendreFocus) popOuvert.focus({ preventScroll: true });
    popOuvert = null;
  }
  if (grille) {
    rendreFiltres(); rendreGrille(); appliquerFiltres();
    $(".pop-fermer", pop).addEventListener("click", function () { fermerPop(true); });
    pop.addEventListener("click", function (e) { e.stopPropagation(); });
    document.addEventListener("click", function () { fermerPop(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && popOuvert) fermerPop(true); });
    $$("[data-voir-coach]").forEach(function (b) { b.addEventListener("click", function () {
      filtreCoach = +b.getAttribute("data-voir-coach"); filtresActifs = Object.keys(TYPES);
      rendreFiltres(); appliquerFiltres();
      sectionCours.scrollIntoView({ behavior: reduit.matches ? "auto" : "smooth" });
    }); });
  }

  /* ══════════════════════════════════════════════════════════
     FORMULES — comparateur
     ══════════════════════════════════════════════════════════ */
  var CRITERES = [
    ["Un coach rien que pour moi", [1, 2, 0]],
    ["L'énergie d'un petit groupe", [2, 0, 0]],
    ["Des corrections en direct sur chaque mouvement", [2, 2, 0]],
    ["Un horaire fixe qui me motive", [2, 1, 0]],
    ["M'entraîner quand je veux, 7 jours sur 7", [0, 1, 2]],
    ["Un plan bâti juste pour moi", [1, 2, 2]],
    ["Je connais déjà bien les appareils", [0, 0, 2]],
    ["Je débute ou je reviens au sport", [2, 2, 0]]
  ];
  var FCLES = ["semi", "prive", "prog"], FNOMS = ["Semi-privé", "Privé", "Programme personnalisé"], MARQUES = ["non", "mi", "oui"], MTXT = ["non", "en partie", "oui"];
  var corpsC = $(".compare-corps");
  if (corpsC) {
    CRITERES.forEach(function (c, i) {
      var d = el("div", { "class": "compare-ligne" });
      d.innerHTML = '<label><input type="checkbox" data-i="' + i + '"><span class="case" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg></span>' + c[0] + "</label>" +
        c[1].map(function (v, k) { return '<span class="c-cell" data-f="' + FCLES[k] + '"><i class="marque ' + MARQUES[v] + '" role="img" aria-label="' + FNOMS[k] + " : " + MTXT[v] + '"></i></span>'; }).join("");
      corpsC.appendChild(d);
    });
    var leg = el("p", { "class": "compare-legende" }, '<span><i class="marque oui"></i>Oui</span><span><i class="marque mi"></i>En partie</span><span><i class="marque non"></i>Non</span>');
    $(".compare").insertBefore(leg, $(".compare-pied"));
    var majCompare = function () {
      var sc = [0, 0, 0], n = 0;
      $$(".compare-ligne input").forEach(function (inp) {
        inp.closest(".compare-ligne").classList.toggle("coche", inp.checked);
        if (inp.checked) { n++; CRITERES[+inp.getAttribute("data-i")][1].forEach(function (v, k) { sc[k] += v; }); }
      });
      var max = Math.max.apply(null, sc), gagnants = n && max > 0 ? FCLES.filter(function (f, k) { return sc[k] === max; }) : [];
      FCLES.forEach(function (f) { var g = gagnants.indexOf(f) >= 0; $$('[data-f="' + f + '"]').forEach(function (x) { x.classList.toggle("gagne", g); }); });
      var noms = gagnants.map(function (f) { return FNOMS[FCLES.indexOf(f)]; });
      $(".compare-verdict").innerHTML = !n ? "Coche au moins un critère." : noms.length === 1 ? "Ton match : <strong>" + noms[0] + "</strong>." :
        noms.length ? "Égalité entre <strong>" + noms.join("</strong> et <strong>") + "</strong> : on en jase à ta première rencontre." : "Aucune formule ne ressort : parles-en avec un coach.";
    };
    $$(".compare-ligne input").forEach(function (i) { i.addEventListener("change", majCompare); });
    majCompare();
  }

  /* ══════════ cadran 24 h ══════════ */
  var cadran = $(".cadran");
  function pt(min, r) { var a = (min / 1440) * 2 * Math.PI - Math.PI / 2; return [150 + r * Math.cos(a), 150 + r * Math.sin(a)]; }
  if (cadran) {
    var gr = $(".cadran-graduations"), s = "";
    for (var hh = 0; hh < 24; hh++) {
      var gros = hh % 6 === 0, a = pt(hh * 60, 133), b = pt(hh * 60, gros ? 141 : 137);
      s += '<line class="' + (gros ? "gros" : "") + '" x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b[0].toFixed(1) + '" y2="' + b[1].toFixed(1) + '"/>';
      if (gros) { var tp = pt(hh * 60, 157); s += '<text x="' + tp[0].toFixed(1) + '" y="' + (tp[1] + 4).toFixed(1) + '" text-anchor="middle">' + hh + " h</text>"; }
    }
    gr.innerHTML = s;
  }
  function majCadran(e) {
    if (!cadran) return;
    var hj = heuresDu(e.t.j), a = pt(hj[0], 118), b = pt(hj[1], 118), grand = (hj[1] - hj[0]) > 720 ? 1 : 0;
    $(".cadran-arc").setAttribute("d", "M" + a[0].toFixed(2) + " " + a[1].toFixed(2) + " A118 118 0 " + grand + " 1 " + b[0].toFixed(2) + " " + b[1].toFixed(2));
    $(".cadran-aiguille").style.transform = "rotate(" + (e.t.min / 1440 * 360) + "deg)";
    $(".cadran-heure").textContent = e.t.h + " h " + (e.t.m < 10 ? "0" : "") + e.t.m;
    $(".cadran-jour").textContent = JOURS[e.t.j] + " · " + (e.ouvert ? "ouvert" : "fermé");
  }

  majStatut();
  setInterval(majStatut, 30000);
  $$(".annee").forEach(function (a) { a.textContent = new Date().getFullYear(); });
})();
