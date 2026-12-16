// Stratégies de hockey (hockey.html#strategies, 16 décembre 2026) : liste à gauche, glace verticale à droite,
// avec une animation pour les stratégies qui en ont une (`scene`). Sources : les articles « Hockey Systems »
// de Blue Seat Blogs, plus quelques sites d'entraîneurs (champ `src` de chaque stratégie).
// Coordonnées des scènes, en pieds : x de -42,5 (gauche) à 42,5 (droite), y de -100 (notre bout) à 100 ;
// notre équipe attaque vers le haut (ligne des buts adverse à y = 89, lignes bleues à ±25).

const BSB = 'https://blueseatblogs.com/';
const S = {
  echec: BSB + '2011/09/26/complete-idiots-guide-to-hockey-systems-pt-1/',
  olymp: BSB + '2014/02/18/olympic-hockey-systems/',
  trappe: BSB + '2012/03/28/is-the-era-of-the-neutral-zone-trap-coming-to-an-end/',
  quinn: BSB + '2018/10/05/david-quinns-forechecking-system-an-aggressive-passive-hybrid/',
  t: BSB + '2012/02/14/new-tactics-could-help-boost-rangers-offense/',
  poss: BSB + '2011/10/04/complete-idiots-guide-to-hockey-systems-pt-2/',
  rush: BSB + '2015/03/31/shots-off-rush-offense-pushing-rangers-sh-higher/',
  deux1: BSB + '2012/01/04/hockey-tactics-executing-2-on-1s/',
  sortie: BSB + '2014/01/20/advanced-systems/',
  contre: BSB + '2014/10/21/neutral-zone-counters/',
  repli: BSB + '2016/12/20/backchecking-still-key-rangers-success/',
  dz: BSB + '2013/02/19/hockey-systems-101-defensive-zone-strategies/',
  zones: BSB + '2013/05/08/understanding-defensive-zone-coverage/',
  go: BSB + '2013/05/10/why-defensemen-slide-on-2-on-1s/',
  front: BSB + '2013/11/25/rangers-tweak-defensive-strategy-for-talbot/',
  ligne: BSB + '2019/10/11/ny-rangers-continue-to-give-up-the-blue-line-on-opposing-rushes-by-design/',
  an: BSB + '2011/10/11/complete-idiots-guide-to-hockey-systems-special-teams/',
  an131: BSB + '2013/11/04/rangers-1-3-1-power-play-system-succeeding/',
  dn: BSB + '2011/10/24/penalty-kill/',
  dnAgr: BSB + '2015/01/27/nashs-aggressiveness-on-penalty-kill-a-double-edged-sword/',
  mej: BSB + '2011/08/10/the-keys-to-improving/',
  swing: 'https://weisstechhockey.com/?p=1221',
  charn: 'https://icehockeysystems.com/node/2786556',
  regr: 'https://v2.hockeyshare.com/blog/basic-neutral-zone-regroup-options',
  bh: 'https://members.thecoachessite.com/article/why-the-best-offenses-use-the-low-to-high-cycle',
  filet: 'https://www.icehockeysystems.com/print/standard/32646',
  dn13: 'https://members.thecoachessite.com/article/defending-the-neutral-zone-on-the-penalty-kill-1-3-passive-approach',
  losRet: 'https://hockeysarsenal.substack.com/p/penalty-kill-nz-retreating-diamond',
  tt: 'https://www.nhl.com/news/overtime-approach-no-longer-run-and-gun-295721154',
  six: 'https://en.wikipedia.org/wiki/Extra_attacker',
  sixMej: 'https://members.thecoachessite.com/article/7-face-off-strategies-nhl-teams-use-when-they-pull-the-goalie',
};
const nomSource = u => u.startsWith(BSB) ? 'Blue Seat Blogs' : new URL(u).hostname.replace(/^www\.|^members\.|^v2\./, '');

export const CATEGORIES = [
  ['echec', 'Échec avant et trappes'],
  ['attaque', 'Attaque et possession'],
  ['sortie', 'Sorties de zone'],
  ['neutre', 'Zone neutre'],
  ['repli', 'Repli défensif'],
  ['defense', 'Zone défensive'],
  ['an', 'Avantage numérique'],
  ['dn', 'Désavantage numérique'],
  ['special', 'Situations spéciales'],
];

// ---------- les trois scènes animées (à confirmer avant de faire les autres) ----------
// acteurs : camp n (nous), a (adversaires) ; pts : [t, x, y] ; rondelle : [t, x, y] ou [t, 'ID'] (portée par ce joueur)
const SCENE_212 = {
  duree: 7.4, zone: 'haut',
  acteurs: {
    F1: { camp: 'n', pts: [[0, -10, 40], [1.4, -24, 80], [2.6, -17, 89], [3.4, -7, 91], [5, -10, 84], [7.4, -9, 82]] },
    F2: { camp: 'n', pts: [[0, 12, 38], [1.8, 20, 72], [3.2, 17, 89], [4, 14, 90], [5.4, 9, 84], [7.4, 8, 83]] },
    F3: { camp: 'n', pts: [[0, 0, 22], [2, 0, 52], [3.6, 6, 60], [4.6, 6, 63], [7.4, 4, 64]] },
    D1: { camp: 'n', pts: [[0, -20, 22], [2.4, -18, 30], [4.4, -6, 32], [7.4, -6, 34]] },
    D2: { camp: 'n', pts: [[0, 20, 22], [2.2, 24, 34], [3.8, 34, 60], [4.3, 37, 65], [5.4, 33, 62], [7.4, 30, 58]] },
    X1: { camp: 'a', pts: [[0, -8, 80], [1.5, -29, 88], [2.6, -14, 96], [3.4, 8, 96], [4.2, 13, 94], [7.4, 12, 90]] },
    X2: { camp: 'a', pts: [[0, 15, 75], [2.5, 12, 84], [4.4, 6, 80], [5.4, 3, 82], [7.4, 2, 84]] },
    X3: { camp: 'a', pts: [[0, -25, 55], [2.5, -30, 66], [5, -20, 70], [7.4, -16, 72]] },
    X4: { camp: 'a', pts: [[0, 25, 55], [3, 30, 54], [4.4, 28, 58], [6, 22, 64], [7.4, 19, 68]] },
    X5: { camp: 'a', pts: [[0, 0, 50], [3, -6, 56], [5, 14, 70], [7.4, 13, 72]] },
    G: { camp: 'ga', pts: [[0, 0, 87]] },
  },
  rondelle: [[0, 'F3'], [0.15, 'F3'], [1.3, -31, 90], [1.5, 'X1'], [3.4, 'X1'], [4.3, 'D2'], [4.6, 'D2'], [5.1, 'F3'], [5.35, 'F3'], [5.75, 0, 89.5]],
  but: 5.75,
  etapes: [
    [0, 'F3 dégage la rondelle dans le coin ; F1 part aussitôt en chasse.'],
    [1.5, 'F1 arrive du côté fort et pousse le défenseur derrière son filet.'],
    [2.6, 'F2 surgit de l\'autre côté et lui coupe la sortie : deux joueurs sur la rondelle.'],
    [3.4, 'Pressé, le défenseur contourne la rondelle le long de la bande.'],
    [4.3, 'D2 pinche à la bande, l\'intercepte et garde la rondelle dans la zone.'],
    [5.1, 'F3, resté au haut de l\'enclave, reçoit la passe et tire.'],
  ],
};

const SCENE_ROUE = {
  duree: 6.8, zone: 'bas',
  acteurs: {
    D1: { camp: 'n', pts: [[0, 18, -55], [1.2, 30, -84], [1.9, 17, -94], [2.4, 0, -97], [2.9, -18, -93], [3.6, -30, -72], [4.4, -29, -46], [6.8, -24, -20]] },
    D2: { camp: 'n', pts: [[0, -12, -60], [1.5, -4, -80], [6.8, -6, -78]] },
    F1: { camp: 'n', pts: [[0, 6, -32], [1.6, 10, -66], [3, -10, -72], [4.2, -22, -52], [6.8, -14, -12]] },
    F2: { camp: 'n', pts: [[0, -4, -44], [1.6, 0, -56], [3.4, 2, -38], [4.6, 0, -16], [6.8, -2, 22]] },
    F3: { camp: 'n', pts: [[0, -30, -30], [2.4, -37, -50], [4.4, -37, -30], [6.8, -32, 4]] },
    X1: { camp: 'a', pts: [[0, 20, -24], [1.6, 29, -78], [2.3, 26, -91], [2.9, 14, -94], [4, 4, -86], [6.8, 2, -60]] },
    X2: { camp: 'a', pts: [[0, -14, -18], [2.5, -14, -44], [3.8, -12, -46], [6.8, -16, -30]] },
    X3: { camp: 'a', pts: [[0, 6, 2], [3, 10, -18], [5, 9, -6], [6.8, 7, 8]] },
    X4: { camp: 'a', pts: [[0, -20, 22], [4, -18, 10], [6.8, -12, 20]] },
    X5: { camp: 'a', pts: [[0, 22, 20], [4, 18, 8], [6.8, 12, 18]] },
    G: { camp: 'gn', pts: [[0, 0, -87]] },
  },
  rondelle: [[0, 26, -12], [1.05, 33, -86], [1.25, 'D1'], [4.4, 'D1'], [4.85, 'F2'], [6.8, 'F2']],
  etapes: [
    [0, 'L\'adversaire dégage la rondelle dans notre coin, son ailier X1 la poursuit.'],
    [1.2, 'D1 la récupère avec un pas d\'avance sur l\'échec avant.'],
    [1.9, 'Plutôt que de passer tout de suite, D1 contourne le filet en le frôlant : le filet sert d\'écran à X1.'],
    [2.9, 'D2 garde le devant du filet, F1 vient en appui, F3 se tient à la bande en option.'],
    [4.4, 'Passe à F2, qui monte par le centre avec de la vitesse.'],
  ],
};

const SCENE_131 = {
  duree: 6.4, zone: 'haut',
  acteurs: {
    QB: { camp: 'n', pts: [[0, 0, 31], [3, 3, 32], [6.4, 2, 32]] },
    Fd: { camp: 'n', pts: [[0, 33, 59], [6.4, 33, 59]] },
    Fg: { camp: 'n', pts: [[0, -33, 59], [3.4, -31, 61], [6.4, -31, 61]] },
    E: { camp: 'n', pts: [[0, 0, 64], [2, 3, 65], [2.7, 0, 63], [6.4, 0, 63]] },
    Fi: { camp: 'n', pts: [[0, -2, 82], [1.6, 9, 87], [2.4, 8, 86], [3.5, -4, 82], [6.4, -4, 82]] },
    X1: { camp: 'a', pts: [[0, -11, 55], [1, -4, 59], [2.2, -6, 60], [3, -5, 62], [3.7, -15, 60], [6.4, -15, 60]] },
    X2: { camp: 'a', pts: [[0, 11, 55], [1, 23, 58], [2.2, 12, 61], [3, 6, 63], [6.4, 6, 63]] },
    X3: { camp: 'a', pts: [[0, -9, 76], [1, -4, 79], [2.2, -3, 80], [3, -7, 76], [3.8, -11, 78], [6.4, -11, 78]] },
    X4: { camp: 'a', pts: [[0, 9, 76], [1.1, 14, 79], [2.2, 13, 84], [3, 6, 78], [6.4, 5, 80]] },
    G: { camp: 'ga', pts: [[0, 0, 87.5]] },
  },
  rondelle: [[0, 'QB'], [0.3, 'QB'], [0.85, 'Fd'], [1.6, 'Fd'], [2.05, 'Fi'], [2.4, 'Fi'], [2.8, 'E'], [3.05, 'E'], [3.5, 'Fg'], [3.62, 'Fg'], [3.9, 0, 89.5]],
  but: 3.9,
  etapes: [
    [0, 'Un seul joueur à la pointe (QB), trois à la hauteur des cercles, un devant le filet : quatre triangles de passes.'],
    [0.3, 'Passe au flanc droit : la boîte se déplace vers la rondelle.'],
    [1.6, 'Le flanc droit trouve le joueur du filet, descendu à la ligne des buts.'],
    [2.4, 'Remise à l\'enclave, au milieu : les quatre fautifs se resserrent sur lui.'],
    [3.05, 'Le flanc gauche est seul : passe transversale et tir sur réception.'],
  ],
};

// ---------- la liste ----------
// cat, nom, sous (nom d'usage), txt (description), src (adresses), scene (animation) ou rien (à venir)
export const STRATEGIES = [
  // échec avant et trappes
  { id: '1-4', cat: 'echec', nom: 'Trappe 1-4', sous: 'trappe conservatrice', src: [S.echec, S.olymp],
    txt: 'Un seul joueur en échec avant, les quatre autres alignés à la ligne bleue en un mur qui empêche l\'adversaire d\'entrer en zone neutre. Elle coupe les montées et les échappées : on l\'utilise surtout pour protéger une avance ou en fin de période.' },
  { id: '1-2-2', cat: 'echec', nom: '1-2-2', sous: 'trappe ou échec modéré', src: [S.echec, S.trappe],
    txt: 'Un joueur bas, deux attaquants hauts et deux défenseurs en zone neutre. Le but : pousser le porteur vers la bande, loin du centre. Si le porteur passe à la bande, les ailiers referment ; s\'il passe par le centre, la boîte de quatre se referme sur lui. Popularisée par les Devils.' },
  { id: '1-3-1-trappe', cat: 'echec', nom: '1-3-1', sous: 'trappe ou échec agressif', src: [S.echec, S.olymp],
    txt: 'Le premier joueur oriente la rondelle vers l\'extérieur, trois joueurs barrent la largeur de la glace et un défenseur ferme la marche. Selon la position de la rondelle, c\'est une trappe en zone neutre ou un échec agressif qui attaque la rondelle par vagues. Rendue célèbre par le Lightning de Guy Boucher.' },
  { id: 'aile-gauche', cat: 'echec', nom: 'Verrou de l\'ailier gauche', sous: '2-3, « left wing lock »', src: [S.echec],
    txt: 'Le centre et l\'ailier droit pourchassent le porteur ; l\'ailier gauche reste à la hauteur de la rampe, prêt à recevoir ou à reculer à la ligne bleue pour former un mur de trois avec les défenseurs. Il y a toujours un attaquant en sécurité, ce qui évite les surnombres contre. Popularisé par les Red Wings des années 1990.' },
  { id: '1-1-3', cat: 'echec', nom: '1-1-3 tournant', sous: 'verrou à l\'européenne', src: [S.olymp],
    txt: 'Version du verrou où F1 et F2 tournent l\'un autour de l\'autre : le premier frappe le défenseur, le second descend sur la passe suivante pendant que le premier remonte prendre sa place. F3 recule à la ligne rouge avec les défenseurs.' },
  { id: '2-1-2', cat: 'echec', nom: '2-1-2 étalé', sous: 'échec avant agressif', src: [S.echec, S.quinn], scene: SCENE_212,
    txt: 'Deux attaquants en profondeur, un au haut de l\'enclave, deux défenseurs qui pinchent. F1 force le porteur à sortir de derrière son filet, F2 arrive de l\'autre côté et le force à se débarrasser de la rondelle ; les défenseurs, montés au haut des cercles, la gardent dans la zone quand elle longe la bande. Tout le monde chasse la rondelle : il faut que tous sachent revenir.' },
  { id: '2-1-2-superpose', cat: 'echec', nom: '2-1-2 superposé', sous: 'surcharge d\'un côté', src: [S.echec],
    txt: 'Variante du 2-1-2 où F1 et F2 attaquent du même côté de la glace plutôt que de part et d\'autre du filet, pour écraser un seul côté et bloquer la bande.' },
  { id: 'hybride', cat: 'echec', nom: '2-1-2 avec F3 qui lit le jeu', sous: 'hybride agressif-passif', src: [S.quinn],
    txt: 'F1 et F2 vont presque jusqu\'à la ligne des buts pour presser la première passe ; F3, à la ligne bleue, décide : s\'il voit une sortie possible, il recule ; s\'il voit une chance, il plonge sur la passe. Il réussit un revirement ou concède un surnombre.' },
  { id: 'boite-ecrase', cat: 'echec', nom: 'Boîte qui s\'effondre', sous: 'en zone neutre', src: [S.olymp],
    txt: 'Quatre joueurs se referment sur un quart de la zone neutre autour du porteur pour lui enlever tout espace et provoquer un revirement. Très défensif, vu aux Jeux olympiques sur la grande glace.' },
  { id: 'echec-t', cat: 'echec', nom: 'Échec avant en T', sous: '1-1-2 en désavantage numérique', src: [S.t],
    txt: 'En désavantage numérique, F1 fonce sur le défenseur qui reçoit la première passe de la sortie en avantage et le coince à la bande ; F2 lit le jeu, frappe le joueur suivant ou se dirige vers l\'enclave. Sert à créer de l\'attaque même à court d\'un homme.' },

  // attaque et possession
  { id: 'regroupement', cat: 'attaque', nom: 'Possession et triangles', sous: 'regroupement, appui, mouvement', src: [S.poss],
    txt: 'Garder la rondelle en trois phases : se regrouper, s\'appuyer, faire circuler. Les attaquants forment un triangle autour de la rondelle pour offrir deux passes au porteur ; s\'il n\'a rien, il remet aux défenseurs à la pointe et l\'attaque se replace, jusqu\'à ce qu\'une erreur de couverture apparaisse.' },
  { id: 'dump', cat: 'attaque', nom: 'Dégager et poursuivre', sous: '« dump and chase »', src: [S.poss],
    txt: 'Quand l\'entrée en zone est bloquée, on lance la rondelle au fond et tout le monde fonce dessus pour frapper le défenseur adverse et forcer une erreur. Typique des équipes plus robustes : on lance de partout et on va dans les zones difficiles.' },
  { id: 'rush', cat: 'attaque', nom: 'Attaque en transition', sous: 'montée à quatre', src: [S.poss, S.rush],
    txt: 'Les équipes agressives, avec des défenseurs mobiles, montent à quatre : souvent le meilleur défenseur porte la rondelle. Les équipes prudentes montent à deux ou trois attaquants, en triangle. Les tirs après une montée valent plus que les tirs en zone.' },
  { id: '2-contre-1', cat: 'attaque', nom: 'Bien jouer un 2 contre 1', sous: 'lire le défenseur', src: [S.deux1],
    txt: 'Tout dépend du défenseur : sa position (il triche vers toi ou vers la passe ?), son côté de bâton, l\'angle de sa palette. Le joueur sans rondelle décale sa foulée pour ouvrir une passe par-dessus l\'épaule intérieure du défenseur, ou fonce au deuxième poteau pour une déviation.' },
  { id: 'bas-haut', cat: 'attaque', nom: 'Cycle bas-haut', sous: 'du coin à la pointe', src: [S.bh], recherche: true,
    txt: 'La rondelle part de sous la ligne des buts et remonte vers la pointe, ce qui oblige les défenseurs à se déplacer sans arrêt. Un attaquant « roule » vers le haut de l\'enclave au moment où la rondelle descend, et arrive en retard, avec de l\'élan, pour un tir.' },
  { id: 'rotation-filet', cat: 'attaque', nom: 'Rotation devant le filet', sous: 'cycle autour du filet', src: [S.filet], recherche: true,
    txt: 'Le joueur de l\'enclave descend devant le filet pendant que celui du filet ressort par l\'arrière : la présence devant le gardien change de visage sans cesse et la couverture se mélange.' },

  // sorties de zone
  { id: 'roue', cat: 'sortie', nom: 'La roue', sous: '« wheel »', src: [S.sortie], scene: SCENE_ROUE,
    txt: 'D1 récupère la rondelle dans le coin et, au lieu de passer tout de suite, contourne le filet en le frôlant, comme un écran contre l\'échec avant, puis remonte la glace. D2 garde le devant du filet, F1 vient en appui, F2 monte par le centre et F3 reste à la bande. Pour un défenseur bon patineur.' },
  { id: 'revers', cat: 'sortie', nom: 'Le revers', sous: '« reverse »', src: [S.sortie],
    txt: 'Ça commence comme une roue, mais D1 laisse la rondelle derrière lui, d\'un revers contre la bande, à D2 qui repart dans l\'autre direction. Une feinte efficace contre un échec avant agressif ; tous les attaquants doivent inverser leur trajet en même temps.' },
  { id: 'over', cat: 'sortie', nom: 'Par-dessus', sous: '« over, over »', src: [S.sortie],
    txt: 'D2 quitte le devant du filet pour le coin opposé, D1 lui envoie la rondelle par la bande, D2 se retourne et passe à F3 du côté faible. Sert à battre une surcharge côté fort ; D1 doit passer vite, sinon la pression le suit comme au baby-foot.' },
  { id: 'quick-up', cat: 'sortie', nom: 'La remontée rapide', sous: '« quick-up »', src: [S.sortie],
    txt: 'D1 passe tout de suite à F2 le long de la bande, F1 vient en appui, et la passe suivante part en diagonale vers F3 lancé. L\'idée : surprendre un échec avant agressif et sortir avec de la vitesse.' },
  { id: 'sortie-an', cat: 'sortie', nom: 'Montée en avantage : la remise', sous: 'passe en retrait', src: [], recherche: true,
    txt: 'En avantage numérique, un défenseur part de derrière son filet et laisse la rondelle à un attaquant qui revient vers lui en zone neutre ; l\'attaquant hérite de la rondelle en pleine vitesse, avec des coéquipiers étalés sur la largeur, pour entrer en zone en contrôle. Description générale : pas de source détaillée trouvée.' },

  // zone neutre
  { id: 'dump-large', cat: 'neutre', nom: 'Dégagement en largeur ou côté faible', sous: 'contre-attaque', src: [S.contre],
    txt: 'On envoie la rondelle derrière la pression, dans le coin que patrouille le défenseur offensif adverse : on évite la trappe et on parie que nos ailiers gagneront la bataille à la bande contre un défenseur souvent plus petit.' },
  { id: 'dump-fort', cat: 'neutre', nom: 'Dégagement côté fort', sous: 'contre-attaque', src: [S.contre],
    txt: 'Quand le défenseur adverse colle de près, le porteur joue la rondelle contre la bande pour la reprendre lui-même ou la laisser à un coéquipier : on attaque les défenseurs défensifs, plus lents à pivoter.' },
  { id: 'donne-va', cat: 'neutre', nom: 'Donne-et-va', sous: '« give and go »', src: [S.contre],
    txt: 'Passe courte et rapide : dès qu\'il a passé, le porteur devient lui-même une option et reçoit la remise. Naturel quand deux attaquants attaquent le même couloir.' },
  { id: 'mi-couloir', cat: 'neutre', nom: 'Passe dans la brèche', sous: '« mid-seam »', src: [S.contre],
    txt: 'Depuis la disparition de la ligne rouge, les défenseurs remontent en zone neutre et laissent de la glace libre derrière eux. Une longue passe dans ce trou lance un attaquant entre les deux défenseurs ; même ratée, la menace les force à reculer.' },
  { id: 'regroupement-dd', cat: 'neutre', nom: 'Regroupement D à D', sous: 'élargir le jeu', src: [S.regr], recherche: true,
    txt: 'Contre une trappe déjà en place, les défenseurs se passent la rondelle pour étirer l\'échec avant pendant que les attaquants se replacent ; on relance quand les couloirs s\'ouvrent. Plus de contrôle, mais on perd de la vitesse.' },
  { id: 'swing', cat: 'neutre', nom: 'Regroupement en boucle', sous: '« swing »', src: [S.swing], recherche: true,
    txt: 'Un attaquant remet au défenseur, qui passe à son partenaire, puis les attaquants décrivent une boucle en zone neutre pour recevoir la relance en pleine vitesse et attaquer à deux contre deux.' },
  { id: 'charniere', cat: 'neutre', nom: 'La charnière', sous: '« D to D hinge »', src: [S.charn], recherche: true,
    txt: 'Le défenseur qui reçoit la passe de son partenaire s\'écarte presque jusqu\'à la bande pour attirer l\'échec avant, puis attaque le centre de la glace, tête haute, pour distribuer. Un classique des Devils.' },
  { id: 'longue-passe', cat: 'neutre', nom: 'Passe d\'étirement', sous: '« stretch pass »', src: [S.regr], recherche: true,
    txt: 'Longue passe vers un attaquant déjà lancé vers la ligne bleue adverse : avec la passe D à D, elle donne largeur et profondeur à l\'attaque.' },

  // repli
  { id: 'poursuite-f3', cat: 'repli', nom: 'Poursuite par F3', sous: 'repli agressif', src: [S.repli],
    txt: 'Le troisième attaquant poursuit le porteur jusque dans notre zone pour forcer un revirement ; le défenseur le plus proche se place en appui, quelques pieds derrière. F1 et F2 reviennent au haut des cercles.' },
  { id: 'verrou-oppose', cat: 'repli', nom: 'Verrou de l\'ailier opposé', sous: '« off-wing lock »', src: [S.repli],
    txt: 'F3 se place sur l\'aile du côté faible et devient un troisième défenseur, responsable des retardataires ; les défenseurs se partagent le reste : chacun son tiers de glace. Plus passif, pour arrêter la montée à la ligne bleue.' },
  { id: 'repli-homme', cat: 'repli', nom: 'Homme à homme au repli', sous: 'chacun son joueur', src: [S.repli],
    txt: 'Défenseurs et attaquants qui reviennent choisissent chacun un adversaire et ne le lâchent plus.' },
  { id: 'ceder-ligne', cat: 'repli', nom: 'Céder la ligne bleue', sous: 'reculer plutôt que coller', src: [S.ligne],
    txt: 'Les défenseurs reculent et ne contestent l\'adversaire qu\'au haut des cercles. Prudent en apparence, mais l\'attaque entre en zone avec de la vitesse et les tirs contre explosent ; l\'inverse est de garder un écart serré à la ligne bleue.' },

  // zone défensive
  { id: 'surcharge-df', cat: 'defense', nom: 'Surcharge côté fort', sous: 'couper la glace en deux', src: [S.dz],
    txt: 'On coupe la glace en deux et on surcharge le côté de la rondelle : deux ou trois joueurs à la bande, un juste à côté et un ou deux dans l\'enclave, décalés vers la rondelle. F3 est la clé : il couvre l\'enclave, surveille le défenseur adverse qui plonge et prépare la sortie.' },
  { id: 'boite-1', cat: 'defense', nom: 'Couverture de zone, boîte +1', sous: 'repli bas', src: [S.dz],
    txt: 'Quatre ou cinq joueurs protègent le « marbre », la zone payante, sous les cercles, en boîte +1 ou en 2-1-2. Rondelle derrière le filet : la formation se resserre ; rondelle à la pointe : elle s\'ouvre pour bloquer les couloirs de tir, ou reste groupée pour bloquer les lancers.' },
  { id: 'homme-df', cat: 'defense', nom: 'Homme à homme et hybrides', sous: 'couverture individuelle', src: [S.dz],
    txt: 'Chacun son joueur. Difficile depuis 2005, car on ne peut plus accrocher. D\'où les hybrides : homme à homme en bas et zone dans l\'enclave, ou l\'inverse avec les attaquants qui couvrent la pointe.' },
  { id: 'zones-df', cat: 'defense', nom: 'Zones de frappe, d\'appui et du filet', sous: 'qui fait quoi en bas', src: [S.zones],
    txt: 'Le défenseur du côté fort est dans la zone de frappe : il frappe ou contient le porteur. Le centre, dans la zone d\'appui, coupe la passe vers l\'enclave et récupère. Le deuxième défenseur garde la zone du filet ; si la rondelle change de côté, les rôles s\'inversent et un attaquant couvre le filet le temps qu\'il le faut.' },
  { id: 'go-zone', cat: 'defense', nom: 'Défendre un 2 contre 1', sous: 'la « go zone »', src: [S.go],
    txt: 'Le défenseur reste au centre jusqu\'aux points de mise en jeu, la « go zone », puis choisit : couvrir le joueur sans rondelle et laisser le tireur au gardien, ou pousser le porteur vers l\'extérieur et se coucher sur la glace pour couper la passe.' },
  { id: 'fronting', cat: 'defense', nom: 'Devant ou derrière l\'attaquant', sous: 'devant le filet', src: [S.front],
    txt: 'Le défenseur se place devant l\'attaquant pour bloquer tirs et passes (pas de déviation, mais un écran et un retour possibles), ou entre l\'attaquant et le gardien pour le sortir de l\'enclave (le gardien voit mieux, mais le défenseur peut lui-même lui cacher la vue).' },

  // avantage numérique
  { id: 'parapluie', cat: 'an', nom: 'Le parapluie', sous: 'trois à la ligne bleue', src: [S.an],
    txt: 'Trois joueurs forment un triangle haut près de la ligne bleue, deux sont bas dans l\'enclave. On cherche les boulets de la pointe, avec des écrans et des déviations devant ; les joueurs bas se croisent au moment des tirs. Protège aussi contre les échappées.' },
  { id: 'surcharge-an', cat: 'an', nom: 'La surcharge', sous: '1-2-2', src: [S.an],
    txt: 'On surcharge la rampe pour créer des 3 contre 2 : jeu à partir de la bande, un attaquant en appui sous la ligne des buts, un autre libre au milieu de l\'enclave du côté faible. Beaucoup de mouvement, parfois au détriment des tirs.' },
  { id: '1-3-1-an', cat: 'an', nom: 'Le 1-3-1', sous: 'quatre triangles', src: [S.an, S.an131], scene: SCENE_131,
    txt: 'Un joueur à la pointe, trois à la hauteur des cercles (deux flancs et l\'enclave), un devant le filet : quatre triangles pour passer et tirer sur réception, et quatre endroits d\'où diriger le jeu. Force le désavantage à se resserrer au centre. Il faut cinq joueurs habiles : un seul à la ligne bleue, c\'est risqué.' },
  { id: 'spread', cat: 'an', nom: 'L\'étalé', sous: '2-1-2, surtout à 5 contre 3', src: [S.an],
    txt: 'On envahit l\'enclave pour être en surnombre en bas : si un fautif monte sur la pointe, quelqu\'un est libre au deuxième poteau ; sinon, les défenseurs entrent pour tirer sur réception. Surtout à 5 contre 3, ou avec de gros attaquants.' },

  // désavantage numérique
  { id: 'losange', cat: 'dn', nom: 'Le losange', sous: 'passif ou agressif', src: [S.dn, S.dnAgr],
    txt: 'Un attaquant haut contre le quart-arrière, un attaquant et un défenseur sur les joueurs du haut des cercles, un défenseur bas dans l\'enclave. Il peut s\'effondrer sur l\'enclave et céder la ligne bleue, ou attaquer les trois tireurs du haut pour les empêcher de s\'installer, au risque d\'ouvrir des passes.' },
  { id: 'boite-dn', cat: 'dn', nom: 'La boîte', sous: 'fermer le centre', src: [S.dn],
    txt: 'Une boîte qui ferme le milieu : on laisse la rondelle à l\'adversaire tant qu\'il reste en périphérie. Surtout contre la surcharge. Le joueur du côté faible doit surveiller le deuxième poteau.' },
  { id: 'triangle-1', cat: 'dn', nom: 'Triangle +1', sous: '« wedge +1 »', src: [S.dn, S.losRet],
    txt: 'Trois joueurs en triangle dans l\'enclave, le quatrième libre de semer le chaos en périphérie ; quand la rondelle change de côté, les rôles tournent. Exigeant, mais il crée souvent des échappées. Beaucoup d\'équipes y sont passées.' },
  { id: '1-3-passif', cat: 'dn', nom: 'Échec avant 1-3 en désavantage', sous: 'en zone neutre', src: [S.dn13], recherche: true,
    txt: 'Un joueur oriente la montée en avantage, trois attendent à la ligne bleue. Passif : contre une équipe qui arrive avec vitesse et contrôle, il ouvre de la glace ; d\'où les variantes 1-1-2 empilée ou en losange qui recule.' },
  { id: 'losange-recul', cat: 'dn', nom: 'Losange qui recule', sous: 'en zone neutre', src: [S.losRet], recherche: true,
    txt: 'Les quatre fautifs reculent en losange à travers la zone neutre, à la vitesse de la montée, pour l\'arrêter à la ligne bleue plutôt que de l\'attendre immobiles.' },

  // situations spéciales
  { id: 'mise-en-jeu', cat: 'special', nom: 'Mises en jeu', sous: 'lire, planifier, se placer', src: [S.mej],
    txt: 'Trois éléments : lire l\'adversaire (côté de bâton, habitudes, placement de son équipe), avoir un plan si on gagne et si on perd, placer son corps. Contre un meilleur centre, on attache d\'abord son bâton et on laisse l\'ailier ramasser. Le centre visiteur pose son bâton en premier : avantage au centre local.' },
  { id: 'six-cinq', cat: 'special', nom: 'Six contre cinq', sous: 'gardien retiré', src: [S.six, S.sixMej], recherche: true,
    txt: 'En retard en fin de match, on remplace le gardien par un attaquant : six contre cinq, souvent en parapluie avec deux joueurs devant le filet. Les équipes le font de plus en plus tôt ; la mise en jeu qui précède est préparée comme une pièce de football.' },
  { id: 'trois-trois', cat: 'special', nom: 'Trois contre trois', sous: 'prolongation', src: [S.tt], recherche: true,
    txt: 'Ce n\'est plus « tout pour l\'attaque » : c\'est un jeu de possession. On ressort de zone, on se replace, on change de joueurs avec la rondelle en zone neutre, on utilise même le gardien comme quatrième joueur. Peu de tirs, mais presque tous dangereux.' },
];
const PAR_ID = Object.fromEntries(STRATEGIES.map(s => [s.id, s]));

// ---------- glace verticale et animation ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lisse = u => u * u * (3 - 2 * u);
function position(pts, t) {
  if (t <= pts[0][0]) return [pts[0][1], pts[0][2]];
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) {
    const [t0, x0, y0] = pts[i - 1], [t1, x1, y1] = pts[i], u = lisse((t - t0) / (t1 - t0 || 1));
    return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u];
  }
  const p = pts[pts.length - 1]; return [p[1], p[2]];
}
function positionRondelle(sc, t) {
  const R = sc.rondelle, pos = k => typeof k[1] === 'string' ? position(sc.acteurs[k[1]].pts, k[0]) : [k[1], k[2]];
  const surJoueur = (id, tt) => { const [x, y] = position(sc.acteurs[id].pts, tt); return [x + 1.6, y + 2.6]; };
  if (t <= R[0][0]) return typeof R[0][1] === 'string' ? surJoueur(R[0][1], t) : pos(R[0]);
  for (let i = 1; i < R.length; i++) if (t <= R[i][0]) {
    const a = R[i - 1], b = R[i];
    if (typeof a[1] === 'string' && a[1] === b[1]) return surJoueur(a[1], t);     // portée
    const pa = typeof a[1] === 'string' ? surJoueur(a[1], a[0]) : pos(a);
    const pb = typeof b[1] === 'string' ? surJoueur(b[1], b[0]) : pos(b);
    const u = (t - a[0]) / (b[0] - a[0] || 1);                                    // passe ou tir : en ligne droite
    return [pa[0] + (pb[0] - pa[0]) * u, pa[1] + (pb[1] - pa[1]) * u];
  }
  const l = R[R.length - 1]; return typeof l[1] === 'string' ? surJoueur(l[1], t) : pos(l);
}
// les passes et tirs déjà faits, pour les laisser en pointillé
function passesFaites(sc, t) {
  const R = sc.rondelle, out = [];
  for (let i = 1; i < R.length; i++) {
    const a = R[i - 1], b = R[i];
    if (typeof a[1] === 'string' && a[1] === b[1]) continue;
    if (a[0] > t) break;
    const pa = positionRondelle(sc, a[0] + 1e-6), pb = positionRondelle(sc, Math.min(t, b[0]));
    out.push([pa, pb]);
  }
  return out;
}

const VUE = { haut: '-42.5 -100 85 112', bas: '-42.5 -12 85 112', tout: '-42.5 -100 85 200' };
function glaceVerticale(glaceSVG, sc) {
  // la glace horizontale du site, tournée d'un quart de tour : notre équipe attaque vers le haut
  const vue = sc ? VUE[sc.zone] || VUE.tout : VUE.tout;
  return `<svg viewBox="${vue}" class="strat-glace" role="img" aria-label="Glace vue de haut, notre équipe attaque vers le haut">
    <defs><marker id="fl-n" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0 L6 3 L0 6 z" class="fl-n"/></marker>
      <marker id="fl-a" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0 L6 3 L0 6 z" class="fl-a"/></marker></defs>
    <g transform="rotate(-90)">${glaceSVG()}</g>
    <g id="st-traces"></g><g id="st-passes"></g><g id="st-acteurs"></g><g id="st-but"></g>
  </svg>`;
}
const ecran = (x, y) => [x, -y];      // coordonnées de scène → SVG (y vers le haut)

function tracerChemins(sc, t) {
  // le chemin qui reste à faire, pour nos joueurs seulement, en pointillé léger avec une flèche au bout
  let s = '';
  for (const a of Object.values(sc.acteurs)) {
    if (a.camp !== 'n' || a.pts.length < 2) continue;
    const fin = a.pts[a.pts.length - 1][0];
    if (t >= fin - 0.05) continue;
    const n = 24, d = [];
    for (let i = 0; i <= n; i++) { const [x, y] = ecran(...position(a.pts, t + (fin - t) * i / n)); d.push(`${x.toFixed(2)},${y.toFixed(2)}`); }
    const [x0, y0] = position(a.pts, t), [x1, y1] = position(a.pts, fin);
    if (Math.hypot(x1 - x0, y1 - y0) < 3) continue;
    s += `<polyline class="trace trace-n" points="${d.join(' ')}" marker-end="url(#fl-n)"/>`;
  }
  return s;
}

let anim = null;
function animer(racine, sc) {
  const svg = racine.querySelector('svg');
  const gA = svg.querySelector('#st-acteurs'), gP = svg.querySelector('#st-passes'), gB = svg.querySelector('#st-but');
  const gT = svg.querySelector('#st-traces');
  const ids = Object.keys(sc.acteurs);
  gA.innerHTML = ids.map(id => {
    const c = sc.acteurs[id].camp;
    const lbl = c[0] === 'g' ? 'G' : c === 'a' ? 'X' : id;
    return `<g class="joueur j-${c}" data-id="${id}"><circle r="${c[0] === 'g' ? 3.2 : 3.6}"/><text dy="1.25">${esc(lbl)}</text></g>`;
  }).join('') + '<circle class="rondelle" r="1.15"/>';
  const els = ids.map(id => [id, gA.querySelector(`[data-id="${id}"]`)]);
  const rond = gA.querySelector('.rondelle');
  const curseur = racine.querySelector('#st-temps'), btn = racine.querySelector('#st-lire'), etapes = [...racine.querySelectorAll('[data-t]')];
  let t = 0, joue = true, vitesse = 1, dernier = null, fin = false;
  function dessiner() {
    const [rx, ry] = positionRondelle(sc, t);
    for (const [id, el] of els) {
      const a = sc.acteurs[id];
      let [x, y] = position(a.pts, t);
      if (a.camp[0] === 'g') x = Math.max(-3, Math.min(3, rx * 0.12));   // le gardien suit la rondelle
      const [sx, sy] = ecran(x, y);
      el.setAttribute('transform', `translate(${sx.toFixed(2)} ${sy.toFixed(2)})`);
    }
    const [sx, sy] = ecran(rx, ry);
    rond.setAttribute('cx', sx.toFixed(2)); rond.setAttribute('cy', sy.toFixed(2));
    gT.innerHTML = tracerChemins(sc, t);
    gP.innerHTML = passesFaites(sc, t).map(([a, b]) => { const [x1, y1] = ecran(...a), [x2, y2] = ecran(...b); return `<line class="passe" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"/>`; }).join('');
    const but = sc.but != null && t >= sc.but;
    if (but !== gB.hasChildNodes()) gB.innerHTML = but ? `<text class="but-txt" x="0" y="${-(sc.zone === 'bas' ? -55 : 55)}">BUT !</text>` : '';
    curseur.value = (t / sc.duree * 1000).toFixed(0);
    let k = -1; etapes.forEach((e, i) => { if (+e.dataset.t <= t + 1e-6) k = i; });
    etapes.forEach((e, i) => e.classList.toggle('actif', i === k));
    btn.textContent = joue ? '❚❚ Pause' : fin ? '↺ Rejouer' : '▶ Lecture';
  }
  function image(ts) {
    if (!racine.isConnected) return;
    if (joue) {
      if (dernier != null) t += (ts - dernier) / 1000 * vitesse;
      if (t >= sc.duree + 0.8) { t = sc.duree; joue = false; fin = true; }
    }
    dernier = ts;
    dessiner();
    anim = requestAnimationFrame(image);
  }
  btn.onclick = () => { if (fin) { t = 0; fin = false; joue = true; } else joue = !joue; dernier = null; dessiner(); };
  racine.querySelector('#st-debut').onclick = () => { t = 0; fin = false; joue = true; dernier = null; };
  racine.querySelectorAll('[data-vit]').forEach(b => b.onclick = () => {
    vitesse = +b.dataset.vit; racine.querySelectorAll('[data-vit]').forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  curseur.oninput = () => { t = curseur.value / 1000 * sc.duree; joue = false; fin = false; dessiner(); };
  etapes.forEach(e => e.onclick = () => { t = +e.dataset.t; fin = false; joue = true; dernier = null; });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { joue = false; t = sc.duree; fin = true; }
  cancelAnimationFrame(anim);
  anim = requestAnimationFrame(image);
}

// ---------- la vue ----------
export function vueStrategies(app, id, glaceSVG) {
  cancelAnimationFrame(anim);
  document.title = 'Stratégies de hockey — Outils de Frank';
  const choisie = PAR_ID[id];
  const large = matchMedia('(min-width: 900px)').matches;
  const s = choisie || (large ? STRATEGIES.find(x => x.scene) : null);
  const liste = CATEGORIES.map(([c, t]) => {
    const l = STRATEGIES.filter(x => x.cat === c);
    return `<div class="st-cat"><h3>${t} <span class="petit">· ${l.length}</span></h3><ul>${l.map(x =>
      `<li><a href="#strategies/${x.id}" ${s && x.id === s.id ? 'aria-current="true"' : ''}><span>${esc(x.nom)}</span>${x.scene ? '<b class="st-anim" title="Animée">▶</b>' : ''}</a></li>`).join('')}</ul></div>`;
  }).join('');
  const nbAnim = STRATEGIES.filter(x => x.scene).length;
  let detail = '';
  if (s) {
    const sc = s.scene;
    const cat = CATEGORIES.find(c => c[0] === s.cat)[1];
    const sources = s.src.length ? s.src.map(u => `<a href="${u}" target="_blank" rel="noopener">${esc(nomSource(u))}</a>`).join(' · ') : '<span class="petit">aucune source détaillée trouvée</span>';
    const legende = sc ? `<p class="st-legende"><span class="pt-n"></span>notre équipe, qui attaque vers le haut <span class="pt-a"></span>adversaires <span class="pt-r"></span>rondelle</p>` : '';
    detail = `<article class="st-detail" id="st-detail">
      <a class="st-retour" href="#strategies">← Toutes les stratégies</a>
      <p class="st-cat-t">${esc(cat)}${s.recherche ? ' · ajoutée par mes recherches' : ''}</p>
      <h2>${esc(s.nom)}</h2><p class="st-sous">${esc(s.sous)}</p>
      <div class="st-corps">
        <div class="glace st-boite">${glaceVerticale(glaceSVG, sc)}${sc ? '' : '<div class="st-avenir">Animation à venir</div>'}</div>
        <div class="st-texte">
          ${sc ? `<div class="st-ctrl">
              <button type="button" id="st-lire" class="st-btn">❚❚ Pause</button>
              <button type="button" id="st-debut" class="st-btn" title="Recommencer">↺</button>
              <div class="seg" role="group" aria-label="Vitesse">${[['0.5', '½×'], ['1', '1×'], ['2', '2×']].map(([v, l]) => `<button type="button" data-vit="${v}" aria-pressed="${v === '1'}">${l}</button>`).join('')}</div>
              <input id="st-temps" type="range" min="0" max="1000" value="0" aria-label="Moment de l'animation">
            </div>
            <ol class="st-etapes">${sc.etapes.map(([t, x]) => `<li data-t="${t}">${esc(x)}</li>`).join('')}</ol>` : ''}
          ${legende}
          <p class="st-txt">${esc(s.txt)}</p>
          <p class="st-src">Source : ${sources}</p>
        </div>
      </div>
    </article>`;
  }
  app.innerHTML = `
    <div class="entete"><div><h2>Stratégies</h2><p>${STRATEGIES.length} systèmes et tactiques · ${nbAnim} animées pour l'instant · d'après Blue Seat Blogs et des sites d'entraîneurs</p></div>
      <div class="outils"><a class="st-btn" href="#">← Les 32 équipes</a></div></div>
    <div class="strat ${s ? 'avec-detail' : ''}">
      <nav class="st-liste" aria-label="Stratégies">${liste}</nav>
      ${detail}
    </div>`;
  if (s && s.scene) animer(app.querySelector('#st-detail'), s.scene);
  const cur = app.querySelector('.st-liste [aria-current]');
  if (cur && large) cur.scrollIntoView({ block: 'nearest' });
  if (choisie && !large) app.querySelector('#st-detail').scrollIntoView({ block: 'start' });
}
