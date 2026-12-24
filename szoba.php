<?php
/* Hódító – üzenetek átadása a tévé és a telefonok között.
   A szobák a "szobak" mappában kis fájlokként élnek, egy nap után maguktól törlődnek.
   Írás: POST szoba.php?sz=ABCD&ut=pub | join/azonosito | in/azonosito   (a törzs JSON)
   Olvasás: a kész szobak/ABCD-pub.json és ABCD-be.json fájlból, vagy GET szoba.php?sz=ABCD&mit=pub|be */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
$mappa = __DIR__ . '/szobak';

function vege($kod, $mit) { http_response_code($kod); echo json_encode($mit); exit; }
function ir($fajl, $szoveg) {   // egyben cseréli a fájlt, így olvasás közben sosem csonka
  $t = $fajl . '.' . getmypid() . mt_rand() . '.tmp';
  if (@file_put_contents($t, $szoveg) === false || !@rename($t, $fajl)) { @unlink($t); vege(500, 'iras'); }
}

if (!is_dir($mappa)) @mkdir($mappa, 0755);
if (isset($_GET['proba'])) vege(200, is_dir($mappa) && is_writable($mappa) ? 'ok' : 'iras');

$sz = isset($_GET['sz']) ? $_GET['sz'] : '';
if (!is_string($sz) || !preg_match('/^[A-Z]{4}$/D', $sz)) vege(400, 'szoba');
$pub = "$mappa/$sz-pub.json"; $be = "$mappa/$sz-be.json";

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  $f = isset($_GET['mit']) && $_GET['mit'] === 'be' ? $be : $pub;
  if (!is_file($f)) vege(404, 'nincs');
  readfile($f); exit;
}

$ut = isset($_GET['ut']) ? $_GET['ut'] : '';
if ($ut === 'uj') {   // új szoba: a régiek takarítása, és a kód lefoglalása
  $mind = glob("$mappa/*"); if (!$mind) $mind = array();
  foreach ($mind as $f) if (is_file($f) && filemtime($f) < time() - 86400) @unlink($f);
  if (count($mind) > 2000) vege(503, 'tele');
  if (is_file($be)) vege(409, 'foglalt');
  ir($be, '{}'); vege(200, 'ok');
}
if (!is_string($ut) || !preg_match('#^(pub|(join|in)/[a-z0-9_]{1,20})$#D', $ut)) vege(400, 'ut');
if (!is_file($be)) vege(404, 'nincs');
$torzs = file_get_contents('php://input', false, null, 0, 20001);
if (strlen($torzs) > 20000) vege(413, 'nagy');
$adat = json_decode($torzs);
if (!is_object($adat)) vege(400, 'json');
if ($ut === 'pub') { ir($pub, $torzs); vege(200, 'ok'); }

$zar = @fopen("$mappa/$sz.lock", 'c');   // egyszerre többen is válaszolhatnak
if (!$zar || !flock($zar, LOCK_EX)) vege(500, 'iras');
$mind = json_decode(file_get_contents($be), true);
if (!is_array($mind)) $mind = array();
if (!isset($mind[$ut]) && count($mind) >= 80) vege(503, 'tele');
$mind[$ut] = $torzs;
ir($be, json_encode($mind));
flock($zar, LOCK_UN); fclose($zar);
vege(200, 'ok');
