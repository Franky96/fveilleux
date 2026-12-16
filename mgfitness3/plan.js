/* MGFitness — plan du gym, d'après les plans de l'architecte (rez-de-chaussée et sous-sol).
   Murs, portes, escaliers, vestiaires, bureaux, toilette et comptoir de vente : tels que sur les plans.
   Emplacement des appareils : PROVISOIRE, à confirmer (corriger « machines » quand l'aménagement sera connu).
   gym3d.js dessine tout à partir de ces données ; mg3.js en tire les étapes de la visite.

   Repère, en mètres, vu de haut (comme sur les plans) :
     x de 0 (mur de gauche) à 25,5 (mur de droite) ; z de 0 (façade, rue) à 18,05 (mur du fond).
     Le gym occupe tout le sous-sol, et au rez-de-chaussée la partie x < 15,14 (le reste est un autre local).
   Murs : « de » et « a » sur l'axe du mur ; portes et passages en coordonnée x (mur horizontal) ou z (mur vertical).
     Porte : cote = côté où s'ouvre le battant (1 : côté +z d'un mur horizontal, côté -x d'un mur vertical ; -1 : l'autre),
             charniere = 'de' ou 'a' (bout de l'ouverture où est la charnière).
   Poteaux : centre (x, z) d'un poteau d'acier, dessiné aux deux étages (ou seulement à ceux de « niveaux »).
   rot des appareils : en degrés, la direction où « regarde » l'appareil (0 = vers le fond (+z), 180 = vers la rue,
     90 = vers la droite (+x), -90 = vers la gauche).
   vue des zones : az = angle de la caméra autour de la zone (0 = caméra côté fond, 180 = côté rue, 90 = côté droit),
                   el = hauteur de la caméra en degrés au-dessus de l'horizon. */
window.MGF_PLAN = {
  amenagementProvisoire: true,
  batiment: { x0: 0, x1: 25.5, z0: 0, z1: 18.05 },

  niveaux: [
    { id: 'rdc', nom: 'Rez-de-chaussée', y: 0, hauteur: 3.4, emprise: [0, 0, 15.14, 18.05],
      trous: [[0.15, 1.95, 1.34, 5.55], [2.3, 16.68, 5.69, 17.9]],   // trémies des escaliers
      texte: "L'entrée sur la rue, le comptoir de vente, le grand plancher fonctionnel, le cardio et les bureaux des coachs." },
    { id: 'ss', nom: 'Sous-sol', y: -3.0, hauteur: 2.65, emprise: [0, 0, 25.5, 18.05], trous: [],
      texte: "Les vestiaires et leurs cabines de douche, la force, les haltères et, de l'autre côté du mur, la piste de gazon et les poulies." },
  ],
  voisin: { rect: [15.31, -0.15, 25.65, 18.2], nom: 'Autre local' },   // rez-de-chaussée hachuré : pas au gym

  /* revêtements de sol, dans l'ordre (chacun recouvre les précédents) */
  sols: [
    { niveau: 'rdc', rect: [0.05, 0.05, 15.05, 18.0], type: 'caoutchouc' },
    { niveau: 'rdc', rect: [2.53, 0.15, 11.31, 3.4], type: 'bois' },
    { niveau: 'rdc', rect: [0.15, 0.15, 2.47, 1.89], type: 'entree' },
    { niveau: 'rdc', rect: [11.43, 0.15, 14.97, 14.71], type: 'vinyle' },
    { niveau: 'rdc', rect: [11.43, 14.83, 14.97, 17.9], type: 'vinyle' },
    { niveau: 'rdc', rect: [10.46, 16.06, 13.49, 17.9], type: 'carreaux' },
    { niveau: 'rdc', rect: [0.15, 16.68, 2.3, 17.9], type: 'beton' },
    { niveau: 'ss', rect: [0.05, 0.05, 25.45, 18.0], type: 'caoutchouc' },
    { niveau: 'ss', rect: [0.15, 13.35, 14.97, 17.9], type: 'carreaux' },
  ],

  murs: [
    // rez-de-chaussée
    { id: 'r-facade', niveau: 'rdc', de: [0, 0], a: [15.14, 0], type: 'vitrine', porte: [0.55, 2.35] },
    { id: 'r-gauche', niveau: 'rdc', de: [0, 0], a: [0, 18.05], type: 'ext', teinte: 'sombre' },
    { id: 'r-fond', niveau: 'rdc', de: [0, 18.05], a: [15.14, 18.05], type: 'ext', portes: [{ de: 0.5, a: 1.4, fermee: true }] },
    { id: 'r-mitoyen', niveau: 'rdc', de: [15.14, 0], a: [15.14, 18.05], type: 'mitoyen' },
    { id: 'r-vestibule', niveau: 'rdc', de: [2.5, 0], a: [2.5, 1.92], type: 'verre', porteVerre: [0.7, 1.7] },
    { id: 'r-vestibule2', niveau: 'rdc', de: [1.34, 1.92], a: [2.5, 1.92], type: 'verre' },
    { id: 'r-escA', niveau: 'rdc', de: [1.34, 1.92], a: [1.34, 5.6], type: 'int' },
    { id: 'r-escA2', niveau: 'rdc', de: [0, 5.6], a: [1.34, 5.6], type: 'int' },
    { id: 'r-bureaux', niveau: 'rdc', de: [11.37, 0], a: [11.37, 14.77], type: 'int', teinte: 'violet',
      portes: [{ de: 2.25, a: 3.05, cote: -1, charniere: 'a' }, { de: 5.98, a: 6.78, cote: -1, charniere: 'a' }, { de: 7.02, a: 7.82, cote: -1, charniere: 'de' }, { de: 10.95, a: 11.75, cote: -1, charniere: 'de' }] },
    { id: 'r-bur1', niveau: 'rdc', de: [11.37, 3.13], a: [15.14, 3.13], type: 'int' },
    { id: 'r-bur2', niveau: 'rdc', de: [11.37, 6.9], a: [15.14, 6.9], type: 'int' },
    { id: 'r-bur3', niveau: 'rdc', de: [11.37, 10.8], a: [15.14, 10.8], type: 'int' },
    { id: 'r-bur4', niveau: 'rdc', de: [11.37, 14.77], a: [15.14, 14.77], type: 'int' },
    { id: 'r-wc', niveau: 'rdc', de: [10.4, 16.0], a: [13.55, 16.0], type: 'int', portes: [{ de: 12.55, a: 13.45, cote: 1, charniere: 'a' }] },
    { id: 'r-wc2', niveau: 'rdc', de: [10.4, 16.0], a: [10.4, 18.05], type: 'int' },
    { id: 'r-wc3', niveau: 'rdc', de: [13.55, 16.0], a: [13.55, 18.05], type: 'int' },
    { id: 'r-escB', niveau: 'rdc', de: [0, 16.62], a: [5.75, 16.62], type: 'int' },
    { id: 'r-escB2', niveau: 'rdc', de: [5.75, 16.62], a: [5.75, 18.05], type: 'int' },
    // sous-sol
    { id: 's-avant', niveau: 'ss', de: [0, 0], a: [25.5, 0], type: 'ext' },
    { id: 's-gauche', niveau: 'ss', de: [0, 0], a: [0, 18.05], type: 'ext' },
    { id: 's-fond', niveau: 'ss', de: [0, 18.05], a: [25.5, 18.05], type: 'ext' },
    { id: 's-droite', niveau: 'ss', de: [25.5, 0], a: [25.5, 18.05], type: 'ext' },
    { id: 's-mitoyen', niveau: 'ss', de: [15.14, 0], a: [15.14, 18.05], type: 'mitoyen', teinte: 'sombre', passages: [[13.0, 14.5]] },
    { id: 's-escA', niveau: 'ss', de: [1.34, 2.05], a: [1.34, 6.95], type: 'int', portes: [{ de: 6.0, a: 6.89, cote: 1, charniere: 'a' }] },   // PT-A
    { id: 's-escA2', niveau: 'ss', de: [0, 6.95], a: [1.34, 6.95], type: 'int' },
    { id: 's-escB', niveau: 'ss', de: [2.0, 16.62], a: [6.88, 16.62], type: 'int', portes: [{ de: 5.84, a: 6.76, cote: 1, charniere: 'a' }] },
    { id: 's-escB2', niveau: 'ss', de: [2.0, 16.62], a: [2.0, 18.05], type: 'int' },
    { id: 's-cabines', niveau: 'ss', de: [6.88, 14.86], a: [15.14, 14.86], type: 'int',
      portes: [{ de: 6.97, a: 7.87, cote: 1, charniere: 'de' }, { de: 9.95, a: 10.85, cote: 1, charniere: 'a' }, { de: 11.08, a: 11.98, cote: 1, charniere: 'de' }, { de: 14.02, a: 14.92, cote: 1, charniere: 'a' }] },
    { id: 's-cab0', niveau: 'ss', de: [6.88, 14.86], a: [6.88, 18.05], type: 'int' },
    { id: 's-cab1', niveau: 'ss', de: [8.83, 14.86], a: [8.83, 18.05], type: 'int' },
    { id: 's-cab2', niveau: 'ss', de: [10.95, 14.86], a: [10.95, 18.05], type: 'int' },
    { id: 's-cab3', niveau: 'ss', de: [13.0, 14.86], a: [13.0, 18.05], type: 'int' },
    { id: 's-escC', niveau: 'ss', de: [24.15, 2.0], a: [24.15, 7.1], type: 'int', portes: [{ de: 6.16, a: 7.04, cote: -1, charniere: 'a' }] },   // PT-B
    { id: 's-escC2', niveau: 'ss', de: [24.15, 7.1], a: [25.5, 7.1], type: 'int' },
    { id: 's-escD', niveau: 'ss', de: [20.35, 16.62], a: [25.5, 16.62], type: 'int', portes: [{ de: 24.4, a: 25.3, cote: 1, charniere: 'a' }] },
    { id: 's-escD2', niveau: 'ss', de: [20.35, 16.62], a: [20.35, 18.05], type: 'int' },
  ],

  /* escaliers (posés au sous-sol, du plancher du sous-sol à celui du rez-de-chaussée) : bas → haut */
  escaliers: [
    { id: 'A', bas: [0.745, 6.0], haut: [0.745, 2.05], larg: 1.15 },
    { id: 'B', bas: [5.6, 17.3], haut: [2.3, 17.3], larg: 1.18 },
    { id: 'C', bas: [24.79, 6.2], haut: [24.79, 2.1], larg: 1.1 },
    { id: 'D', bas: [23.6, 17.3], haut: [20.5, 17.3], larg: 1.18 },
  ],

  /* poteaux d'acier : sur les plans, aux mêmes endroits aux deux étages, sur la ligne du milieu du gym */
  poteaux: [{ x: 7.62, z: 6.04 }, { x: 7.62, z: 12.0 }],

  /* décor accroché aux murs ; face = direction vers laquelle il est tourné */
  decors: [
    { niveau: 'rdc', mur: 'r-gauche', type: 'tableau', x: 0.17, z: 8.1, y: 1.6, larg: 1.5, haut: 1, face: 'x+' },
    { niveau: 'rdc', mur: 'r-gauche', type: 'horloge', x: 0.17, z: 8.1, y: 2.55, larg: 0.56, haut: 0.2, face: 'x+' },
    { niveau: 'rdc', mur: 'r-gauche', type: 'minuterie', x: 0.17, z: 6.3, y: 2.35, larg: 0.8, haut: 0.24, face: 'x+' },
    { niveau: 'rdc', mur: 'r-gauche', type: 'logo', x: 0.17, z: 11.9, y: 2.45, larg: 2.6, face: 'x+' },
    { niveau: 'rdc', mur: 'r-wc', type: 'pictoWC', x: 12.15, z: 15.93, y: 1.6, face: 'z-' },
    { niveau: 'rdc', mur: 'r-facade', type: 'logo', x: 7.6, z: -0.165, y: 3.0, larg: 2.3, face: 'z-', halo: false },   // enseigne sur la rue
    { niveau: 'ss', mur: 's-mitoyen', type: 'miroir', x: 14.95, z: 8.45, y: 1.2, larg: 7.9, haut: 1.9, face: 'x-' },
    { niveau: 'ss', mur: 's-gauche', type: 'logo', x: 0.17, z: 10.3, y: 1.75, larg: 2.2, face: 'x+' },
    { niveau: 'ss', mur: 's-gauche', type: 'minuterie', x: 0.17, z: 8.2, y: 2.12, larg: 0.8, haut: 0.24, face: 'x+' },
    { niveau: 'ss', mur: 's-mitoyen', type: 'logo', x: 15.33, z: 6.2, y: 1.7, larg: 2.0, face: 'x+' },
    { niveau: 'ss', mur: 's-avant', type: 'miroir', x: 21.75, z: 0.17, y: 1.2, larg: 2.7, haut: 1.7, face: 'z+' },
    { niveau: 'ss', mur: 's-cabines', type: 'pictoWC', x: 8.33, z: 14.79, y: 1.6, face: 'z-' },
    { niveau: 'ss', mur: 's-cabines', type: 'pictoWC', x: 9.4, z: 14.79, y: 1.6, face: 'z-' },
    { niveau: 'ss', mur: 's-cabines', type: 'pictoWC', x: 12.5, z: 14.79, y: 1.6, face: 'z-' },
    { niveau: 'ss', mur: 's-cabines', type: 'pictoWC', x: 13.5, z: 14.79, y: 1.6, face: 'z-' },
  ],

  logosSol: [
    { niveau: 'rdc', x: 5.7, z: 8.6, larg: 3.6 },
    { niveau: 'ss', x: 6.8, z: 8.5, larg: 3.8 },
  ],

  /* repères écrits sur la vue en plan */
  reperes: [
    { niveau: 'rdc', texte: 'Entrée', x: 1.45, z: -1.1 },
    { niveau: 'rdc', texte: 'Escalier', x: 0.75, z: 3.8 },
    { niveau: 'rdc', texte: 'Escalier', x: 4.0, z: 17.3 },
    { niveau: 'rdc', texte: 'Autre local', x: 20.3, z: 9 },
    { niveau: 'ss', texte: 'Escalier', x: 0.75, z: 4.0 },
    { niveau: 'ss', texte: 'Escalier', x: 4.0, z: 17.3 },
    { niveau: 'ss', texte: 'Issue', x: 24.8, z: 4.2 },
    { niveau: 'ss', texte: 'Issue', x: 22.0, z: 17.3 },
  ],

  zones: [
    { id: 'accueil', niveau: 'rdc', nom: 'Accueil', rect: [0.15, 0.15, 11.31, 3.42], vue: { az: 12, el: 38 }, visite: true,
      texte: "Tu entres par le vestibule vitré, et on t'accueille au comptoir de vente : questions, rendez-vous, et tout ce qu'il te faut pour ta séance." },
    { id: 'fonctionnel', niveau: 'rdc', nom: 'Zone fonctionnelle', rect: [0.15, 4.4, 9.95, 12.72], vue: { az: 74, el: 37 }, visite: true,
      texte: "Un grand plancher libre pour les circuits et les cours en petits groupes : kettlebells, boîtes de saut, cordes ondulatoires et ballons." },
    { id: 'cardio', niveau: 'rdc', nom: 'Cardio', rect: [0.15, 12.84, 9.95, 16.56], vue: { az: 166, el: 40 }, visite: true,
      texte: "Tapis roulants, vélos à air, rameur et SkiErg, en rangée au rez-de-chaussée. Pour l'échauffement, ou pour les intervalles." },
    { id: 'bureaux', niveau: 'rdc', nom: 'Bureaux', rect: [11.37, 0.15, 15.0, 14.77], vue: { az: -74, el: 50 }, visite: true,
      texte: "Quatre bureaux fermés. C'est ici qu'on fait ton évaluation de départ, tes suivis, et qu'on bâtit ton programme." },
    { id: 'toilette', niveau: 'rdc', nom: 'Toilette', rect: [10.4, 16.0, 13.55, 17.95], vue: { az: 180, el: 58 }, visite: false,
      texte: 'Une toilette universelle, accessible en fauteuil roulant.' },
    { id: 'vestiaires', niveau: 'ss', nom: 'Vestiaires', rect: [0.15, 13.35, 14.97, 17.9], vue: { az: 172, el: 47 }, visite: true,
      texte: "En bas de l'escalier : 64 casiers et des bancs, puis quatre cabines fermées, chacune avec toilette, lavabo et douche." },
    { id: 'force', niveau: 'ss', nom: 'Force', rect: [1.55, 0.15, 14.97, 3.62], vue: { az: 6, el: 34 }, visite: true,
      texte: "Trois cages à squat et une demi-cage sur plateformes, le long du mur avant. Squat, développé couché, soulevé de terre : le coin du powerlifting." },
    { id: 'halteres', niveau: 'ss', nom: 'Haltères', rect: [1.55, 4.0, 14.97, 13.1], vue: { az: -78, el: 36 }, visite: true,
      texte: "Des haltères du plus léger au plus lourd devant un mur de miroirs, des bancs réglables, et un grand plancher libre." },
    { id: 'poulies', niveau: 'ss', nom: 'Piste et poulies', rect: [15.31, 0.15, 25.35, 16.45], vue: { az: -62, el: 40 }, visite: true,
      texte: "De l'autre côté du mur : une piste de gazon de 15 m pour le traîneau, deux stations de poulies doubles et un coin mobilité." },
  ],

  machines: [
    // Accueil (rez-de-chaussée)
    { type: 'comptoirVente', zone: 'accueil', x: 7.6, z: 1.5, rot: 0, long: 4.6 },
    { type: 'presentoir', zone: 'accueil', x: 10.98, z: 1.2, rot: -90, long: 1.9 },
    { type: 'plante', zone: 'accueil', x: 2.15, z: 0.5, decor: true },
    { type: 'plante', zone: 'accueil', x: 3.05, z: 2.95, decor: true },
    // Zone fonctionnelle
    { type: 'cordes', zone: 'fonctionnel', x: 0.4, z: 6.5, rot: 90 },
    { type: 'kettlebells', zone: 'fonctionnel', x: 0.52, z: 8.3, rot: 90 },
    { type: 'medecine', zone: 'fonctionnel', x: 0.55, z: 10.7, rot: 90 },
    { type: 'boites', zone: 'fonctionnel', x: 3.4, z: 11.4, rot: 20 },
    { type: 'bosu', zone: 'fonctionnel', x: 4.3, z: 5.3, rot: 0 },
    { type: 'matelas', zone: 'fonctionnel', x: 9.1, z: 5.6, rot: 0 },
    // Cardio, en rangée face à la rue
    { type: 'tapis', zone: 'cardio', x: 2.0, z: 14.65, rot: 180 },
    { type: 'tapis', zone: 'cardio', x: 3.1, z: 14.65, rot: 180 },
    { type: 'velo', zone: 'cardio', x: 4.3, z: 14.6, rot: 180 },
    { type: 'velo', zone: 'cardio', x: 5.15, z: 14.6, rot: 180 },
    { type: 'rameur', zone: 'cardio', x: 6.4, z: 14.5, rot: 180 },
    { type: 'skierg', zone: 'cardio', x: 7.75, z: 14.9, rot: 180 },
    // Bureaux
    { type: 'bureau', zone: 'bureaux', x: 13.95, z: 1.6, rot: 90 },
    { type: 'chaise', zone: 'bureaux', x: 12.45, z: 1.1, rot: 90, decor: true },
    { type: 'chaise', zone: 'bureaux', x: 12.45, z: 2.1, rot: 90, decor: true },
    { type: 'table', zone: 'bureaux', x: 13.2, z: 5.0, rot: 0 },
    { type: 'etageres', zone: 'bureaux', x: 14.74, z: 5.0, rot: -90 },
    { type: 'bureau', zone: 'bureaux', x: 13.95, z: 8.85, rot: 90 },
    { type: 'chaise', zone: 'bureaux', x: 12.45, z: 8.85, rot: 90, decor: true },
    { type: 'bureau', zone: 'bureaux', x: 13.95, z: 12.8, rot: 90 },
    { type: 'chaise', zone: 'bureaux', x: 12.45, z: 12.3, rot: 90, decor: true },
    { type: 'chaise', zone: 'bureaux', x: 12.45, z: 13.3, rot: 90, decor: true },
    // Toilette universelle
    { type: 'toilette', zone: 'toilette', x: 10.95, z: 17.55, rot: 180, pmr: true },
    { type: 'lavabo', zone: 'toilette', x: 12.9, z: 17.62, rot: 180 },
    // Vestiaires (sous-sol) : 20 + 22 + 22 casiers, bancs, quatre cabines toilette-lavabo-douche
    { type: 'casiers', zone: 'vestiaires', x: 0.42, z: 15.75, rot: 90, long: 4.1, colonnes: 10, rangees: 2 },
    { type: 'banquette', zone: 'vestiaires', x: 0.9, z: 15.75, rot: 90, long: 3.4 },
    { type: 'casiers', zone: 'vestiaires', x: 3.85, z: 13.8, rot: 0, long: 3.5, colonnes: 11, rangees: 2 },
    { type: 'banquette', zone: 'vestiaires', x: 3.85, z: 14.33, rot: 0, long: 3.1 },
    { type: 'casiers', zone: 'vestiaires', x: 3.85, z: 16.37, rot: 180, long: 3.5, colonnes: 11, rangees: 2 },
    { type: 'banquette', zone: 'vestiaires', x: 3.85, z: 15.84, rot: 180, long: 3.1 },
    { type: 'lavabo', zone: 'vestiaires', x: 8.32, z: 15.13, rot: 0 },
    { type: 'toilette', zone: 'vestiaires', x: 8.47, z: 16.1, rot: -90 },
    { type: 'douche', zone: 'vestiaires', x: 8.3, z: 17.4, rot: 180 },
    { type: 'lavabo', zone: 'vestiaires', x: 9.36, z: 15.13, rot: 0 },
    { type: 'toilette', zone: 'vestiaires', x: 9.19, z: 16.1, rot: 90 },
    { type: 'douche', zone: 'vestiaires', x: 9.36, z: 17.4, rot: 180 },
    { type: 'lavabo', zone: 'vestiaires', x: 12.5, z: 15.13, rot: 0 },
    { type: 'toilette', zone: 'vestiaires', x: 12.64, z: 16.1, rot: -90 },
    { type: 'douche', zone: 'vestiaires', x: 12.47, z: 17.4, rot: 180 },
    { type: 'lavabo', zone: 'vestiaires', x: 13.52, z: 15.13, rot: 0 },
    { type: 'toilette', zone: 'vestiaires', x: 13.33, z: 16.1, rot: 90 },
    { type: 'douche', zone: 'vestiaires', x: 13.53, z: 17.4, rot: 180 },
    // Force, le long du mur avant
    { type: 'rack', zone: 'force', x: 3.4, z: 1.25, rot: 0, disques: ['rouge', 'noir'] },
    { type: 'rack', zone: 'force', x: 6.1, z: 1.25, rot: 0, disques: ['bleu'] },
    { type: 'rack', zone: 'force', x: 8.8, z: 1.25, rot: 0, disques: ['jaune', 'vert'] },
    { type: 'rack', zone: 'force', x: 11.5, z: 1.25, rot: 0, demi: true, disques: ['rouge'] },
    { type: 'disques', zone: 'force', x: 13.75, z: 1.4, rot: 0 },
    // Haltères, devant le mur de miroirs
    { type: 'halteres', zone: 'halteres', x: 14.5, z: 6.4, rot: -90, long: 2.4 },
    { type: 'halteres', zone: 'halteres', x: 14.5, z: 9.4, rot: -90, long: 2.4, lourd: true },
    { type: 'banc', zone: 'halteres', x: 12.2, z: 5.6, rot: 90, angle: 30 },
    { type: 'banc', zone: 'halteres', x: 12.2, z: 7.9, rot: 90, angle: 0 },
    { type: 'banc', zone: 'halteres', x: 12.2, z: 10.2, rot: 90, angle: 60 },
    { type: 'matelas', zone: 'halteres', x: 2.4, z: 12.2, rot: 0 },
    // Piste et poulies (sous-sol, de l'autre côté du mur mitoyen)
    { type: 'gazon', zone: 'poulies', x: 16.75, z: 8.45, rot: 90, long: 14.8, larg: 2.0 },
    { type: 'traineau', zone: 'poulies', x: 16.75, z: 2.2, rot: 0 },
    { type: 'cordes', zone: 'poulies', x: 16.75, z: 16.25, rot: 180 },
    { type: 'poulie', zone: 'poulies', x: 24.78, z: 9.6, rot: -90 },
    { type: 'poulie', zone: 'poulies', x: 24.78, z: 13.2, rot: -90 },
    { type: 'banc', zone: 'poulies', x: 22.9, z: 11.4, rot: 90, angle: 0 },
    { type: 'matelas', zone: 'poulies', x: 20.7, z: 1.7, rot: 0 },
    { type: 'matelas', zone: 'poulies', x: 22.0, z: 1.7, rot: 0 },
    { type: 'etageres', zone: 'poulies', x: 19.2, z: 0.48, rot: 0 },
    { type: 'medecine', zone: 'poulies', x: 23.45, z: 0.62, rot: 0 },
  ],

  /* textes des fiches ; pluriel : quand la zone en a plusieurs */
  types: {
    comptoirVente: { nom: 'Comptoir de vente', texte: "On t'y accueille, on répond à tes questions et on prend tes rendez-vous.", tags: ['Accueil'] },
    presentoir: { nom: 'Présentoir', texte: 'Les produits en vente au comptoir.', tags: ['Accueil'] },
    plante: { nom: 'Plante', texte: '', tags: [] },
    casiers: { nom: 'Casiers', pluriel: 'Rangées de casiers', texte: 'Des casiers fermés pour ton sac, ton manteau et tes clés : 64 en tout.', tags: ['Vestiaires'] },
    banquette: { nom: 'Banc', pluriel: 'Bancs', texte: 'Pour te changer et lacer tes souliers.', tags: ['Vestiaires'] },
    douche: { nom: 'Douche', pluriel: 'Douches', texte: 'Une douche dans chaque cabine fermée, avec la toilette et le lavabo.', tags: ['Vestiaires'] },
    tapis: { nom: 'Tapis roulant', pluriel: 'Tapis roulants', texte: "Marche inclinée, course ou sprints : l'échauffement classique.", tags: ['Cardio'] },
    velo: { nom: 'Vélo à air', pluriel: 'Vélos à air', texte: 'Plus tu pousses fort, plus il résiste. Bras et jambes travaillent ensemble.', tags: ['Cardio', 'HIIT'] },
    rameur: { nom: 'Rameur', texte: 'Jambes, dos et bras dans un seul mouvement, sans impact.', tags: ['Cardio', 'Tout le corps'] },
    skierg: { nom: 'SkiErg', texte: 'Le mouvement du ski de fond, debout : bras, tronc et cardio.', tags: ['Cardio', 'Haut du corps'] },
    gazon: { nom: 'Piste de gazon', texte: 'Quinze mètres de gazon synthétique pour le traîneau, les déplacements et les sprints courts.', tags: ['Fonctionnel'] },
    traineau: { nom: 'Traîneau', texte: "On le pousse, on le tire : de la puissance dans les jambes, sans impact sur les articulations.", tags: ['Puissance', 'Jambes'] },
    cordes: { nom: 'Cordes ondulatoires', texte: 'Des vagues, le plus vite possible, 30 secondes à la fois.', tags: ['HIIT', 'Épaules'] },
    kettlebells: { nom: 'Kettlebells', texte: 'Swings, goblet squats et get-ups, du plus léger au plus lourd.', tags: ['Fonctionnel'] },
    boites: { nom: 'Boîtes de saut', texte: 'En mousse, pour les sauts, les step-ups et les exercices pieds surélevés.', tags: ['Pliométrie'] },
    bosu: { nom: 'Ballons BOSU', texte: "Pour l'équilibre et la stabilité des chevilles.", tags: ['Équilibre'] },
    halteres: { nom: "Support d'haltères", pluriel: "Supports d'haltères", texte: 'Des haltères en paires, du plus léger au plus lourd.', tags: ['Musculation'] },
    banc: { nom: 'Banc réglable', pluriel: 'Bancs réglables', texte: 'À plat, incliné ou presque droit : développés, rangées et plus encore.', tags: ['Musculation'] },
    medecine: { nom: 'Ballons lestés', texte: 'Lancers au mur, au sol et rotations.', tags: ['Puissance', 'Tronc'] },
    matelas: { nom: "Tapis d'exercice", pluriel: "Tapis d'exercice", texte: 'Pour les abdos, les étirements et la mobilité, avec des rouleaux de mousse.', tags: ['Mobilité'] },
    rack: { nom: 'Cage à squat', pluriel: 'Cages à squat', texte: 'Barre olympique, crochets et barres de sécurité : squat et développé couché en toute sécurité.', tags: ['Force', 'Powerlifting'] },
    demi: { nom: 'Demi-cage', texte: 'Plus ouverte que la cage, avec les mêmes crochets et barres de sécurité.', tags: ['Force', 'Powerlifting'] },
    disques: { nom: 'Support à disques', texte: 'Des disques de couleur : un poids par couleur, faciles à repérer.', tags: ['Force'] },
    poulie: { nom: 'Station de poulies', pluriel: 'Stations de poulies', texte: 'Deux colonnes de poids et des poulies réglables à toutes les hauteurs.', tags: ['Musculation', 'Polyvalent'] },
    table: { nom: "Table d'évaluation", texte: "Pour ton évaluation de départ, les étirements assistés et la mobilité.", tags: ['Évaluation'] },
    bureau: { nom: 'Bureau', pluriel: 'Bureaux', texte: 'Là où ton coach prépare ton programme et fait tes suivis.', tags: ['Coachs'] },
    chaise: { nom: 'Chaise', pluriel: 'Chaises', texte: '', tags: [] },
    etageres: { nom: 'Rangement', texte: 'Rouleaux de mousse, élastiques et petit matériel.', tags: ['Mobilité'] },
    toilette: { nom: 'Toilette', pluriel: 'Toilettes', texte: '', tags: [] },
    lavabo: { nom: 'Lavabo', pluriel: 'Lavabos', texte: '', tags: [] },
  },
};
