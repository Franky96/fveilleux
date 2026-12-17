#!/usr/bin/env python3
"""Masse salariale des 32 équipes de la LNH pour la page Hockey (hockey.html, section « Masse salariale »).

Source : CapWages (capwages.com), une page par équipe (/teams/<équipe>), dont on lit le bloc __NEXT_DATA__ :
le sommaire de la masse salariale (plafond, plancher, masse, espace, LTIR, masse morte) et le contrat de chaque joueur.

Aussi les choix au repêchage de chaque équipe (les siens, ceux qu'elle a obtenus, ceux qu'elle a cédés et à qui).

Écrit hockey/donnees/salaires/<ABR>.json (une équipe) et hockey/donnees/salaires/ligue.json (les 32 sommaires).
Une équipe dont la page ne se lit pas garde son fichier de la veille ; le script échoue si plus de 4 équipes manquent.

    python3 salaires.py            # depuis hockey/outils/
    python3 salaires.py dossier/   # lit des pages déjà téléchargées (<équipe>.html) au lieu du web (essais)
"""
import json, os, re, sys, time, urllib.request
from datetime import date, datetime, timezone

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, '..', 'donnees', 'salaires')
UA = {"User-Agent": "fveilleuxBot/1.0 (https://fveilleux.com)", "Accept": "text/html"}
EQUIPES = """anaheim_ducks boston_bruins buffalo_sabres calgary_flames carolina_hurricanes chicago_blackhawks colorado_avalanche
columbus_blue_jackets dallas_stars detroit_red_wings edmonton_oilers florida_panthers los_angeles_kings minnesota_wild
montreal_canadiens nashville_predators new_jersey_devils new_york_islanders new_york_rangers ottawa_senators
philadelphia_flyers pittsburgh_penguins san_jose_sharks seattle_kraken st_louis_blues tampa_bay_lightning toronto_maple_leafs
utah_mammoth vancouver_canucks vegas_golden_knights washington_capitals winnipeg_jets""".split()
ANNEES = 6   # saisons montrées : la saison en cours et les 5 suivantes

# groupes de CapWages → groupes de la page ; compte : entre dans la masse et les engagements de l'équipe
GROUPES = {
    ('roster', 'forwards'): ('att', True), ('roster', 'defense'): ('def', True), ('roster', 'goalies'): ('gar', True),
    ('roster', 'long-term injured reserve'): ('ltir', True), ('roster', 'season opening injured reserve'): ('bl', True),
    ('roster', 'Season-Ending Injured Reserve'): ('ltir', True), ('roster', 'injured reserve'): ('bl', True),
    ('roster', 'nhlpa player assistance program'): ('bl', True),
    ('roster', 'pto'): ('hors', False),
    ('dead cap', 'retained salary'): ('morte', True), ('dead cap', 'buyout history'): ('morte', True),
    ('dead cap', 'buried penalty'): ('morte', True), ('dead cap', 'LTIR overage'): ('morte', True),
    ('dead cap', 'terminated penalty'): ('morte', True), ('dead cap', 'recapture penalty'): ('morte', True),
    ('non-roster', 'forwards'): ('hors', False), ('non-roster', 'defense'): ('hors', False), ('non-roster', 'goalies'): ('hors', False),
}
MOTIF_MORTE = {'retained salary': 'salaire retenu', 'buyout history': 'rachat', 'buried penalty': 'joueur envoyé dans les mineures',
               'LTIR overage': 'dépassement LTIR', 'terminated penalty': 'contrat résilié', 'recapture penalty': 'pénalité de récupération'}
NOMS = {"Anaheim Ducks": "ANA", "Boston Bruins": "BOS", "Buffalo Sabres": "BUF", "Calgary Flames": "CGY", "Carolina Hurricanes": "CAR",
        "Chicago Blackhawks": "CHI", "Colorado Avalanche": "COL", "Columbus Blue Jackets": "CBJ", "Dallas Stars": "DAL", "Detroit Red Wings": "DET",
        "Edmonton Oilers": "EDM", "Florida Panthers": "FLA", "Los Angeles Kings": "LAK", "Minnesota Wild": "MIN", "Montreal Canadiens": "MTL",
        "Nashville Predators": "NSH", "New Jersey Devils": "NJD", "New York Islanders": "NYI", "New York Rangers": "NYR", "Ottawa Senators": "OTT",
        "Philadelphia Flyers": "PHI", "Pittsburgh Penguins": "PIT", "San Jose Sharks": "SJS", "Seattle Kraken": "SEA", "St. Louis Blues": "STL",
        "Tampa Bay Lightning": "TBL", "Toronto Maple Leafs": "TOR", "Utah Mammoth": "UTA", "Vancouver Canucks": "VAN", "Vegas Golden Knights": "VGK",
        "Washington Capitals": "WSH", "Winnipeg Jets": "WPG"}
MOIS = {'jan': 1, 'feb': 2, 'mar': 3, 'apr': 4, 'may': 5, 'jun': 6, 'jul': 7, 'aug': 8, 'sep': 9, 'oct': 10, 'nov': 11, 'dec': 12}


def lire(equipe, dossier=None):
    if dossier:
        with open(os.path.join(dossier, equipe + '.html'), encoding='utf-8') as f:
            return f.read()
    for essai in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request('https://capwages.com/teams/' + equipe, headers=UA), timeout=40) as r:
                return r.read().decode('utf-8')
        except Exception as e:
            print(f'  {equipe} : {e}', file=sys.stderr)
            time.sleep(5 * (essai + 1))
    return None


def dollars(v):
    if v in (None, ''):
        return None
    if isinstance(v, (int, float)):
        return int(v)
    s = str(v).replace('$', '').replace(',', '').strip()
    try:
        return int(round(float(s)))
    except ValueError:
        return None


def age(ne, auj):
    # « Jul. 30, 1996 » ou « Sept. 4, 2001 »
    m = re.match(r'([A-Za-z]+)\.?\s+(\d+),\s*(\d{4})', ne or '')
    if not m or m.group(1)[:3].lower() not in MOIS:
        return None
    n = date(int(m.group(3)), MOIS[m.group(1)[:3].lower()], int(m.group(2)))
    return auj.year - n.year - ((auj.month, auj.day) < (n.month, n.day))


def nom(n):
    # « Larkin, Dylan » → « Dylan Larkin »
    if ',' in (n or ''):
        a, b = n.split(',', 1)
        return f'{b.strip()} {a.strip()}'
    return (n or '').strip()


def charge(d, equipe_nom, groupe_cw):
    """Ce que la saison d (une ligne de contrat) coûte à l'équipe sur sa masse salariale."""
    if d.get('buyout') and d['buyout'].get('teamName') in (equipe_nom, None):
        return dollars(d['buyout'].get('capHit'))
    if groupe_cw == 'buried penalty' and d.get('burriedPenalty'):
        return dollars(d['burriedPenalty'])
    r = d.get('retention')
    if r:
        if equipe_nom in r:
            return dollars(r[equipe_nom].get('capHit'))
        if '*' in r:
            return dollars(r['*'].get('capHit'))
    return dollars(d.get('capHit'))


def joueur(p, equipe_nom, groupe, groupe_cw, saisons, auj):
    lignes, fin_statut, type_ = {}, None, None
    for c in p.get('contracts') or []:
        for d in c.get('details') or []:
            s = d.get('season')
            if s in saisons and s not in lignes:
                ch = charge(d, equipe_nom, groupe_cw)
                if ch is None:
                    continue
                lignes[s] = (ch, d)
                fin_statut, type_ = c.get('expiryStatus'), c.get('type')
    if not lignes:
        return None
    cour = lignes.get(saisons[0])
    d0 = cour[1] if cour else None
    clause = (d0 or {}).get('clause') or ''
    j = {
        'nom': nom(p.get('name')), 'slug': p.get('slug'), 'pos': p.get('officialPosition') or p.get('pos'),
        'age': age(p.get('born'), auj), 'g': groupe,
        'ch': [lignes[s][0] if s in lignes else None for s in saisons],
        'fin': max(lignes), 'statut': (fin_statut or '').strip(),
    }
    if d0:
        if dollars(d0.get('totalSalary')) is not None:
            j['sal'] = dollars(d0.get('totalSalary'))
        if d0.get('retention'):
            j['retenu'] = True
    if clause:
        j['clause'] = clause.replace(' ', '')
    if type_ and ('Entry' in type_):
        j['elc'] = True
    if type_ and '35+' in type_:
        j['p35'] = True
    if groupe == 'morte':
        j['motif'] = MOTIF_MORTE.get(groupe_cw, groupe_cw)
    if p.get('sweaterNumber'):
        j['no'] = p['sweaterNumber']
    return j


def abr_de(nom_eq):
    import unicodedata
    n = unicodedata.normalize('NFKD', nom_eq or '').encode('ascii', 'ignore').decode()
    return NOMS.get(n)


def choix(pp, abr):
    """Les choix au repêchage tels que CapWages les liste : les siens (cédés ou non) et ceux obtenus d'autres équipes."""
    l = []
    for p in pp.get('draftPicks') or []:
        de = abr_de(p.get('team'))
        try:
            an, r = int(p['year']), int(p['round'])
        except (KeyError, TypeError, ValueError):
            continue
        if not de:
            continue
        c = p.get('conditions')
        cond = '; '.join(x for x in c if x) if isinstance(c, list) else (c or '')
        l.append({'an': an, 'r': r, 'de': de, 'cede': bool(p.get('isTradedAway')), 'cond': cond.strip(),
                  'date': p.get('tradedDate') or None})
    return l


def equipe(html, auj):
    m = re.search(r'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', html, re.S)
    pp = json.loads(m.group(1))['props']['pageProps']
    meta, som = pp['teamMetadata'], pp['teamSummary']
    plafonds = {s['season']: dollars(s['salaryCap']) for s in pp.get('seasons') or []}
    saisons = sorted(plafonds)[:ANNEES]
    eq_nom = meta.get('name')
    joueurs = []
    for g1, sub in pp['data'].items():
        for g2, l in sub.items():
            if (g1, g2) not in GROUPES:
                if l:
                    print(f'  {meta.get("tricode")} : groupe inconnu {g1}/{g2} ({len(l)})', file=sys.stderr)
                continue
            groupe = GROUPES[(g1, g2)][0]
            for p in l:
                j = joueur(p, eq_nom, groupe, g2, saisons, auj)
                if j:
                    joueurs.append(j)
    joueurs.sort(key=lambda j: -(j['ch'][0] or 0))
    # engagements par saison : tout ce qui compte (pas les joueurs hors de l'alignement)
    compte = [j for j in joueurs if j['g'] != 'hors']
    engages = [sum(j['ch'][i] or 0 for j in compte) for i in range(len(saisons))]
    n_sous = [sum(1 for j in compte if j['ch'][i] and j['g'] != 'morte') for i in range(len(saisons))]
    ch = som.get('capHit') or {}
    return meta.get('tricode'), {
        'maj': auj.isoformat(), 'source': 'https://capwages.com/teams/' + meta.get('slug', ''),
        'saisons': saisons, 'plafonds': [plafonds[s] for s in saisons],
        'plafond': dollars(som.get('upperLimit')), 'plancher': dollars(som.get('lowerLimit')),
        'masse': dollars(ch.get('total')), 'espace': dollars(som.get('capSpace')),
        'espaceDate': dollars(som.get('deadlineCapSpace')), 'ltir': dollars(som.get('ltir')),
        'morte': dollars(ch.get('deadCap')), 'report': dollars(som.get('carryover')),
        'contrats': som.get('totalContracts'), 'alignement': som.get('roster'),
        'engages': engages, 'sousContrat': n_sous,
        'dg': meta.get('gm'), 'joueurs': joueurs, 'choix': choix(pp, meta.get('tricode')),
        'parts': {g: sum(j['ch'][0] or 0 for j in joueurs if j['g'] == g) for g in ('att', 'def', 'gar', 'bl', 'ltir', 'morte')},
    }


def palmares(eqs, n=30):
    """Pour la vue de la ligue : les plus gros contrats et les joueurs autonomes (JAS et JAC) de l'été qui vient."""
    tous = []
    for abr, d in eqs.items():
        for j in d['joueurs']:
            if j['g'] in ('att', 'def', 'gar', 'bl', 'ltir') and j['ch'][0]:
                tous.append({'nom': j['nom'], 'eq': abr, 'pos': j.get('pos'), 'age': j.get('age'), 'ch': j['ch'][0],
                             'fin': j['fin'], 'statut': j.get('statut'), 'ans': sum(1 for c in j['ch'] if c)})
    tous.sort(key=lambda j: -j['ch'])
    s0 = next(iter(eqs.values()))['saisons'][0]
    fin = [j for j in tous if j['fin'] == s0]
    return tous[:n], [j for j in fin if j['statut'].startswith('UFA')][:n], [j for j in fin if j['statut'].startswith('RFA')][:n]


def ecrire_ligue(eqs, ligue, auj, chemin):
    d0 = next(iter(eqs.values()))
    top, jas, jac = palmares(eqs)
    with open(chemin, 'w', encoding='utf-8') as f:
        json.dump({'maj': auj.isoformat(), 'source': 'CapWages', 'saison': d0['saisons'][0],
                   'saisons': d0['saisons'], 'plafonds': d0['plafonds'], 'top': top, 'jas': jas, 'jac': jac,
                   'equipes': ligue}, f, ensure_ascii=False, separators=(',', ':'))


def main():
    dossier = sys.argv[1] if len(sys.argv) > 1 else None
    auj = datetime.now(timezone.utc).date()
    os.makedirs(SORTIE, exist_ok=True)
    eqs, manque = {}, []
    for i, e in enumerate(EQUIPES):
        html = lire(e, dossier)
        try:
            abr, d = equipe(html, auj) if html else (None, None)
        except Exception as x:
            print(f'  {e} : page illisible ({x})', file=sys.stderr)
            abr, d = None, None
        if not d or not d['joueurs'] or not d['masse']:
            manque.append(e)
            continue
        eqs[abr] = d
        if not dossier and i < len(EQUIPES) - 1:
            time.sleep(1.5)   # sans presse : 32 pages, une fois par passage
    # choix cédés : qui les a maintenant (un choix obtenu par une autre équipe et pas recédé)
    detenteur = {}
    for abr, d in eqs.items():
        for c in d['choix']:
            if not c['cede'] and c['de'] != abr:
                detenteur[(c['an'], c['r'], c['de'])] = abr
    ligue = {}
    for abr, d in eqs.items():
        for c in d['choix']:
            if c['cede'] and c['de'] == abr:
                c['a'] = detenteur.get((c['an'], c['r'], abr))
        d['choix'].sort(key=lambda c: (c['an'], c['r'], c['de'] != abr))
        with open(os.path.join(SORTIE, abr + '.json'), 'w', encoding='utf-8') as f:
            json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
        tient = [c for c in d['choix'] if not c['cede']]
        ans = sorted({c['an'] for c in d['choix']})
        ligue[abr] = {k: d[k] for k in ('masse', 'espace', 'ltir', 'morte', 'contrats', 'plafond', 'plancher', 'engages', 'parts', 'report')}
        ligue[abr]['choix'] = {str(a): [sum(1 for c in tient if c['an'] == a and c['r'] == r) for r in range(1, 8)] for a in ans}
    # une équipe manquante garde son sommaire de la veille
    chemin = os.path.join(SORTIE, 'ligue.json')
    if manque and os.path.exists(chemin):
        with open(chemin, encoding='utf-8') as f:
            vieux = json.load(f).get('equipes', {})
        for abr, v in vieux.items():
            ligue.setdefault(abr, v)
    print(f'{len(ligue)} équipes ; illisibles : {", ".join(manque) or "aucune"}')
    if len(manque) > 4:
        sys.exit(1)
    ecrire_ligue(eqs, ligue, auj, chemin)


if __name__ == '__main__':
    main()
