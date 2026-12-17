"""Données de la page Hockey (hockey.html) : la saison en cours de la LNH, compilée depuis l'API publique de la ligue.

Écrit :
  hockey/donnees/equipes.json      les 32 équipes : classement, statistiques d'équipe (rang dans la ligue), temps par zone
                                   (NHL EDGE, en % et en temps), vitesses et distances EDGE, buts attendus (xG)
  hockey/donnees/<ABR>.json        une équipe : ses matchs, tous ses tirs et ceux de ses adversaires (coordonnées sur la glace),
                                   tirs par secteur (EDGE), meneurs, prochains matchs
  hockey/logos/<ABR>_light.svg, <ABR>_dark.svg   logos (téléchargés une fois)

Les tirs viennent du jeu par jeu de chaque match (api-web.nhle.com/v1/gamecenter/<id>/play-by-play). Un match déjà lu
n'est pas relu : la liste des matchs et les tirs sont repris des fichiers d'équipe précédents.

Buts attendus (xG) : modèle du site, refait à chaque passage avec tous les tirs non bloqués de la saison : taux de buts par
case distance × angle, lissé vers le taux de la distance seule (moyenne bayésienne), plus le type de tir et le retour de lancer
(tir dans les 3 s après un autre tir de la même équipe). Filet désert à part.

Usage : python3 lnh.py            (depuis hockey/outils)
"""
import json, math, os, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.normpath(os.path.join(ICI, ".."))
DONNEES = os.path.join(RACINE, "donnees")
LOGOS = os.path.join(RACINE, "logos")
UA = {"User-Agent": "fveilleuxBot/1.0 (https://fveilleux.com)", "Accept": "application/json"}
WEB = "https://api-web.nhle.com/v1/"
STATS = "https://api.nhle.com/stats/rest/en/"


def lire(url, essais=4, brut=False):
    for k in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                b = r.read()
                return b if brut else json.loads(b.decode("utf-8"))
        except Exception as e:
            if getattr(e, "code", None) == 404 or k == essais - 1: raise
            time.sleep(3 * (k + 1))


def ecrire(chemin, obj, lignes=()):
    """JSON compact ; les listes nommées dans « lignes » ont un élément par ligne (diffs de git lisibles et petits)."""
    tmp = chemin + ".tmp"
    j = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    parts = []
    for k, v in obj.items():
        if k in lignes and isinstance(v, list):
            parts.append(j(k) + ":[\n" + ",\n".join(j(x) for x in v) + "\n]")
        else:
            parts.append(j(k) + ":" + j(v))
    with open(tmp, "w", encoding="utf-8") as f:
        f.write("{" + ",\n".join(parts) + "}\n")
    os.replace(tmp, chemin)


def fr(d, cle="fr"):
    return (d or {}).get(cle) or (d or {}).get("default") or ""


def sec(mmss):
    m, s = mmss.split(":")
    return int(m) * 60 + int(s)


# ---------- classement et équipes ----------
st = lire(WEB + "standings/now")
equipes = {}
for s in st["standings"]:
    a = s["teamAbbrev"]["default"]
    equipes[a] = {
        "abr": a, "nom": fr(s["teamName"]), "nomCourt": fr(s["teamCommonName"]), "ville": fr(s["placeName"]),
        "conf": s.get("conferenceName"), "div": s.get("divisionName"),
        "pj": s["gamesPlayed"], "v": s["wins"], "d": s["losses"], "dp": s["otLosses"], "pts": s["points"], "pctPts": round(s["pointPctg"], 3),
        "vr": s.get("regulationWins"), "vrp": s.get("regulationPlusOtWins"), "bp": s["goalFor"], "bc": s["goalAgainst"], "diff": s["goalDifferential"],
        "dom": [s["homeWins"], s["homeLosses"], s["homeOtLosses"]], "ext": [s["roadWins"], s["roadLosses"], s["roadOtLosses"]],
        "dix": [s["l10Wins"], s["l10Losses"], s["l10OtLosses"]],
        "serie": (s.get("streakCode") or "") + str(s.get("streakCount") or ""),
        "rang": {"ligue": s["leagueSequence"], "conf": s["conferenceSequence"], "div": s["divisionSequence"], "wc": s.get("wildcardSequence") or 0},
    }
DATE = st["standings"][0]["date"] if st["standings"] else time.strftime("%Y-%m-%d")
print(len(equipes), "équipes, classement du", DATE)

# saison et identifiants (le calendrier de chaque équipe donne aussi l'identifiant numérique)
cal = {}
def calendrier(a):
    return a, lire(WEB + f"club-schedule-season/{a}/now")
with ThreadPoolExecutor(6) as ex:
    for a, c in ex.map(calendrier, list(equipes)): cal[a] = c
SAISON = next(iter(cal.values()))["currentSeason"]
for a, c in cal.items():
    for g in c["games"]:
        for cote in ("homeTeam", "awayTeam"):
            if g[cote]["abbrev"] == a: equipes[a]["id"] = g[cote]["id"]
ID2ABR = {e["id"]: a for a, e in equipes.items()}

# ---------- statistiques d'équipe (api.nhle.com/stats) ----------
def rapport(nom):
    q = f"{STATS}team/{nom}?limit=-1&cayenneExp=seasonId={SAISON}%20and%20gameTypeId=2"
    return {d["teamId"]: d for d in lire(q)["data"]}
try:
    rap = {n: rapport(n) for n in ("summary", "powerplay", "penaltykill", "realtime", "faceoffpercentages")}
except Exception as x:
    # l'API des statistiques refuse parfois toutes les requêtes (« Unsupported request (SEASON) », 17 décembre 2026) :
    # on garde alors les statistiques et les rangs du passage précédent, et le reste des données se met à jour
    print(f"API des statistiques indisponible ({x}) : statistiques du passage précédent gardées", file=sys.stderr)
    rap = None
CHAMPS = {   # clé du site : (rapport, champ, plus grand = meilleur)
    "bpm": ("summary", "goalsForPerGame", True), "bcm": ("summary", "goalsAgainstPerGame", False),
    "tpm": ("summary", "shotsForPerGame", True), "tcm": ("summary", "shotsAgainstPerGame", False),
    "an": ("summary", "powerPlayPct", True), "dn": ("summary", "penaltyKillPct", True), "mj": ("summary", "faceoffWinPct", True),
    "blanch": ("summary", "teamShutouts", True),
    "anB": ("powerplay", "powerPlayGoalsFor", True), "anOcc": ("powerplay", "ppOpportunities", True), "anTemps": ("powerplay", "ppTimeOnIcePerGame", True),
    "dnTemps": ("penaltykill", "pkTimeOnIcePerGame", False), "dnB": ("penaltykill", "shGoalsFor", True),
    "mises": ("realtime", "hits", True), "bloques": ("realtime", "blockedShots", True), "revirP": ("realtime", "giveaways", False),
    "revirG": ("realtime", "takeaways", True), "corsi": ("realtime", "satPct", True), "temps5c5": ("realtime", "timeOnIcePerGame5v5", True),
    "mjO": ("faceoffpercentages", "offensiveZoneFaceoffPct", True), "mjD": ("faceoffpercentages", "defensiveZoneFaceoffPct", True),
}
if rap:
    for a, e in equipes.items():
        e["stats"] = {}
        for k, (r, c, _) in CHAMPS.items():
            v = rap[r].get(e["id"], {}).get(c)
            e["stats"][k] = None if v is None else round(v, 4)
    for k, (r, c, haut) in CHAMPS.items():
        vals = sorted((e["stats"][k] for e in equipes.values() if e["stats"][k] is not None), reverse=haut)
        for e in equipes.values():
            v = e["stats"][k]
            e.setdefault("rangs", {})[k] = None if v is None else vals.index(v) + 1
else:
    with open(os.path.join(DONNEES, "equipes.json"), encoding="utf-8") as f:
        avant = {e["abr"]: e for e in json.load(f)["equipes"]}
    for a, e in equipes.items():
        e["stats"] = dict(avant.get(a, {}).get("stats") or {k: None for k in CHAMPS})
        e.setdefault("rangs", {}).update({k: (avant.get(a, {}).get("rangs") or {}).get(k) for k in CHAMPS})

# ---------- NHL EDGE : temps par zone, vitesses, distances, tirs par secteur ----------
SECTEURS = {"Behind the Net": "Derrière le filet", "Beyond Red Line": "Derrière la ligne rouge", "Center Point": "Pointe, au centre",
            "Crease": "Demi-cercle", "High Slot": "Haut de l'enclave", "L Circle": "Cercle gauche", "R Circle": "Cercle droit",
            "L Corner": "Coin gauche", "R Corner": "Coin droit", "L Net Side": "Côté gauche du filet", "R Net Side": "Côté droit du filet",
            "L Point": "Pointe gauche", "R Point": "Pointe droite", "Low Slot": "Enclave", "Offensive Neutral Zone": "Zone neutre (offensive)",
            "Outside L": "Extérieur gauche", "Outside R": "Extérieur droit"}
def edge(a):
    i = equipes[a]["id"]
    out = {}
    for cle, chemin in (("zone", "team-zone-time-details"), ("detail", "team-detail"), ("secteurs", "team-shot-location-detail")):
        try: out[cle] = lire(WEB + f"edge/{chemin}/{i}/{SAISON}/2")
        except Exception as ex: print("  EDGE", a, chemin, ex); out[cle] = None
    return a, out
with ThreadPoolExecutor(6) as ex:
    EDGE = dict(ex.map(edge, list(equipes)))

def nom_joueur(p):
    return (fr(p.get("firstName"), "default")[:1] + ". " + fr(p.get("lastName"), "default")).strip()

for a, e in equipes.items():
    ed = EDGE[a]
    z = {}
    for d in ((ed["zone"] or {}).get("zoneTimeDetails") or []):
        z[d["strengthCode"]] = {
            "o": d["offensiveZonePctg"], "n": d["neutralZonePctg"], "d": d["defensiveZonePctg"],
            "rO": d["offensiveZoneRank"], "rN": d["neutralZoneRank"], "rD": d["defensiveZoneRank"],
            "ligueO": d["offensiveZoneLeagueAvg"], "ligueN": d["neutralZoneLeagueAvg"], "ligueD": d["defensiveZoneLeagueAvg"]}
    e["zone"] = z
    det = ed["detail"] or {}
    x = {}
    try:
        t = det["shotSpeed"]["topShotSpeed"]; o = t.get("overlay") or {}
        x["tirMax"] = {"kmh": round(t["metric"], 1), "rang": t["rank"], "ligue": round(t["leagueAvg"]["metric"], 1), "joueur": nom_joueur(o.get("player") or {}), "date": o.get("gameDate")}
        x["tirs90"] = {"n": det["shotSpeed"]["shotAttemptsOver90"]["value"], "rang": det["shotSpeed"]["shotAttemptsOver90"]["rank"]}
    except (KeyError, TypeError): pass
    try:
        v = det["skatingSpeed"]["speedMax"]; o = v.get("overlay") or {}
        x["vitesseMax"] = {"kmh": round(v["metric"], 1), "rang": v["rank"], "ligue": round(v["leagueAvg"]["metric"], 1), "joueur": nom_joueur(o.get("player") or {}), "date": o.get("gameDate")}
        b22, b20 = det["skatingSpeed"]["burstsOver22"], det["skatingSpeed"]["burstsOver20"]
        x["pointes22"] = {"n": b22["value"], "rang": b22["rank"]}; x["pointes20"] = {"n": b20["value"], "rang": b20["rank"]}
    except (KeyError, TypeError): pass
    try:
        d = det["distanceSkated"]["total"]
        x["distance"] = {"km": round(d["metric"], 1), "rang": d["rank"], "ligue": round(d["leagueAvg"]["metric"], 1)}
    except (KeyError, TypeError): pass
    e["edge"] = x
    sd = (ed["zone"] or {}).get("shotDifferential") or {}
    if sd: e["edge"]["diffTirs"] = {"tentatives": round(sd.get("shotAttemptDifferential", 0), 2), "rangT": sd.get("shotAttemptDifferentialRank"),
                                     "cadres": round(sd.get("sogDifferential", 0), 2), "rangC": sd.get("sogDifferentialRank")}

# ---------- jeu par jeu : tirs de chaque match ----------
os.makedirs(DONNEES, exist_ok=True)
ancien = {}
for a in equipes:
    p = os.path.join(DONNEES, a + ".json")
    if os.path.exists(p):
        try:
            d = json.load(open(p, encoding="utf-8"))
            if d.get("saison") == SAISON: ancien[a] = d
        except Exception: pass

# matchs déjà lus : { gameId: { "duree": s, "tirs": { abr: [tirs bruts] } } } reconstruits depuis les fichiers d'équipe
lus, joueurs = {}, {}
for a, d in ancien.items():
    joueurs.update({int(k): v for k, v in d.get("joueurs", {}).items()})
    for m in d["matchs"]:
        lus.setdefault(m["id"], {"duree": m["duree"], "tirs": {}})
    for t in d["pour"]:
        gid = d["matchs"][t[0]]["id"]
        lus[gid]["tirs"].setdefault(a, []).append(t[1:9])   # sans l'indice du match ni le xG (recalculé)

finis = {}
for a, c in cal.items():
    for g in c["games"]:
        if g["gameType"] == 2 and g["gameState"] in ("OFF", "FINAL"): finis[g["id"]] = g
a_lire = sorted(gid for gid in finis if gid not in lus)
print(len(finis), "matchs joués,", len(a_lire), "à lire")

TYPES = ["wrist", "snap", "slap", "backhand", "tip-in", "deflected", "wrap-around", "poke", "bat", "between-legs", "cradle"]
RES = {"goal": "G", "shot-on-goal": "S", "missed-shot": "M", "blocked-shot": "B"}

def match(gid):
    d = lire(WEB + f"gamecenter/{gid}/play-by-play")
    dom, ext = d["homeTeam"]["id"], d["awayTeam"]["id"]
    noms = {r["playerId"]: (fr(r["firstName"], "default")[:1] + ". " + fr(r["lastName"], "default")) for r in d.get("rosterSpots", [])}
    duree, tirs = 0, {}
    fins = {}
    for q in d["plays"]:
        pd = q["periodDescriptor"]
        if q["typeDescKey"] in ("period-end", "game-end") and pd["periodType"] != "SO":
            fins[pd["number"]] = max(fins.get(pd["number"], 0), sec(q["timeInPeriod"]))
    duree = sum(fins.values())
    # sens d'attaque : côté défendu par l'équipe locale (homeTeamDefendingSide) ; sinon, la majorité des tirs
    for q in d["plays"]:
        t = q["typeDescKey"]
        if t not in RES: continue
        pd = q["periodDescriptor"]
        if pd["periodType"] == "SO": continue
        de = q.get("details") or {}
        x, y = de.get("xCoord"), de.get("yCoord")
        if x is None or y is None: continue
        eq = de.get("eventOwnerTeamId")
        if eq not in (dom, ext): continue
        cote = q.get("homeTeamDefendingSide")
        if cote in ("left", "right"):
            droite = (cote == "left") if eq == dom else (cote == "right")   # l'équipe attaque vers +x
        else:
            droite = x > 0
        if not droite: x, y = -x, -y
        sc = q.get("situationCode") or "1551"
        try: gA, sA, sD, gD = int(sc[0]), int(sc[1]), int(sc[2]), int(sc[3])
        except ValueError: gA, sA, sD, gD = 1, 5, 5, 1
        moi, eux, monG, leurG = (sD, sA, gD, gA) if eq == dom else (sA, sD, gA, gD)
        if not monG: moi -= 1                   # gardien retiré : l'attaquant de plus ne fait pas un avantage numérique
        force = "EV" if moi == eux else ("PP" if moi > eux else "SH")
        if not leurG: force += "-EN"
        tireur = de.get("scoringPlayerId") or de.get("shootingPlayerId") or 0
        ty = de.get("shotType") or ""
        tirs.setdefault(ID2ABR.get(eq, "?"), []).append([pd["number"], sec(q["timeInPeriod"]), int(round(x)), int(round(y)), RES[t],
                                                       TYPES.index(ty) if ty in TYPES else -1, force, tireur])
    return gid, duree, tirs, noms

if a_lire:
    t0 = time.time()
    with ThreadPoolExecutor(6) as ex:
        for k, (gid, duree, tirs, noms) in enumerate(ex.map(match, a_lire)):
            lus[gid] = {"duree": duree, "tirs": tirs}
            joueurs.update(noms)
            if k % 100 == 99: print(f"  {k + 1} matchs lus ({time.time() - t0:.0f} s)")
    print(f"{len(a_lire)} matchs lus en {time.time() - t0:.0f} s")

# ---------- buts attendus (xG) ----------
def geo(x, y):
    dx = 89 - x                          # filet à x = 89 pi
    dist = math.hypot(dx, y)
    ang = math.degrees(math.atan2(abs(y), dx)) if dx > 0 else 90.0
    return dist, ang

def cases(t):
    dist, ang = geo(t[2], t[3])
    return min(int(dist // 5), 13), min(int(ang // 15), 5)

tous = []   # (match, équipe, tir brut)
for gid, m in lus.items():
    for a, ts in m["tirs"].items():
        for t in ts: tous.append((gid, a, t))
tous.sort(key=lambda z: (z[0], z[2][0], z[2][1]))
# retour de lancer : tir non bloqué de la même équipe dans les 3 s précédentes, même période
rebond = set()
prec = {}
for gid, a, t in tous:
    cle = (gid, a, t[0])
    if cle in prec and 0 <= t[1] - prec[cle] <= 3: rebond.add(id(t))
    prec[cle] = t[1]

nb = {}
def compte(cle, but):
    n, g = nb.get(cle, (0, 0)); nb[cle] = (n + 1, g + but)
for gid, a, t in tous:
    if t[4] == "B" or t[6].endswith("-EN"): continue
    but = 1 if t[4] == "G" else 0
    cd, ca = cases(t)
    compte(("d", cd), but); compte(("da", cd, ca), but); compte(("ty", t[5]), but); compte(("all",), but)
    if id(t) in rebond: compte(("rb",), but)
n0, g0 = nb.get(("all",), (1, 0)); BASE = g0 / max(n0, 1)
def taux(cle, a_priori, poids=40):
    n, g = nb.get(cle, (0, 0))
    return (g + poids * a_priori) / (n + poids)
nEN, gEN = 0, 0
for gid, a, t in tous:
    if t[6].endswith("-EN") and t[4] != "B": nEN += 1; gEN += t[4] == "G"
# modèle publié dans equipes.json : la page calcule le xG de chaque tir avec (les fichiers d'équipe ne changent donc
# que par ajout de matchs, sans réécrire tous les xG à chaque passage)
MODELE = {
    "da": [[round(taux(("da", cd, ca), taux(("d", cd), BASE)), 4) for ca in range(6)] for cd in range(14)],
    "ty": {str(k): round((taux(("ty", k), BASE) / BASE) ** 0.5, 3) for k in range(-1, len(TYPES))},
    "rb": round(min(2.5, taux(("rb",), BASE) / BASE), 3),
    "en": round((gEN + 10 * 0.6) / (nEN + 10), 3), "cal": 1.0,
}
def xg(t, rb):
    if t[4] == "B": return 0.0
    if t[6].endswith("-EN"): return MODELE["en"]
    cd, ca = cases(t)
    p = MODELE["da"][cd][ca] * MODELE["ty"].get(str(t[5]), 1)
    if rb: p *= MODELE["rb"]
    return min(p, 0.95) * MODELE["cal"]
# étalonnage : la somme des xG (hors filet désert) égale le nombre de buts réels
somme = sum(xg(t, id(t) in rebond) for gid, a, t in tous if t[4] != "B" and not t[6].endswith("-EN"))
MODELE["cal"] = round(g0 / somme, 4) if somme else 1.0
XG = {id(t): xg(t, id(t) in rebond) for gid, a, t in tous}
print(f"modèle xG : {n0} tirs non bloqués, {g0} buts ({100 * BASE:.1f} %)")

# ---------- fichiers d'équipe ----------
def meneurs(a):
    try: return a, lire(WEB + f"club-stats/{a}/now")
    except Exception as ex: print("  meneurs", a, ex); return a, None
with ThreadPoolExecutor(6) as ex:
    CLUB = dict(ex.map(meneurs, list(equipes)))

aujourdhui = time.strftime("%Y-%m-%d")
for a, e in equipes.items():
    matchs = []
    for g in sorted(cal[a]["games"], key=lambda g: g["startTimeUTC"]):
        if g["gameType"] != 2 or g["id"] not in lus: continue
        moiDom = g["homeTeam"]["abbrev"] == a
        moi, eux = (g["homeTeam"], g["awayTeam"]) if moiDom else (g["awayTeam"], g["homeTeam"])
        fin = (g.get("gameOutcome") or {}).get("lastPeriodType", "REG")
        res = "V" if moi.get("score", 0) > eux.get("score", 0) else ("DP" if fin in ("OT", "SO") else "D")
        matchs.append({"id": g["id"], "date": g["gameDate"], "adv": eux["abbrev"], "dom": moiDom, "bp": moi.get("score"), "bc": eux.get("score"),
                       "res": res, "fin": fin, "duree": lus[g["id"]]["duree"]})
    idx = {m["id"]: k for k, m in enumerate(matchs)}
    pour, contre, vus, XGL = [], [], set(), {}
    for m in matchs:
        for qui, ts in lus[m["id"]]["tirs"].items():
            for t in ts:
                ligne = [idx[m["id"]]] + t + [1 if id(t) in rebond else 0]
                (pour if qui == a else contre).append(ligne); vus.add(t[7]); XGL[id(ligne)] = XG[id(t)]
    # temps de jeu par force : total (durée des matchs), avantage et désavantage numériques (stats de la ligue), égalité = le reste
    total = sum(m["duree"] for m in matchs)
    pp = round((e["stats"]["anTemps"] or 0) * len(matchs)); pk = round((e["stats"]["dnTemps"] or 0) * len(matchs))
    e["temps"] = {"all": total, "pp": pp, "pk": pk, "es": max(total - pp - pk, 0), "pj": len(matchs)}
    sx = lambda ts, f=lambda t: True: round(sum(XGL[id(t)] for t in ts if f(t)), 1)
    e["xg"] = {"pour": sx(pour), "contre": sx(contre), "pour5c5": sx(pour, lambda t: t[7] == "EV"), "contre5c5": sx(contre, lambda t: t[7] == "EV")}
    # meneurs de l'équipe
    cs = CLUB.get(a) or {}
    pat = [{"id": p["playerId"], "nom": fr(p["firstName"], "default") + " " + fr(p["lastName"], "default"), "pos": p.get("positionCode"),
            "pj": p["gamesPlayed"], "b": p["goals"], "a": p["assists"], "pts": p["points"], "pm": p["plusMinus"], "pun": p["penaltyMinutes"],
            "bAN": p.get("powerPlayGoals"), "tirs": p.get("shots"), "pctTir": round(p.get("shootingPctg") or 0, 3),
            "temps": round(p.get("avgTimeOnIcePerGame") or 0), "mj": round(p["faceoffWinPctg"], 3) if p.get("faceoffWinPctg") else None}
           for p in cs.get("skaters", [])]
    gar = [{"id": p["playerId"], "nom": fr(p["firstName"], "default") + " " + fr(p["lastName"], "default"), "pj": p["gamesPlayed"],
            "v": p.get("wins"), "d": p.get("losses"), "dp": p.get("overtimeLosses"), "moy": round(p.get("goalsAgainstAverage") or 0, 2),
            "pctArr": round(p.get("savePercentage") or 0, 3), "bl": p.get("shutouts"), "tirs": p.get("shotsAgainst"), "arrets": p.get("saves")}
           for p in cs.get("goalies", [])]
    # xG individuels (pour l'équipe seulement)
    ind = {}
    for t in pour:
        r = ind.setdefault(t[8], [0, 0.0, 0]); r[0] += t[5] == "G"; r[1] += XGL[id(t)]; r[2] += t[5] != "B"
    for p in pat:
        r = ind.get(p["id"])
        if r: p["xg"] = round(r[1], 1); p["tentatives"] = r[2]
    prochains = []
    for g in sorted(cal[a]["games"], key=lambda g: g["startTimeUTC"]):
        if g["gameState"] in ("FUT", "PRE") and g["gameDate"] >= aujourdhui and g["gameType"] in (2, 3):
            moiDom = g["homeTeam"]["abbrev"] == a
            prochains.append({"id": g["id"], "date": g["gameDate"], "heure": g["startTimeUTC"], "adv": (g["awayTeam"] if moiDom else g["homeTeam"])["abbrev"], "dom": moiDom})
        if len(prochains) >= 6: break
    secteurs = [{"nom": SECTEURS.get(s["area"], s["area"]), "cle": s["area"], "tirs": s["sog"], "rangT": s["sogRank"], "b": s["goals"], "rangB": s["goalsRank"],
                 "pct": s["shootingPctg"], "rangP": s["shootingPctgRank"]} for s in ((EDGE[a]["secteurs"] or {}).get("shotLocationDetails") or [])]
    ecrire(os.path.join(DONNEES, a + ".json"), {
        "saison": SAISON, "maj": DATE, "abr": a, "types": TYPES,
        "colonnes": "match, période, seconde, x, y (pieds, attaque vers +x), résultat (G but, S cadré, M raté, B bloqué), type (indice de types), force (EV, PP, SH, -EN filet désert), tireur, retour de lancer",
        "matchs": matchs, "pour": pour, "contre": contre,
        "joueurs": {str(k): joueurs.get(k, "?") for k in sorted(vus) if k},
        "patineurs": pat, "gardiens": gar, "secteurs": secteurs, "prochains": prochains}, lignes=("matchs", "pour", "contre"))

# ---------- logos ----------
os.makedirs(LOGOS, exist_ok=True)
for a in equipes:
    for v in ("light", "dark"):
        p = os.path.join(LOGOS, f"{a}_{v}.svg")
        if os.path.exists(p): continue
        try:
            b = lire(f"https://assets.nhle.com/logos/nhl/svg/{a}_{v}.svg", brut=True)
            if b.lstrip().startswith(b"<svg") or b"<svg" in b[:400]:
                b = re.sub(rb"<script.*?</script>", b"", b, flags=re.S)   # un logo n'a pas de script
                open(p, "wb").write(b)
        except Exception as ex: print("  logo", a, v, ex)

ecrire(os.path.join(DONNEES, "equipes.json"), {"saison": SAISON, "maj": DATE, "lu": time.strftime("%Y-%m-%dT%H:%MZ", time.gmtime()),
                                               "xgBase": round(BASE, 4), "xg": MODELE, "equipes": sorted(equipes.values(), key=lambda e: e["nom"])}, lignes=("equipes",))
print("ok :", len(equipes), "équipes,", sum(len(ts) for m in lus.values() for ts in m["tirs"].values()), "tirs")
