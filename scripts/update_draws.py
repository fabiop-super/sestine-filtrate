#!/usr/bin/env python3
"""Aggiorna data/draws.json con le estrazioni del SuperEnalotto.

Uso:
  python scripts/update_draws.py --days 45          cerca le estrazioni mancanti degli ultimi 45 giorni
  python scripts/update_draws.py --add 2026-11-26 "3 12 32 63 79 82"   aggiunge una estrazione a mano

Fonte: le pagine di notizie sulle estrazioni di sisal.it (si provano piu' indirizzi), che riportano la sestina
come testo ("combinazione vincente del concorso numero N del SuperEnalotto di <giorno> <data>: a, b, c, d, e, f").
Usa solo la libreria standard di Python. Fa poche richieste, distanziate di un secondo.
Controlla i termini d'uso del sito prima di usare lo script in modo continuativo.
"""
import argparse
import datetime as dt
import html
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data" / "draws.json"
# Sisal ha usato indirizzi diversi nel tempo: si provano in ordine fino a trovare la pagina.
URLS = [
    "https://www.sisal.it/news/superenalotto-lotto-e-10elotto-di-oggi-{giorno}-{d}-{mese}-{y}",
    "https://www.sisal.it/news/numeri-vincenti-del-superenalotto-del-{d}-{mese}-{y}",
    "https://www.sisal.it/news/estrazioni-superenalotto-lotto-e-10elotto-di-oggi-{giorno}-{d}-{mese}-{y}",
]
GIORNI = ["lunedi", "martedi", "mercoledi", "giovedi", "venerdi", "sabato", "domenica"]
MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto",
        "settembre", "ottobre", "novembre", "dicembre"]
DRAW_WEEKDAYS = {1, 3, 4, 5}  # martedi, giovedi, venerdi, sabato (lunedi = 0)
UA = "sestine-filtrate/1.0 (aggiornamento giornaliero, poche richieste)"

PATTERN = re.compile(
    r"concorso\s+numero\s+(\d+)\s+del\s+SuperEnalotto\s+di\s+\S+\s+(\d{1,2})\s+([^\W\d_]+)\s+(\d{4})"
    r"\s*:\s*((?:\d{1,2}\s*,\s*){5}\d{1,2})",
    re.IGNORECASE,
)


def strip_accents(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def page_text(raw_html):
    text = re.sub(r"(?is)<(script|style).*?</\1>", " ", raw_html)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", html.unescape(text))


def parse_page(raw_html, day):
    """Restituisce {'d','c','n'} se la pagina contiene la sestina del giorno `day`, altrimenti None."""
    m = PATTERN.search(page_text(raw_html))
    if not m:
        return None
    conc, dd, mese, yyyy, nums = m.groups()
    mese = strip_accents(mese).lower()
    if mese not in MESI:
        return None
    if dt.date(int(yyyy), MESI.index(mese) + 1, int(dd)) != day:
        return None
    n = sorted(int(x) for x in re.split(r"\s*,\s*", nums.strip()))
    if len(set(n)) != 6 or n[0] < 1 or n[-1] > 90:
        return None
    return {"d": day.isoformat(), "c": int(conc), "n": n}


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "it"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise


def load():
    if DATA.exists():
        return json.loads(DATA.read_text(encoding="utf-8"))
    return {"updated": None, "source": "sisal.it", "draws": []}


def save(db):
    db["draws"].sort(key=lambda x: x["d"])
    db["updated"] = dt.date.today().isoformat()
    lines = ["{", '  "updated": %s,' % json.dumps(db["updated"]), '  "source": %s,' % json.dumps(db.get("source", "sisal.it")), '  "draws": [']
    items = []
    for d in db["draws"]:
        c = ('"c": %d, ' % d["c"]) if d.get("c") else ""
        items.append('    { "d": "%s", %s"n": [%s] }' % (d["d"], c, ", ".join(str(x) for x in d["n"])))
    lines.append(",\n".join(items))
    lines += ["  ]", "}", ""]
    DATA.write_text("\n".join(lines), encoding="utf-8")


def add_manual(db, date_str, numbers):
    day = dt.date.fromisoformat(date_str)
    n = sorted(int(x) for x in re.split(r"[\s,;-]+", numbers.strip()) if x)
    if len(n) != 6 or len(set(n)) != 6 or n[0] < 1 or n[-1] > 90:
        sys.exit("Servono sei numeri diversi tra 1 e 90.")
    db["draws"] = [d for d in db["draws"] if d["d"] != day.isoformat()]
    db["draws"].append({"d": day.isoformat(), "n": n})
    print("Aggiunta estrazione del %s: %s" % (day, n))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=10, help="quanti giorni indietro cercare")
    ap.add_argument("--add", nargs=2, metavar=("DATA", "NUMERI"), help='es. --add 2026-11-26 "3 12 32 63 79 82"')
    ap.add_argument("--strict", action="store_true", help="esce con errore se una pagina esiste ma non si riesce a leggerla")
    args = ap.parse_args()

    db = load()
    if args.add:
        add_manual(db, *args.add)
        save(db)
        return 0

    have = {d["d"] for d in db["draws"]}
    today = dt.date.today()
    problems = 0
    added = 0
    for back in range(args.days, -1, -1):
        day = today - dt.timedelta(days=back)
        if day.weekday() not in DRAW_WEEKDAYS or day.isoformat() in have:
            continue
        page = None
        net_error = None
        for pattern in URLS:
            url = pattern.format(giorno=GIORNI[day.weekday()], d=day.day, mese=MESI[day.month - 1], y=day.year)
            try:
                page = fetch(url)
            except Exception as e:  # rete, blocco del sito, timeout
                net_error = "%s (%s)" % (e, url)
                page = None
            time.sleep(1)
            if page is not None:
                break
        if page is None:
            if net_error:
                print("%s: pagina non raggiungibile: %s" % (day, net_error))
            else:
                print("%s: pagina non trovata (estrazione non ancora pubblicata o giorno senza estrazione)" % day)
            continue
        draw = parse_page(page, day)
        if not draw:
            print("%s: pagina trovata ma sestina non leggibile (il sito potrebbe aver cambiato formato)" % day)
            problems += 1
            continue
        db["draws"].append(draw)
        added += 1
        print("%s: concorso %d -> %s" % (day, draw["c"], draw["n"]))
    save(db)
    print("Aggiunte %d estrazioni." % added)
    # Errore vero solo se manca ogni estrazione degli ultimi 6 giorni, che dovrebbero esserci.
    have = {d["d"] for d in db["draws"]}
    recent = [today - dt.timedelta(days=k) for k in range(1, 7)]
    expected = [d for d in recent if d.weekday() in DRAW_WEEKDAYS]
    if expected and not any(d.isoformat() in have for d in expected):
        print("MANCANO tutte le estrazioni degli ultimi 6 giorni: aggiungile a mano o controlla lo script.")
        problems += 1
    return 1 if (problems and args.strict) else 0


if __name__ == "__main__":
    sys.exit(main())
