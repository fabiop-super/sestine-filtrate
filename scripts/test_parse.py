#!/usr/bin/env python3
"""Prova il lettore delle pagine con testi presi da pagine reali (nessuna rete)."""
import datetime as dt
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from update_draws import parse_page  # noqa: E402

CASI = [
    ("<p>Eccoci dunque alla combinazione vincente del concorso numero 183 del SuperEnalotto di sabato 14 novembre 2026: 26, 40, 49, 64, 66, 74. Numero Jolly 61, Numero SuperStar 5.</p>",
     dt.date(2026, 11, 14), {"d": "2026-11-14", "c": 183, "n": [26, 40, 49, 64, 66, 74]}),
    ("<div>Eccoci dunque alla combinazione vincente del concorso numero 178 del SuperEnalotto di venerdì 6 novembre 2026: 5, 20, 28, 47, 50, 6. Numero Jolly 87, Numero SuperStar 14</div>",
     dt.date(2026, 11, 6), {"d": "2026-11-06", "c": 178, "n": [5, 6, 20, 28, 47, 50]}),
    ("<h2>concorso numero 176 del SuperEnalotto di martedì 3 novembre 2026: <b>11</b>, 13, 14, 47, 52, 71. Numero Jolly 43</h2>",
     dt.date(2026, 11, 3), {"d": "2026-11-03", "c": 176, "n": [11, 13, 14, 47, 52, 71]}),
    ("<h2>Eccoci dunque alla combinazione vincente del concorso numero 196 del SuperEnalotto di giovedì 10 dicembre 2026: <strong>3, 27, 37, 61, 62, 67. Numero Jolly 53</strong>, Numero SuperStar 55</h2>",
     dt.date(2026, 12, 10), {"d": "2026-12-10", "c": 196, "n": [3, 27, 37, 61, 62, 67]}),
    # data diversa da quella richiesta: va scartata
    ("concorso numero 183 del SuperEnalotto di sabato 14 novembre 2026: 26, 40, 49, 64, 66, 74.", dt.date(2026, 11, 7), None),
    # numeri ripetuti: va scartata
    ("concorso numero 1 del SuperEnalotto di martedì 3 novembre 2026: 11, 11, 14, 47, 52, 71.", dt.date(2026, 11, 3), None),
    # niente sestina
    ("<p>Nessun risultato</p>", dt.date(2026, 11, 3), None),
]

ok = True
for i, (html_text, day, atteso) in enumerate(CASI, 1):
    got = parse_page(html_text, day)
    esito = got == atteso
    ok &= esito
    print("caso %d: %s" % (i, "ok" if esito else "ERRORE (atteso %s, letto %s)" % (atteso, got)))
sys.exit(0 if ok else 1)
