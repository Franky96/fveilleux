<?php
define('_FVEILLEUX', 1);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/session.php';

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit(0);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') errOut('Méthode non autorisée', 405);

$input  = json_decode(file_get_contents('php://input'), true) ?? [];
$action = $input['action'] ?? '';

/* ── Limite d'essais : 8 mots de passe erronés par adresse IP en 15 minutes ── */
const MAX_ECHECS = 8, FENETRE = 900;
function essaisFichier(): string {
  return sys_get_temp_dir() . '/fv_login_' . hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '?') . '.json';
}
function echecsRecents(): array {
  $f = essaisFichier();
  $t = is_file($f) ? (json_decode((string)@file_get_contents($f), true) ?: []) : [];
  return array_values(array_filter($t, fn($x) => is_int($x) && $x > time() - FENETRE));
}
function noterEchec(): void {
  $t = echecsRecents(); $t[] = time();
  @file_put_contents(essaisFichier(), json_encode($t), LOCK_EX);
}

switch ($action) {

  /* ── Connexion normale ── */
  case 'login':
    $uid  = strtolower(trim($input['userId'] ?? ''));
    $pass = $input['password'] ?? '';
    if (!$uid || !$pass) errOut('Champs manquants');
    if (count(echecsRecents()) >= MAX_ECHECS) errOut('Trop de tentatives. Réessayez dans 15 minutes.', 429);

    $pdo  = getPDO();
    $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ?');
    $stmt->execute([$uid]);
    $user = $stmt->fetch();

    // un hachage fictif garde le même temps de réponse si l'identifiant n'existe pas
    $hash = $user['password_hash'] ?? '$2y$12$s4a3SyVQ72HqiSzh6KXqu.SbSygekfgTVa18Jt5dUyihnb9or2daa';
    if (!password_verify($pass, $hash) || !$user) {
      noterEchec();
      errOut('Identifiant ou mot de passe incorrect', 401);
    }
    @unlink(essaisFichier());

    // Coffre : les mots de passe définis avant l'ajout du coffre deviennent lisibles
    // par l'admin (avec 2FA) dès la prochaine connexion de la personne.
    try {
      $c = $pdo->prepare('SELECT 1 FROM documents WHERE collection_name=? AND doc_id=?');
      $c->execute(['_mdp', $user['id']]);
      if (!$c->fetch()) { require_once __DIR__ . '/coffre.php'; coffreEnregistrer($pdo, $user['id'], $pass); }
    } catch (Throwable $e) { error_log('fveilleux: coffre — ' . $e->getMessage()); }

    // session neuve, sans relire l'ancienne : si une vieille requête la tient encore verrouillée, la connexion
    // attendait derrière elle jusqu'au « 503 » de l'hébergeur (iPhone, 3 novembre 2026)
    unset($_COOKIE['fv_sess']);
    sessionInit();
    session_regenerate_id(true);
    $_SESSION['uid']          = $user['id'];
    $_SESSION['nom']          = $user['nom'];
    $_SESSION['role']         = $user['role'];
    $brut = json_decode($user['permissions'] ?? '[]', true) ?: [];
    $_SESSION['permissions']  = normaliserPermissions($brut);
    $_SESSION['page_accueil'] = ($user['page_accueil'] ?? '') === 'loi39.html' ? 'votes-quebec.html' : ($user['page_accueil'] ?? 'dashboard.html');
    // migration unique des anciens noms (permissions, page d'accueil) dans la base
    if ($_SESSION['permissions'] !== $brut || $_SESSION['page_accueil'] !== ($user['page_accueil'] ?? 'dashboard.html')) {
      try {
        $pdo->prepare('UPDATE users SET permissions=?, page_accueil=? WHERE id=?')
            ->execute([json_encode($_SESSION['permissions']), $_SESSION['page_accueil'], $user['id']]);
      } catch (Throwable $e) { error_log('fveilleux: migration permissions — ' . $e->getMessage()); }
    }

    jsonOut([
      'ok'          => true,
      'nom'         => $user['nom'],
      'role'        => $user['role'],
      'permissions' => $_SESSION['permissions'],
      'pageAccueil' => $_SESSION['page_accueil'],
    ]);

  /* ── Invité ── */
  case 'guest':
    $pdo  = getPDO();
    $stmt = $pdo->prepare("SELECT data FROM documents WHERE collection_name='systeme' AND doc_id='config'");
    $stmt->execute();
    $row    = $stmt->fetch();
    $config = $row ? json_decode($row['data'], true) : [];
    $perms  = normaliserPermissions($config['guestPermissions'] ?? []);

    // session neuve, sans relire l'ancienne : si une vieille requête la tient encore verrouillée, la connexion
    // attendait derrière elle jusqu'au « 503 » de l'hébergeur (iPhone, 3 novembre 2026)
    unset($_COOKIE['fv_sess']);
    sessionInit();
    session_regenerate_id(true);
    $_SESSION['uid']          = 'guest';
    $_SESSION['nom']          = 'Invité';
    $_SESSION['role']         = 'guest';
    $_SESSION['permissions']  = $perms;
    $_SESSION['page_accueil'] = 'dashboard.html';

    jsonOut(['ok' => true, 'nom' => 'Invité', 'role' => 'guest', 'permissions' => $perms, 'pageAccueil' => 'dashboard.html']);

  /* ── Déconnexion ── */
  case 'logout':
    sessionInit();
    $_SESSION = [];
    session_destroy();
    $p = session_get_cookie_params();
    setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => $p['path'], 'secure' => $p['secure'], 'httponly' => true, 'samesite' => $p['samesite'] ?: 'Lax']);
    jsonOut(['ok' => true]);

  /* ── Changer son propre mot de passe (menu du compte, 4 décembre 2026) ──
     Le mot de passe actuel est exigé ; ses échecs comptent dans la même limite d'essais que la connexion. */
  case 'mot_de_passe':
    $s = requireLogin(true);   // la session reste ouverte : son identifiant est renouvelé après le changement
    if (($s['role'] ?? '') === 'guest' || ($s['uid'] ?? '') === 'guest') errOut('Le compte invité n\'a pas de mot de passe.', 403);
    $actuel  = (string)($input['actuel'] ?? '');
    $nouveau = (string)($input['nouveau'] ?? '');
    if ($actuel === '' || $nouveau === '') errOut('Champs manquants');
    if (mb_strlen($nouveau) < 8)   errOut('Le nouveau mot de passe doit contenir au moins 8 caractères.');
    if (strlen($nouveau) > 200)    errOut('Le nouveau mot de passe est trop long (200 caractères au plus).');
    if ($nouveau === $actuel)      errOut('Le nouveau mot de passe doit être différent de l\'actuel.');
    if (count(echecsRecents()) >= MAX_ECHECS) errOut('Trop de tentatives. Réessayez dans 15 minutes.', 429);

    $pdo  = getPDO();
    $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = ?');
    $stmt->execute([$s['uid']]);
    $user = $stmt->fetch();
    if (!$user) errOut('Compte introuvable', 404);
    if (!password_verify($actuel, $user['password_hash'])) {
      noterEchec();
      errOut('Mot de passe actuel incorrect', 401);
    }
    @unlink(essaisFichier());

    $pdo->prepare('UPDATE users SET password_hash=? WHERE id=?')
        ->execute([password_hash($nouveau, PASSWORD_BCRYPT), $s['uid']]);
    // copie lisible par l'admin (coffre, avec 2FA), comme à la connexion et dans admin
    $avert = null;
    try { require_once __DIR__ . '/coffre.php'; coffreEnregistrer($pdo, $s['uid'], $nouveau); }
    catch (Throwable $e) {
      // l'ancienne copie ne doit pas rester comme si c'était le mot de passe actuel : elle reviendra à la prochaine connexion
      error_log('fveilleux: coffre — ' . $e->getMessage()); $avert = 'coffre';
      try { coffreSupprimer($pdo, $s['uid']); } catch (Throwable $e2) {}
    }
    session_regenerate_id(true);
    session_write_close();
    jsonOut(['ok' => true] + ($avert ? ['avertissement' => $avert] : []));

  /* ── Session courante ── */
  case 'me':
    $s = getSession();
    if (!$s) jsonOut(['loggedIn' => false]);
    jsonOut([
      'loggedIn'    => true,
      'userId'      => $s['uid'],
      'nom'         => $s['nom'],
      'role'        => $s['role'],
      'permissions' => $s['permissions'],
      'pageAccueil' => $s['page_accueil'],
    ]);

  default:
    errOut('Action inconnue');
}
