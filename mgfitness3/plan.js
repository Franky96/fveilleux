/* MGFitness — plan de la salle (PROVISOIRE)
   Le placement est extrapolé d'une photo de la salle, en attendant les vrais plans.
   Quand les plans arriveront, il suffit de corriger ce fichier : gym3d.js dessine tout à partir de ces données.

   Repère, en mètres, vu de haut :
     x de -5,5 (mur de gauche, en entrant) à 5,5 (mur de droite) ;
     z de 9 (vitrine et porte d'entrée) à -9 (mur noir du fond), puis -12 (fond des pièces arrière).
   rot : en degrés, la direction où « regarde » l'appareil (0 = vers l'entrée, 90 = vers la droite,
         -90 = vers la gauche, 180 = vers le fond).
   vue des zones : az = angle autour de la zone (0 = caméra du côté de l'entrée, 90 = du côté droit),
                   el = hauteur de la caméra en degrés au-dessus de l'horizon. */
window.MGF_PLAN = {
  provisoire: true,
  salle: { x0: -5.5, x1: 5.5, z0: -12, z1: 9, zFond: -9, hauteur: 3 },

  murs: [
    { id: 'avant', de: [-5.5, 9], a: [5.5, 9], type: 'vitrine', porte: [-4.6, -3.5] },
    { id: 'gauche', de: [-5.5, -12], a: [-5.5, 9] },
    { id: 'droite', de: [5.5, -12], a: [5.5, 9] },
    { id: 'arriere', de: [-5.5, -12], a: [5.5, -12] },
    { id: 'fond', de: [-5.5, -9], a: [5.5, -9], type: 'accent', ouvertures: [[-4.6, -3.7], [-0.35, 0.95]] },
    { id: 'cloison', de: [-2.5, -12], a: [-2.5, -9] },
  ],

  /* décor accroché aux murs ; face = direction vers laquelle il est tourné */
  decors: [
    { type: 'miroir', mur: 'gauche', x: -5.41, z: -0.95, y: 1.25, larg: 10.5, haut: 2, face: 'x+' },
    { type: 'minuterie', mur: 'gauche', x: -5.41, z: -0.95, y: 2.6, larg: 0.8, haut: 0.24, face: 'x+' },
    { type: 'miroir', mur: 'droite', x: 5.41, z: -0.9, y: 1.25, larg: 1.3, haut: 1.9, face: 'x-' },
    { type: 'miroir', mur: 'droite', x: 5.41, z: -3.6, y: 1.25, larg: 1.3, haut: 1.9, face: 'x-' },
    { type: 'tableau', mur: 'droite', x: 5.41, z: 2.65, y: 1.55, larg: 1.5, haut: 1, face: 'x-' },
    { type: 'horloge', mur: 'droite', x: 5.41, z: 2.65, y: 2.5, larg: 0.56, haut: 0.2, face: 'x-' },
    { type: 'logo', mur: 'fond', x: 0.3, z: -8.91, y: 2.6, larg: 2.1, face: 'z+' },
    { type: 'porteGrange', mur: 'fond', x: 1.65, z: -8.86, y: 1.1, larg: 1.4, haut: 2.15, face: 'z+', rail: [-0.45, 2.75] },
    { type: 'porteWC', mur: 'fond', x: -4.15, z: -9, larg: 0.9, haut: 2.05, face: 'z+' },
  ],

  sol: {
    logo: { x: 0.55, z: -2.35, larg: 3.4 },   // logo peint au sol, au milieu de la salle
  },

  zones: [
    { id: 'accueil', nom: 'Accueil', rect: [-5.5, 5.8, -1, 9], vue: { az: 140, el: 40 }, visite: true,
      texte: "On t'accueille au comptoir, tu laisses tes affaires dans un casier et tu changes de souliers sur le banc. Ensuite, place à l'entraînement." },
    { id: 'cardio', nom: 'Cardio', rect: [-0.1, 6, 5.5, 9], vue: { az: 205, el: 34 }, visite: true,
      texte: "Tapis roulants, vélos à air, rameur et SkiErg, alignés face aux vitrines. Pour l'échauffement, ou pour les intervalles qui font mal (dans le bon sens)." },
    { id: 'fonctionnel', nom: 'Zone fonctionnelle', rect: [-1.6, 1.6, 5.5, 5.8], vue: { az: 250, el: 36 }, visite: true,
      texte: "Une piste de gazon pour pousser le traîneau, des cordes ondulatoires, des kettlebells et des boîtes de saut. C'est ici que se passent les circuits et les boot camps." },
    { id: 'halteres', nom: 'Haltères', rect: [-5.5, -6.3, -1.8, 3.4], vue: { az: 68, el: 32 }, visite: true,
      texte: "Des haltères rangés du plus léger au plus lourd, des bancs réglables et un grand mur de miroirs pour soigner ta technique." },
    { id: 'force', nom: 'Force', rect: [1.6, -6.3, 5.5, 1.7], vue: { az: -68, el: 32 }, visite: true,
      texte: "Trois cages à squat sur plateformes, des barres olympiques et des disques de couleur. Squat, développé couché, soulevé de terre : le coin du powerlifting." },
    { id: 'poulies', nom: 'Poulies', rect: [-5.5, -9, 5.5, -6.4], vue: { az: 12, el: 30 }, visite: true,
      texte: "Deux stations de poulies doubles devant le mur noir, pour travailler chaque muscle sous tous les angles." },
    { id: 'bureau', nom: 'Bureau des coachs', rect: [-2.5, -12, 5.5, -9], vue: { az: 6, el: 52 }, visite: true,
      texte: "Derrière la porte violette, le bureau des coachs. C'est ici qu'on fait ton évaluation de départ et qu'on bâtit ton programme." },
    { id: 'toilettes', nom: 'Toilettes', rect: [-5.5, -12, -2.5, -9], vue: { az: 24, el: 56 }, visite: false,
      texte: "Toilettes et lavabo, au fond à gauche." },
  ],

  machines: [
    // Accueil
    { type: 'casiers', zone: 'accueil', x: -5.25, z: 7.15, rot: 90, long: 2.3 },
    { type: 'banquette', zone: 'accueil', x: -4.5, z: 7.15, rot: 90 },
    { type: 'comptoir', zone: 'accueil', x: -1.85, z: 7.2, rot: -90 },
    // Cardio, face aux vitrines
    { type: 'tapis', zone: 'cardio', x: 0.55, z: 7.7, rot: 0 },
    { type: 'tapis', zone: 'cardio', x: 1.6, z: 7.7, rot: 0 },
    { type: 'velo', zone: 'cardio', x: 2.65, z: 7.9, rot: 0 },
    { type: 'velo', zone: 'cardio', x: 3.4, z: 7.9, rot: 0 },
    { type: 'rameur', zone: 'cardio', x: 4.2, z: 7.55, rot: 0 },
    { type: 'skierg', zone: 'cardio', x: 5.0, z: 8.1, rot: 0 },
    // Zone fonctionnelle
    { type: 'gazon', zone: 'fonctionnel', x: 2.05, z: 4.2, rot: 0, long: 6.6, larg: 2.2 },
    { type: 'traineau', zone: 'fonctionnel', x: -0.45, z: 4.2, rot: 90 },
    { type: 'cordes', zone: 'fonctionnel', x: 5.36, z: 4.2, rot: -90 },
    { type: 'kettlebells', zone: 'fonctionnel', x: 5.15, z: 2.35, rot: -90 },
    { type: 'boites', zone: 'fonctionnel', x: 2.5, z: 2.4, rot: 15 },
    { type: 'bosu', zone: 'fonctionnel', x: 3.75, z: 2.3, rot: 0 },
    // Haltères, le long du mur de miroirs
    { type: 'halteres', zone: 'halteres', x: -5.05, z: 1.9, rot: 90, long: 2.4 },
    { type: 'halteres', zone: 'halteres', x: -5.05, z: -0.9, rot: 90, long: 2.4, lourd: true },
    { type: 'medecine', zone: 'halteres', x: -5.0, z: -3.3, rot: 90 },
    { type: 'matelas', zone: 'halteres', x: -4.95, z: -5.1, rot: 90 },
    { type: 'banc', zone: 'halteres', x: -2.75, z: 1.9, rot: -90, angle: 30 },
    { type: 'banc', zone: 'halteres', x: -2.75, z: -0.1, rot: -90, angle: 0 },
    { type: 'banc', zone: 'halteres', x: -2.75, z: -2.1, rot: -90, angle: 60 },
    // Force, le long du mur de droite
    { type: 'rack', zone: 'force', x: 4.6, z: 0.45, rot: -90, disques: ['rouge', 'noir'] },
    { type: 'rack', zone: 'force', x: 4.6, z: -2.25, rot: -90, demi: true, disques: ['bleu'] },
    { type: 'rack', zone: 'force', x: 4.6, z: -4.95, rot: -90, disques: ['jaune', 'vert'] },
    { type: 'disques', zone: 'force', x: 2.2, z: -5.4, rot: 0 },
    // Poulies, de chaque côté de la porte violette
    { type: 'poulie', zone: 'poulies', x: -2.3, z: -8.4, rot: 0 },
    { type: 'poulie', zone: 'poulies', x: 3.3, z: -8.4, rot: 0 },
    // Bureau des coachs (pièce du fond)
    { type: 'table', zone: 'bureau', x: 0.6, z: -10.55, rot: 90 },
    { type: 'bureau', zone: 'bureau', x: 3.6, z: -11.45, rot: 0 },
    { type: 'etageres', zone: 'bureau', x: 5.2, z: -10.5, rot: -90 },
    // Toilettes
    { type: 'toilette', zone: 'toilettes', x: -5.15, z: -11.2, rot: 90 },
    { type: 'lavabo', zone: 'toilettes', x: -3.2, z: -11.72, rot: 0 },
  ],

  /* textes des fiches ; pluriel : quand la zone en a plusieurs */
  types: {
    casiers: { nom: 'Casiers', texte: 'Un casier pour ton sac, ton manteau et tes clés.', tags: ['Accueil'] },
    banquette: { nom: 'Banc', texte: 'Pour changer de souliers avant la séance.', tags: ['Accueil'] },
    comptoir: { nom: "Comptoir d'accueil", texte: "On t'y accueille, on prend tes rendez-vous et on répond à tes questions.", tags: ['Accueil'] },
    tapis: { nom: 'Tapis roulant', pluriel: 'Tapis roulants', texte: "Marche inclinée, course ou sprints : l'échauffement classique.", tags: ['Cardio'] },
    velo: { nom: 'Vélo à air', pluriel: 'Vélos à air', texte: 'Plus tu pousses fort, plus il résiste. Bras et jambes travaillent ensemble.', tags: ['Cardio', 'HIIT'] },
    rameur: { nom: 'Rameur', texte: 'Jambes, dos et bras dans un seul mouvement, sans impact.', tags: ['Cardio', 'Tout le corps'] },
    skierg: { nom: 'SkiErg', texte: 'Le mouvement du ski de fond, debout : bras, tronc et cardio.', tags: ['Cardio', 'Haut du corps'] },
    gazon: { nom: 'Piste de gazon', texte: 'Du gazon synthétique pour le traîneau, les déplacements et les sprints courts.', tags: ['Fonctionnel'] },
    traineau: { nom: 'Traîneau', texte: "On le pousse, on le tire : de la puissance dans les jambes, sans impact sur les articulations.", tags: ['Puissance', 'Jambes'] },
    cordes: { nom: 'Cordes ondulatoires', texte: 'Des vagues, le plus vite possible, 30 secondes à la fois.', tags: ['HIIT', 'Épaules'] },
    kettlebells: { nom: 'Kettlebells', texte: 'Swings, goblet squats et get-ups, du plus léger au plus lourd.', tags: ['Fonctionnel'] },
    boites: { nom: 'Boîtes de saut', texte: 'En mousse, pour les sauts, les step-ups et les exercices pieds surélevés.', tags: ['Pliométrie'] },
    bosu: { nom: 'Ballons BOSU', texte: "Pour l'équilibre et la stabilité des chevilles.", tags: ['Équilibre'] },
    halteres: { nom: "Support d'haltères", pluriel: "Supports d'haltères", texte: 'Des haltères en paires, du plus léger au plus lourd.', tags: ['Musculation'] },
    banc: { nom: 'Banc réglable', pluriel: 'Bancs réglables', texte: 'À plat, incliné ou presque droit : développés, rangées et plus encore.', tags: ['Musculation'] },
    medecine: { nom: 'Ballons lestés', texte: 'Lancers au mur, au sol et rotations.', tags: ['Puissance', 'Tronc'] },
    matelas: { nom: "Tapis d'exercice", texte: 'Pour les abdos, les étirements et la mobilité.', tags: ['Mobilité'] },
    rack: { nom: 'Cage à squat', pluriel: 'Cages à squat', texte: 'Barre olympique, crochets et barres de sécurité : squat et développé couché en toute sécurité.', tags: ['Force', 'Powerlifting'] },
    demi: { nom: 'Demi-cage', texte: 'Plus ouverte que la cage, avec les mêmes crochets et barres de sécurité.', tags: ['Force', 'Powerlifting'] },
    disques: { nom: 'Support à disques', texte: 'Des disques de couleur : un poids par couleur, faciles à repérer.', tags: ['Force'] },
    poulie: { nom: 'Station de poulies', pluriel: 'Stations de poulies', texte: 'Deux colonnes de poids et des poulies réglables à toutes les hauteurs.', tags: ['Musculation', 'Polyvalent'] },
    table: { nom: "Table d'évaluation", texte: "Pour ton évaluation de départ, les étirements assistés et la mobilité.", tags: ['Évaluation'] },
    bureau: { nom: 'Bureau', texte: 'Là où ton coach prépare ton programme.', tags: ['Coachs'] },
    etageres: { nom: 'Rangement', texte: 'Rouleaux de mousse, élastiques et petit matériel.', tags: ['Mobilité'] },
    toilette: { nom: 'Toilette', texte: '', tags: [] },
    lavabo: { nom: 'Lavabo', texte: '', tags: [] },
  },
};
