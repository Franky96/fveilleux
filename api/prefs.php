<?php
/*
 * Préférences de chaque compte : ses raccourcis du tableau de bord 2.0, dans l'ordre choisi, et ses équipes favorites de la
 * page Hockey (16 décembre 2026).
 * Stockés dans la table documents, collection « _prefs » (jamais servie par data.php), un document par compte.
 * Le compte invité n'a pas de raccourcis.
 *   GET            → { raccourcis: [pages] | null, lnhFavoris: [abréviations] }   (raccourcis null : jamais personnalisés)
 *   POST { action: "raccourcis", raccourcis: [pages] } → { ok: true }
 *   POST { action: "lnhFavoris", lnhFavoris: ["MTL", …] } → { ok: true }
 * Chaque action ne change que sa clé : les autres préférences du compte sont gardées.
 */
define('_FVEILLEUX', 1);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/session.php';

header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit(0);

$s = requireLogin();
$uid = (string)($s['uid'] ?? '');
if ($uid === '' || $uid === 'guest' || ($s['role'] ?? '') === 'guest') errOut('Pas de raccourcis pour le compte invité', 403);

$pdo = getPDO();
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
  $q = $pdo->prepare('SELECT data FROM documents WHERE collection_name=? AND doc_id=?');
  $q->execute(['_prefs', $uid]);
  $r = $q->fetch();
  $d = $r ? (json_decode($r['data'], true) ?: []) : [];
  jsonOut(['raccourcis' => isset($d['raccourcis']) && is_array($d['raccourcis']) ? $d['raccourcis'] : null,
           'lnhFavoris' => isset($d['lnhFavoris']) && is_array($d['lnhFavoris']) ? $d['lnhFavoris'] : []]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') errOut('Méthode non autorisée', 405);
$in = json_decode(file_get_contents('php://input'), true);
$action = is_array($in) ? ($in['action'] ?? '') : '';
$liste = [];
if ($action === 'raccourcis' && is_array($in['raccourcis'] ?? null)) {
  foreach ($in['raccourcis'] as $p) {
    // une page du site : nom de fichier .html, au plus un sous-dossier (ex. concept/index.html)
    if (is_string($p) && preg_match('#^[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)?\.html$#', $p) && !in_array($p, $liste, true)) $liste[] = $p;
  }
  $liste = array_slice($liste, 0, 8);
} elseif ($action === 'lnhFavoris' && is_array($in['lnhFavoris'] ?? null)) {
  foreach ($in['lnhFavoris'] as $a) {
    // abréviation d'équipe de la LNH (MTL, TBL…)
    if (is_string($a) && preg_match('#^[A-Z]{2,3}$#', $a) && !in_array($a, $liste, true)) $liste[] = $a;
  }
  $liste = array_slice($liste, 0, 32);
} else errOut('Requête invalide');
$q = $pdo->prepare('SELECT data FROM documents WHERE collection_name=? AND doc_id=?');
$q->execute(['_prefs', $uid]);
$r = $q->fetch();
$d = $r ? (json_decode($r['data'], true) ?: []) : [];
$d[$action] = $liste;
$json = json_encode($d);
if ($r) $pdo->prepare('UPDATE documents SET data=? WHERE collection_name=? AND doc_id=?')->execute([$json, '_prefs', $uid]);
else $pdo->prepare('INSERT INTO documents (collection_name, doc_id, data) VALUES (?, ?, ?)')->execute(['_prefs', $uid, $json]);
jsonOut(['ok' => true]);
